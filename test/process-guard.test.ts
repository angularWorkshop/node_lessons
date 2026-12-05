import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { fileURLToPath } from 'node:url';
import { installProcessHandlers, type ProcessLike } from '../src/process-guard.ts';

/**
 * Поддельный process: события эмитим сами, exit только записываем.
 * proc.exited — промис с кодом первого exit; если exit не вызван за 2 с, тест падает с понятной ошибкой.
 */
function fakeProcess() {
  const emitter = new EventEmitter() as ProcessLike & { exits: number[]; readonly exited: Promise<number> };
  emitter.exits = [];
  let resolveExit!: (code: number) => void;
  const firstExit = new Promise<number>((r) => (resolveExit = r));
  emitter.exit = (code?: number) => {
    emitter.exits.push(code ?? 0);
    resolveExit(code ?? 0);
  };
  Object.defineProperty(emitter, 'exited', {
    get: () => {
      let timer: NodeJS.Timeout;
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('proc.exit так и не был вызван за 2 с')), 2000);
      });
      return Promise.race([firstExit, timeout]).finally(() => clearTimeout(timer));
    },
  });
  return emitter;
}

function fakeLogger() {
  const lines: string[] = [];
  return {
    lines,
    info: (m: string) => void lines.push(`info: ${m}`),
    error: (m: string) => void lines.push(`error: ${m}`),
  };
}

const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

describe('installProcessHandlers', () => {
  it('SIGTERM: вызывает shutdown и выходит с кодом 0', async () => {
    const proc = fakeProcess();
    const logger = fakeLogger();
    let cleaned = false;
    installProcessHandlers({ proc, logger, shutdown: async () => void (cleaned = true) });

    proc.emit('SIGTERM', 'SIGTERM');
    assert.equal(await proc.exited, 0);
    assert.ok(cleaned, 'shutdown не был вызван');
    assert.deepEqual(proc.exits, [0]);
  });

  it('SIGINT обрабатывается так же', async () => {
    const proc = fakeProcess();
    installProcessHandlers({ proc, logger: fakeLogger(), shutdown: async () => {} });
    proc.emit('SIGINT', 'SIGINT');
    assert.equal(await proc.exited, 0);
  });

  it('exit вызывается только после завершения shutdown', async () => {
    const proc = fakeProcess();
    const order: string[] = [];
    installProcessHandlers({
      proc,
      logger: fakeLogger(),
      shutdown: async () => {
        await delay(30);
        order.push('shutdown done');
      },
    });
    proc.on('SIGTERM', () => order.push('signal'));
    proc.emit('SIGTERM', 'SIGTERM');
    await proc.exited;
    order.push('exit');
    assert.deepEqual(order, ['signal', 'shutdown done', 'exit']);
  });

  it('unhandledRejection: логирует причину, останавливается, код 1', async () => {
    const proc = fakeProcess();
    const logger = fakeLogger();
    let cleaned = false;
    installProcessHandlers({ proc, logger, shutdown: async () => void (cleaned = true) });

    proc.emit('unhandledRejection', new Error('db down'), Promise.resolve());
    assert.equal(await proc.exited, 1);
    assert.ok(cleaned);
    assert.ok(logger.lines.some((l) => l.startsWith('error:')), `логи: ${JSON.stringify(logger.lines)}`);
  });

  it('uncaughtException: логирует, останавливается, код 1', async () => {
    const proc = fakeProcess();
    const logger = fakeLogger();
    installProcessHandlers({ proc, logger, shutdown: async () => {} });
    proc.emit('uncaughtException', new TypeError('x is undefined'));
    assert.equal(await proc.exited, 1);
    assert.ok(logger.lines.some((l) => l.startsWith('error:')));
  });

  it('shutdown упал — выход с кодом 1', async () => {
    const proc = fakeProcess();
    installProcessHandlers({
      proc,
      logger: fakeLogger(),
      shutdown: async () => {
        throw new Error('cannot close db');
      },
    });
    proc.emit('SIGTERM', 'SIGTERM');
    assert.equal(await proc.exited, 1);
  });

  it('shutdown завис — выход с кодом 1 по таймауту', async () => {
    const proc = fakeProcess();
    const started = Date.now();
    installProcessHandlers({ proc, logger: fakeLogger(), timeoutMs: 50, shutdown: () => new Promise(() => {}) });
    proc.emit('SIGTERM', 'SIGTERM');
    assert.equal(await proc.exited, 1);
    assert.ok(Date.now() - started < 1000, 'таймаут не сработал вовремя');
  });

  it('повторный сигнал во время остановки — немедленный выход с кодом 1', async () => {
    const proc = fakeProcess();
    installProcessHandlers({ proc, logger: fakeLogger(), timeoutMs: 5000, shutdown: () => delay(300) });
    proc.emit('SIGTERM', 'SIGTERM');
    await delay(10);
    proc.emit('SIGINT', 'SIGINT');
    assert.equal(await proc.exited, 1);
    await delay(350);
    assert.deepEqual(proc.exits, [1], 'exit должен вызываться ровно один раз');
  });

  it('shutdown вызывается один раз, даже если ошибок было несколько', async () => {
    const proc = fakeProcess();
    let calls = 0;
    installProcessHandlers({
      proc,
      logger: fakeLogger(),
      shutdown: async () => {
        calls++;
        await delay(20);
      },
    });
    proc.emit('unhandledRejection', new Error('a'), Promise.resolve());
    proc.emit('unhandledRejection', new Error('b'), Promise.resolve());
    await proc.exited;
    await delay(50);
    assert.equal(calls, 1);
    assert.equal(proc.exits.length, 1);
  });

  it('возвращает функцию, которая снимает обработчики', () => {
    const proc = fakeProcess();
    const uninstall = installProcessHandlers({ proc, logger: fakeLogger(), shutdown: async () => {} });
    assert.ok(proc.listenerCount('SIGTERM') > 0);
    assert.ok(proc.listenerCount('unhandledRejection') > 0);
    uninstall();
    for (const event of ['SIGTERM', 'SIGINT', 'unhandledRejection', 'uncaughtException']) {
      assert.equal(proc.listenerCount(event), 0, `остался обработчик ${event}`);
    }
  });
});

describe('настоящий процесс', () => {
  it('при необработанном отклонении промиса чистит ресурсы и выходит с кодом 1', async () => {
    const fixture = fileURLToPath(new URL('./fixtures/crash.ts', import.meta.url));
    const child = spawn(process.execPath, ['--import', 'tsx', fixture], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));

    const code = await new Promise<number | null>((resolve, reject) => {
      const timer = setTimeout(() => {
        child.kill('SIGKILL');
        reject(new Error(`процесс не завершился за 10 с. stdout: ${stdout} stderr: ${stderr}`));
      }, 10_000);
      child.on('exit', (c) => {
        clearTimeout(timer);
        resolve(c);
      });
    });

    assert.equal(code, 1, `код выхода ${code}. stderr: ${stderr}`);
    assert.match(stdout, /cleanup done/, 'shutdown не отработал перед выходом');
    assert.match(stderr, /database connection lost/, 'причина ошибки не попала в лог');
  });
});

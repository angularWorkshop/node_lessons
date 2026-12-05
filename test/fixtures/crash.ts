// Настоящий процесс для интеграционного теста: ставит обработчики и роняет промис без catch.
import { installProcessHandlers } from '../../src/process-guard.ts';

installProcessHandlers({
  timeoutMs: 2000,
  shutdown: async () => {
    await new Promise((r) => setTimeout(r, 20));
    console.log('cleanup done');
  },
});

console.log('started');
void Promise.reject(new Error('database connection lost'));

// Держим процесс живым, как это делал бы HTTP-сервер.
setInterval(() => {}, 1000);

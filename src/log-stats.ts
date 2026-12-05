import { createReadStream, createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { readLines } from './lines.ts';

/** Строка лога: `<ISO-время> <метод> <путь> <статус> <байты>` */
export interface LogEntry {
  time: string;
  method: string;
  path: string;
  status: number;
  bytes: number;
}

export type StatusClass = '2xx' | '3xx' | '4xx' | '5xx';

export interface LogStats {
  total: number;
  malformed: number;
  bytes: number;
  byStatus: Record<StatusClass, number>;
  topPaths: Array<{ path: string; count: number }>;
}

export function parseLine(line: string): LogEntry | null {
  const parts = line.trim().split(/\s+/);
  if (parts.length !== 5) return null;
  const [time, method, path, statusRaw, bytesRaw] = parts as [string, string, string, string, string];
  if (!/^[1-5]\d\d$/.test(statusRaw) || !/^\d+$/.test(bytesRaw)) return null;
  return { time, method, path, status: Number(statusRaw), bytes: Number(bytesRaw) };
}

/**
 * Считает статистику по файлу лога, читая его построчно потоком.
 * Память не зависит от размера файла: храним только счётчики.
 */
export async function analyzeLog(path: string): Promise<LogStats> {
  const stats: LogStats = {
    total: 0,
    malformed: 0,
    bytes: 0,
    byStatus: { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0 },
    topPaths: [],
  };
  const perPath = new Map<string, number>();

  for await (const line of readLines(createReadStream(path))) {
    if (line.trim() === '') continue;
    const entry = parseLine(line);
    if (!entry) {
      stats.malformed++;
      continue;
    }
    stats.total++;
    stats.bytes += entry.bytes;
    const cls = `${Math.floor(entry.status / 100)}xx`;
    if (cls in stats.byStatus) stats.byStatus[cls as StatusClass]++;
    perPath.set(entry.path, (perPath.get(entry.path) ?? 0) + 1);
  }

  stats.topPaths = [...perPath]
    .map(([p, count]) => ({ path: p, count }))
    .sort((a, b) => b.count - a.count || a.path.localeCompare(b.path))
    .slice(0, 3);
  return stats;
}

/**
 * Копирует из src в dest только строки с ответом 5xx и возвращает их количество.
 * pipeline соединяет чтение → фильтр → запись, сам следит за backpressure
 * и закрывает все потоки, если на любом этапе случилась ошибка.
 */
export async function extractErrors(src: string, dest: string): Promise<number> {
  let count = 0;
  await pipeline(
    createReadStream(src),
    async function* (source: AsyncIterable<Buffer>) {
      for await (const line of readLines(source)) {
        const entry = parseLine(line);
        if (entry && entry.status >= 500) {
          count++;
          yield line + '\n';
        }
      }
    },
    createWriteStream(dest),
  );
  return count;
}

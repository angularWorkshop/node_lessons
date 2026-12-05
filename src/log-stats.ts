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

/** Разбор одной строки — уже готов. Возвращает null, если строка битая. */
export function parseLine(line: string): LogEntry | null {
  const parts = line.trim().split(/\s+/);
  if (parts.length !== 5) return null;
  const [time, method, path, statusRaw, bytesRaw] = parts as [string, string, string, string, string];
  if (!/^[1-5]\d\d$/.test(statusRaw) || !/^\d+$/.test(bytesRaw)) return null;
  return { time, method, path, status: Number(statusRaw), bytes: Number(bytesRaw) };
}

/**
 * Считает статистику по файлу лога.
 *
 * TODO: читайте файл потоком (createReadStream + ваш readLines), а не readFile целиком.
 * - пустые строки пропускаются и нигде не считаются;
 * - битые строки (parseLine вернул null) — только в malformed;
 * - total, bytes, byStatus — по корректным строкам;
 * - topPaths — три самых частых пути по убыванию count, при равенстве — по алфавиту.
 * Если файла нет — промис должен отклониться ошибкой с code === 'ENOENT'.
 */
export async function analyzeLog(path: string): Promise<LogStats> {
  throw new Error(`TODO: analyzeLog(${path})`);
}

/**
 * Копирует из src в dest только строки с ответом 5xx (каждая + '\n') и возвращает их количество.
 *
 * TODO: соберите цепочку через pipeline из 'node:stream/promises':
 *   createReadStream(src) → async function* (source) { … yield line + '\n' } → createWriteStream(dest)
 * Если src нет — промис должен отклониться ошибкой с code === 'ENOENT'.
 */
export async function extractErrors(src: string, dest: string): Promise<number> {
  throw new Error(`TODO: extractErrors(${src}, ${dest})`);
}

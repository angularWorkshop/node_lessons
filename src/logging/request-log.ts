/** Куда interceptor пишет записи. В тестах это обычный массив, в бою — логгер. */
export interface LogEntry {
  method: string;
  url: string;
  statusCode: number;
  requestId: string;
  ms: number;
}

export const REQUEST_LOG = Symbol('REQUEST_LOG');
export type RequestLog = LogEntry[];

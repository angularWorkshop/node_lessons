const KEY_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * Разбирает содержимое .env-файла в объект.
 *
 * Правила:
 * - пустые строки и строки, начинающиеся с #, пропускаются;
 * - необязательный префикс `export `;
 * - пробелы вокруг ключа и `=` игнорируются;
 * - "двойные кавычки": внутри работают \n и \", пробелы сохраняются;
 * - 'одинарные кавычки': значение берётся как есть;
 * - без кавычек: всё до ` #` (комментарий в конце строки), обрезанное по краям;
 * - `=` внутри значения допустим: делим по первому `=`;
 * - повторный ключ перезаписывает предыдущий;
 * - строка без `=` или с недопустимым ключом — ошибка с номером строки.
 */
export function parseEnv(text: string): Record<string, string> {
  const result: Record<string, string> = {};
  const lines = text.split(/\r?\n/);

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (line === '' || line.startsWith('#')) return;

    const withoutExport = line.startsWith('export ') ? line.slice('export '.length).trimStart() : line;
    const eq = withoutExport.indexOf('=');
    if (eq === -1) {
      throw new Error(`.env line ${index + 1}: expected KEY=VALUE, got "${rawLine}"`);
    }

    const key = withoutExport.slice(0, eq).trim();
    if (!KEY_RE.test(key)) {
      throw new Error(`.env line ${index + 1}: invalid key "${key}"`);
    }

    result[key] = parseValue(withoutExport.slice(eq + 1).trim());
  });

  return result;
}

function parseValue(raw: string): string {
  if (raw.startsWith('"')) {
    const end = findClosingQuote(raw);
    return raw
      .slice(1, end)
      .replace(/\\n/g, '\n')
      .replace(/\\"/g, '"');
  }
  if (raw.startsWith("'")) {
    const end = raw.indexOf("'", 1);
    return raw.slice(1, end === -1 ? raw.length : end);
  }
  const comment = raw.indexOf(' #');
  return (comment === -1 ? raw : raw.slice(0, comment)).trim();
}

function findClosingQuote(raw: string): number {
  for (let i = 1; i < raw.length; i++) {
    if (raw[i] === '\\') {
      i++;
      continue;
    }
    if (raw[i] === '"') return i;
  }
  return raw.length;
}

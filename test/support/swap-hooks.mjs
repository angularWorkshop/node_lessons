/**
 * Хук загрузчика Node для мутационной проверки (не трогай).
 * EDUTEC_SWAP="<file-URL модуля из src>=<file-URL мутанта>" — при импорте модуля из src
 * вместо него загружается мутант. Код студента и src/ при этом не меняются.
 */
const [from, to] = (process.env.EDUTEC_SWAP ?? '').split('=');

export async function resolve(specifier, context, nextResolve) {
  const result = await nextResolve(specifier, context);
  if (from && to && result.url === from && context.parentURL !== to) {
    return { ...result, url: to };
  }
  return result;
}

// Resolve public assets relative to the Vite entry, including /repository/play/ on Pages.
export function assetURL(path) {
  const base = import.meta.env?.BASE_URL || '/';
  return new URL(base + path.replace(/^\//, ''), document.baseURI).href;
}

// shortcut: caché simple de una URL por asset; si dos consumidores pidieran el
// mismo asset a la vez con referees distintos, subiría a un contador de referencias.
// Módulo solo de cliente: úsalo desde efectos o acciones del store, nunca en render inicial.
const urlCache = new Map<string, string>();

export const IMAGE_BACKGROUND_PREFIX = 'image:';

export function assetIdFromBackground(background: string): string | null {
  return background.startsWith(IMAGE_BACKGROUND_PREFIX)
    ? background.slice(IMAGE_BACKGROUND_PREFIX.length)
    : null;
}

export function getCachedAssetUrl(assetId: string): string | null {
  return urlCache.get(assetId) ?? null;
}

export function cacheAssetUrl(assetId: string, blob: Blob): string {
  const existing = urlCache.get(assetId);
  if (existing) return existing;
  const url = URL.createObjectURL(blob);
  urlCache.set(assetId, url);
  return url;
}

export function releaseAssetUrl(assetId: string): void {
  const url = urlCache.get(assetId);
  if (!url) return;
  URL.revokeObjectURL(url);
  urlCache.delete(assetId);
}

// Libera todas las object URLs del tablero anterior al cambiar o borrar tablero.
// No revoca una URL que siga aplicada: quien llama debe haber repintado el fondo antes.
export function releaseAllAssetUrls(): void {
  for (const url of urlCache.values()) {
    URL.revokeObjectURL(url);
  }
  urlCache.clear();
}

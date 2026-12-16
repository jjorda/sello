'use client';

import { useEffect, useState } from 'react';
import { cacheAssetUrl, getCachedAssetUrl } from './asset-urls';
import { indexedDBRepository } from '@/lib/repositories/indexeddb-repository';

// Encapsula el patrón que usaba el fondo del canvas: sincronizar estado por
// assetId + resolución async desde el repositorio + caché del helper. Úsalo
// siempre que un componente deba pintar un Blob local (fondo, portadas,
// miniaturas de adjuntos); nunca next/image ni URLs remotas.
// Tras releaseAllAssetUrls (cambio/borrado de tablero) los assetId pintados
// cambian con el tablero, así que la resincronización por id vuelve a resolver
// y no quedan URLs revocadas en pantalla.
export function useAssetUrl(assetId: string | null): string | null {
  const [url, setUrl] = useState<string | null>(() =>
    assetId ? getCachedAssetUrl(assetId) : null
  );
  const [syncedAssetId, setSyncedAssetId] = useState<string | null>(assetId);

  if (syncedAssetId !== assetId) {
    setSyncedAssetId(assetId);
    setUrl(assetId ? getCachedAssetUrl(assetId) : null);
  }

  useEffect(() => {
    if (!assetId) return;
    let cancelled = false;
    const load = async () => {
      let cached = getCachedAssetUrl(assetId);
      if (!cached) {
        const asset = await indexedDBRepository.getAsset(assetId);
        if (cancelled) return;
        if (!asset) {
          setUrl(null);
          return;
        }
        cached = cacheAssetUrl(assetId, asset.blob);
      }
      if (cancelled) return;
      setUrl(cached);
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [assetId]);

  return assetId ? url : null;
}

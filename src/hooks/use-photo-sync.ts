import { useCallback, useEffect, useRef, useState } from "react";

import { photoSyncService } from "../services/photo-sync-service";
import { isSupabasePhotoSyncConfigured } from "../services/supabase-client";

export function usePhotoSync(enabled: boolean) {
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const syncingRef = useRef(false);

  const synchronize = useCallback(async () => {
    if (!enabled || syncingRef.current) return;
    syncingRef.current = true;
    setSyncing(true);
    try {
      const result = await photoSyncService.syncPending();
      setPendingCount(result.pending);
    } catch (error) {
      console.warn("Não foi possível iniciar a sincronização de fotos.", error);
    } finally {
      syncingRef.current = false;
      setSyncing(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;

    void photoSyncService.countPending().then(setPendingCount).catch((error) => {
      console.warn("Não foi possível ler a fila local de fotos.", error);
    });
    void synchronize();
    const interval = setInterval(() => void synchronize(), 60_000);
    return () => {
      clearInterval(interval);
    };
  }, [enabled, synchronize]);

  return {
    configured: isSupabasePhotoSyncConfigured(),
    pendingCount,
    syncing,
    synchronize,
  };
}

import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { photoStorageService } from "../services/photo-storage-service";
import { photoSyncService } from "../services/photo-sync-service";
import type { PhotoSyncStatus } from "../services/photo-storage-service.types";
import colors from "../theme/colors";

const labels: Record<PhotoSyncStatus, string> = {
  error: "Falha ao sincronizar — tentar novamente",
  pending: "Aguardando internet",
  synced: "Sincronizada",
  uploading: "Sincronizando",
};

export function PoolPhotoSyncStatus({ piscinaId }: { piscinaId: string }) {
  const [status, setStatus] = useState<PhotoSyncStatus | null>(null);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const photo = await photoStorageService.getPoolReferencePhoto(piscinaId).catch(() => null);
      if (active) setStatus(photo?.syncStatus ?? null);
    };
    void refresh();
    const interval = setInterval(() => void refresh(), 5_000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [piscinaId]);

  if (!status) return null;

  return (
    <Pressable
      disabled={status !== "error"}
      onPress={() => void photoSyncService.syncPending()}
      style={[styles.badge, status === "error" && styles.error]}
    >
      <Text style={styles.text}>
        {status === "pending" ? `Salva no dispositivo · ${labels[status]}` : labels[status]}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(245, 158, 11, 0.18)",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  error: {
    backgroundColor: "rgba(239, 68, 68, 0.2)",
  },
  text: {
    color: colors.white,
    fontSize: 12,
    fontWeight: "800",
  },
});

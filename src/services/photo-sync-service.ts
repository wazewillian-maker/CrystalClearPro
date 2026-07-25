import { File } from "expo-file-system";

import { photoStorageService } from "./photo-storage-service";
import type { StoredPoolPhoto } from "./photo-storage-service.types";
import { getSupabasePhotoClient, isSupabasePhotoSyncConfigured } from "./supabase-client";

const PHOTO_BUCKET = process.env.EXPO_PUBLIC_SUPABASE_PHOTO_BUCKET || "pool-photos";
const activeUploads = new Set<string>();

async function readLocalPhoto(photo: StoredPoolPhoto) {
  if (process.env.EXPO_OS === "web") {
    const response = await fetch(photo.localUri || photo.uri);
    if (!response.ok) {
      throw new Error("Não foi possível ler a foto armazenada no navegador.");
    }
    return response.blob();
  }

  return new File(photo.localUri || photo.uri).arrayBuffer();
}

function getRemotePath(photo: StoredPoolPhoto) {
  const companyId = photo.companyId || "empresa-nao-identificada";
  return `empresas/${companyId}/piscinas/${photo.poolId}/${photo.tipo}/${photo.id}.jpg`;
}

async function syncPhoto(photo: StoredPoolPhoto) {
  if (activeUploads.has(photo.id)) {
    return;
  }

  activeUploads.add(photo.id);
  try {
    const supabase = getSupabasePhotoClient();
    if (!supabase) return;

    await photoStorageService.updatePhotoRecord(photo.id, {
      lastError: null,
      syncStatus: "uploading",
    });
    const remotePath = photo.remotePath ?? getRemotePath(photo);
    const body = await readLocalPhoto(photo);
    const { error: uploadError } = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(remotePath, body, { contentType: "image/jpeg", upsert: false });

    if (uploadError && !uploadError.message.includes("already exists")) {
      throw uploadError;
    }

    const { error: metadataError } = await supabase.from("photo_records").upsert({
      client_id: photo.clientId,
      company_id: photo.companyId,
      created_at: photo.createdAt,
      id: photo.id,
      photo_type: photo.tipo,
      pool_id: photo.poolId,
      remote_path: remotePath,
      retry_count: photo.retryCount,
      service_id: photo.serviceId,
      sync_status: "synced",
      updated_at: new Date().toISOString(),
    });
    if (metadataError) {
      throw metadataError;
    }

    const { data: signedData, error: signedError } = await supabase.storage
      .from(PHOTO_BUCKET)
      .createSignedUrl(remotePath, 60 * 60);
    if (signedError) {
      throw signedError;
    }

    await photoStorageService.updatePhotoRecord(photo.id, {
      lastError: null,
      remotePath,
      remoteUrl: signedData.signedUrl,
      syncStatus: "synced",
    });
  } catch (error) {
    await photoStorageService.updatePhotoRecord(photo.id, {
      lastError: error instanceof Error ? error.message : "Falha desconhecida na sincronização.",
      retryCount: photo.retryCount + 1,
      syncStatus: "error",
    }).catch(() => undefined);
    console.warn("Falha ao sincronizar foto.", error);
  } finally {
    activeUploads.delete(photo.id);
  }
}

export const photoSyncService = {
  async countPending() {
    return (await photoStorageService.getPendingPhotos()).length;
  },

  async syncPending() {
    if (!isSupabasePhotoSyncConfigured()) {
      try {
        return { configured: false, pending: await this.countPending() };
      } catch (error) {
        console.warn("Não foi possível verificar a fila local de fotos.", error);
        return { configured: false, pending: 0 };
      }
    }

    try {
      const pending = await photoStorageService.getPendingPhotos();
      await Promise.all(pending.map((photo) => syncPhoto({
        ...photo,
        syncStatus: photo.syncStatus === "uploading" ? "pending" : photo.syncStatus,
      })));
      return { configured: true, pending: await this.countPending() };
    } catch (error) {
      console.warn("Não foi possível processar a fila de fotos.", error);
      return { configured: true, pending: await this.countPending().catch(() => 0) };
    }
  },

  async getRemotePoolReferencePhoto(poolId: string, companyId: string) {
    const supabase = getSupabasePhotoClient();
    if (!supabase) return null;
    const { data, error } = await supabase
      .from("photo_records")
      .select("id, remote_path")
      .eq("company_id", companyId)
      .eq("pool_id", poolId)
      .eq("photo_type", "referencia")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !data?.remote_path) return null;
    const { data: signed } = await supabase.storage
      .from(PHOTO_BUCKET)
      .createSignedUrl(data.remote_path, 60 * 60);
    return signed?.signedUrl
      ? { id: data.id as string, remotePath: data.remote_path as string, uri: signed.signedUrl }
      : null;
  },
};

export type PhotoSyncStatus = "pending" | "uploading" | "synced" | "error";
export type PhotoType = "referencia" | "antes" | "depois";

export type StoredPoolPhoto = {
  clientId: string;
  companyId: string;
  createdAt: string;
  id: string;
  lastError: string | null;
  localUri: string;
  piscinaId: string;
  poolId: string;
  remotePath: string | null;
  remoteUrl: string | null;
  retryCount: number;
  serviceId: string | null;
  syncStatus: PhotoSyncStatus;
  tipo: PhotoType;
  updatedAt: string;
  uri: string;
};

export type PhotoStorageService = {
  deletePoolReferencePhoto(piscinaId: string): Promise<void>;
  getPendingPhotos(): Promise<StoredPoolPhoto[]>;
  getPoolReferencePhoto(piscinaId: string): Promise<StoredPoolPhoto | null>;
  replacePoolReferencePhoto(
    piscinaId: string,
    sourceUri: string,
    context?: PhotoSaveContext,
  ): Promise<StoredPoolPhoto>;
  savePoolReferencePhoto(
    piscinaId: string,
    sourceUri: string,
    context?: PhotoSaveContext,
  ): Promise<StoredPoolPhoto>;
  savePhoto(sourceUri: string, context: Required<Pick<PhotoSaveContext, "clientId" | "companyId" | "serviceId" | "tipo">> & { poolId: string }): Promise<StoredPoolPhoto>;
  updatePhotoRecord(id: string, updates: Partial<StoredPoolPhoto>): Promise<StoredPoolPhoto>;
};

export type PhotoSaveContext = {
  clientId?: string;
  companyId?: string;
  serviceId?: string | null;
  tipo?: PhotoType;
};

export function createPoolPhotoId(piscinaId: string) {
  return `${piscinaId}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createPendingPhotoRecord(
  id: string,
  piscinaId: string,
  localUri: string,
  context: PhotoSaveContext = {},
): StoredPoolPhoto {
  const now = new Date().toISOString();
  return {
    clientId: context.clientId ?? "",
    companyId: context.companyId ?? "",
    createdAt: now,
    id,
    lastError: null,
    localUri,
    piscinaId,
    poolId: piscinaId,
    remotePath: null,
    remoteUrl: null,
    retryCount: 0,
    serviceId: context.serviceId ?? null,
    syncStatus: "pending",
    tipo: context.tipo ?? "referencia",
    updatedAt: now,
    uri: localUri,
  };
}

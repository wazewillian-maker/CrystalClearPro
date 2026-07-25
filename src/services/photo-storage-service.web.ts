import {
  createPendingPhotoRecord,
  createPoolPhotoId,
  type PhotoStorageService,
  type StoredPoolPhoto,
} from "./photo-storage-service.types";

const DATABASE_NAME = "crystal-clear-pro-photos";
const DATABASE_VERSION = 1;
const STORE_NAME = "pool-reference-photos";
const objectUrls = new Map<string, string>();

type StoredWebPhoto = {
  blob: Blob;
  record: StoredPoolPhoto;
};

async function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onerror = () => reject(request.error ?? new Error("Não foi possível abrir o armazenamento de fotos."));
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: "piscinaId" });
      }
    };
    request.onsuccess = () => resolve(request.result);
  });
}

async function runTransaction<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore, resolve: (value: T) => void, reject: (reason?: unknown) => void) => void,
) {
  const database = await openDatabase();

  return new Promise<T>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, mode);
    transaction.oncomplete = () => database.close();
    transaction.onerror = () => {
      database.close();
      reject(transaction.error ?? new Error("Falha no armazenamento local da foto."));
    };
    operation(transaction.objectStore(STORE_NAME), resolve, reject);
  });
}

async function sourceUriToBlob(sourceUri: string) {
  const response = await fetch(sourceUri);

  if (!response.ok) {
    throw new Error("Não foi possível ler a foto selecionada.");
  }

  const blob = await response.blob();
  if (!blob.size || !blob.type.startsWith("image/")) {
    throw new Error("A foto selecionada é inválida.");
  }

  return blob;
}

function createDisplayPhoto(record: StoredWebPhoto): StoredPoolPhoto {
  const storedRecord =
    record.record ??
    createPendingPhotoRecord(
      (record as unknown as { id: string }).id,
      (record as unknown as { piscinaId: string }).piscinaId,
      "",
    );
  const previousUrl = objectUrls.get(storedRecord.piscinaId);
  if (previousUrl) {
    URL.revokeObjectURL(previousUrl);
  }

  const uri = URL.createObjectURL(record.blob);
  objectUrls.set(storedRecord.piscinaId, uri);
  return { ...storedRecord, localUri: uri, uri };
}

async function savePoolReferencePhoto(
  piscinaId: string,
  sourceUri: string,
  context = {},
) {
  return savePhotoRecord(piscinaId, piscinaId, sourceUri, context);
}

async function savePhotoRecord(
  storageKey: string,
  piscinaId: string,
  sourceUri: string,
  context = {},
) {
  const id = createPoolPhotoId(piscinaId);
  const record: StoredWebPhoto = {
    blob: await sourceUriToBlob(sourceUri),
    record: createPendingPhotoRecord(id, piscinaId, "", context),
  };

  await runTransaction<void>("readwrite", (store, resolve, reject) => {
    const request = store.put({ ...record, piscinaId: storageKey });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });

  return createDisplayPhoto(record);
}

export const photoStorageService: PhotoStorageService = {
  async deletePoolReferencePhoto(piscinaId) {
    await runTransaction<void>("readwrite", (store, resolve, reject) => {
      const request = store.delete(piscinaId);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
    const previousUrl = objectUrls.get(piscinaId);
    if (previousUrl) {
      URL.revokeObjectURL(previousUrl);
      objectUrls.delete(piscinaId);
    }
  },

  async getPoolReferencePhoto(piscinaId) {
    const record = await runTransaction<StoredWebPhoto | null>("readonly", (store, resolve, reject) => {
      const request = store.get(piscinaId);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve((request.result as StoredWebPhoto | undefined) ?? null);
    });
    return record ? createDisplayPhoto(record) : null;
  },

  async getPendingPhotos() {
    const records = await runTransaction<StoredWebPhoto[]>("readonly", (store, resolve, reject) => {
      const request = store.getAll();
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result as StoredWebPhoto[]);
    });
    return records
      .map(createDisplayPhoto)
      .filter((record) => record.syncStatus !== "synced");
  },

  async replacePoolReferencePhoto(piscinaId, sourceUri, context) {
    return savePoolReferencePhoto(piscinaId, sourceUri, context);
  },

  savePoolReferencePhoto,

  async savePhoto(sourceUri, context) {
    const storageKey = `${context.poolId}:${context.tipo}:${context.serviceId}`;
    return savePhotoRecord(storageKey, context.poolId, sourceUri, context);
  },

  async updatePhotoRecord(id, updates) {
    const records = await runTransaction<Array<StoredWebPhoto & { piscinaId: string }>>(
      "readonly",
      (store, resolve, reject) => {
        const request = store.getAll();
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
      },
    );
    const current = records.find(({ record }) => record.id === id);
    if (!current) {
      throw new Error("Registro local da foto não encontrado.");
    }
    current.record = {
      ...current.record,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    await runTransaction<void>("readwrite", (store, resolve, reject) => {
      const request = store.put(current);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
    return createDisplayPhoto(current);
  },
};

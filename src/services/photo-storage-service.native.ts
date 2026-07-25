import AsyncStorage from "@react-native-async-storage/async-storage";
import { Directory, File, Paths } from "expo-file-system";

import {
  createPendingPhotoRecord,
  createPoolPhotoId,
  type PhotoStorageService,
  type StoredPoolPhoto,
} from "./photo-storage-service.types";

const PHOTO_DIRECTORY = new Directory(Paths.document, "pool-reference-photos");
const METADATA_PREFIX = "@crystal-clear-pro/pool-photo/";

function metadataKey(piscinaId: string) {
  return `${METADATA_PREFIX}${piscinaId}`;
}

function ensurePhotoDirectory() {
  if (!PHOTO_DIRECTORY.exists) {
    PHOTO_DIRECTORY.create({ idempotent: true, intermediates: true });
  }
}

async function savePoolReferencePhoto(piscinaId: string, sourceUri: string, context = {}) {
  return savePhotoFile(piscinaId, piscinaId, sourceUri, context);
}

async function savePhotoFile(storageKey: string, piscinaId: string, sourceUri: string, context = {}) {
  ensurePhotoDirectory();
  const id = createPoolPhotoId(piscinaId);
  const source = new File(sourceUri);
  const destination = new File(PHOTO_DIRECTORY, `${id}.jpg`);
  source.copy(destination);

  if (!destination.exists || destination.size <= 0) {
    throw new Error("Não foi possível copiar a foto para o armazenamento do aplicativo.");
  }

  const previousRaw = await AsyncStorage.getItem(metadataKey(storageKey));
  const previous = previousRaw ? JSON.parse(previousRaw) as StoredPoolPhoto : null;
  const stored = createPendingPhotoRecord(id, piscinaId, destination.uri, context);
  await AsyncStorage.setItem(metadataKey(storageKey), JSON.stringify(stored));

  if (previous?.uri && previous.uri !== destination.uri) {
    const previousFile = new File(previous.uri);
    if (previousFile.exists) {
      previousFile.delete();
    }
  }

  return stored;
}

export const photoStorageService: PhotoStorageService = {
  async deletePoolReferencePhoto(piscinaId) {
    const current = await this.getPoolReferencePhoto(piscinaId);
    if (current?.uri) {
      const file = new File(current.uri);
      if (file.exists) {
        file.delete();
      }
    }
    await AsyncStorage.removeItem(metadataKey(piscinaId));
  },

  async getPoolReferencePhoto(piscinaId) {
    const raw = await AsyncStorage.getItem(metadataKey(piscinaId));
    if (!raw) {
      return null;
    }

    const stored = JSON.parse(raw) as StoredPoolPhoto;
    const file = new File(stored.uri);
    if (!file.exists || file.size <= 0) {
      await AsyncStorage.removeItem(metadataKey(piscinaId));
      return null;
    }
    return stored;
  },

  async getPendingPhotos() {
    const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(METADATA_PREFIX));
    const entries = await AsyncStorage.multiGet(keys);
    return entries
      .map(([, value]) => value ? JSON.parse(value) as StoredPoolPhoto : null)
      .filter((photo): photo is StoredPoolPhoto => Boolean(photo) && photo?.syncStatus !== "synced");
  },

  async replacePoolReferencePhoto(piscinaId, sourceUri, context) {
    return savePoolReferencePhoto(piscinaId, sourceUri, context);
  },

  savePoolReferencePhoto,

  async savePhoto(sourceUri, context) {
    const storageKey = `${context.poolId}:${context.tipo}:${context.serviceId}`;
    return savePhotoFile(storageKey, context.poolId, sourceUri, context);
  },

  async updatePhotoRecord(id, updates) {
    const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(METADATA_PREFIX));
    const entries = await AsyncStorage.multiGet(keys);
    const match = entries.find(([, value]) => value && (JSON.parse(value) as StoredPoolPhoto).id === id);
    if (!match?.[1]) {
      throw new Error("Registro local da foto não encontrado.");
    }
    const current = JSON.parse(match[1]) as StoredPoolPhoto;
    const next = { ...current, ...updates, updatedAt: new Date().toISOString() };
    await AsyncStorage.setItem(match[0], JSON.stringify(next));
    return next;
  },
};

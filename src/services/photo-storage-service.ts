import type { PhotoStorageService } from "./photo-storage-service.types";

let servicePromise: Promise<PhotoStorageService> | undefined;

async function getPlatformService() {
  servicePromise ??=
    process.env.EXPO_OS === "web"
      ? import("./photo-storage-service.web").then((module) => module.photoStorageService)
      : import("./photo-storage-service.native").then((module) => module.photoStorageService);
  return servicePromise;
}

export const photoStorageService: PhotoStorageService = {
  async deletePoolReferencePhoto(piscinaId) {
    return (await getPlatformService()).deletePoolReferencePhoto(piscinaId);
  },
  async getPoolReferencePhoto(piscinaId) {
    return (await getPlatformService()).getPoolReferencePhoto(piscinaId);
  },
  async getPendingPhotos() {
    return (await getPlatformService()).getPendingPhotos();
  },
  async replacePoolReferencePhoto(piscinaId, sourceUri, context) {
    return (await getPlatformService()).replacePoolReferencePhoto(piscinaId, sourceUri, context);
  },
  async savePoolReferencePhoto(piscinaId, sourceUri, context) {
    return (await getPlatformService()).savePoolReferencePhoto(piscinaId, sourceUri, context);
  },
  async savePhoto(sourceUri, context) {
    return (await getPlatformService()).savePhoto(sourceUri, context);
  },
  async updatePhotoRecord(id, updates) {
    return (await getPlatformService()).updatePhotoRecord(id, updates);
  },
};

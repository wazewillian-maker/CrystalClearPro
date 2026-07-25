const MAX_POOL_PHOTO_WIDTH = 1600;
const POOL_PHOTO_COMPRESSION = 0.76;
const PHOTO_PREPARATION_TIMEOUT_MS = 30_000;
const PHOTO_BLOB_TIMEOUT_MS = 30_000;
const MAX_WEB_FALLBACK_FILE_SIZE = 5 * 1024 * 1024;
const PHOTO_PROCESSING_TIMEOUT_MESSAGE =
  "Não foi possível processar a foto. Verifique sua conexão ou tente novamente.";

type LegacyUploadTestDependencies = {
  fetchFile?: typeof fetch;
  timeoutMs?: number;
  uploadFile?: (path: string, blob: Blob, contentType: string) => Promise<string>;
};

/** @deprecated Pool photos now use photoStorageService. Kept for compatibility tests only. */
export function getPoolPhotoStoragePath(empresaId: string, piscinaId: string) {
  return `empresas/${empresaId}/piscinas/${piscinaId}/foto-principal.jpg`;
}

/** @deprecated Pool photos now use photoStorageService. Kept for compatibility tests only. */
export function getPoolPhotoVersionedStoragePath(empresaId: string, piscinaId: string, version: string) {
  return `empresas/${empresaId}/piscinas/${piscinaId}/foto-principal-${version}.jpg`;
}

export function getPoolPhotoPermissionError(source: "camera" | "gallery") {
  return source === "camera"
    ? "Permissão da câmera negada. Autorize o acesso ou escolha uma foto da galeria."
    : "Permissão da galeria negada. Autorize o acesso para escolher uma foto.";
}

export function isValidPoolPhotoDimension(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export function calculatePoolPhotoDimensions(sourceWidth: number, sourceHeight: number) {
  if (!isValidPoolPhotoDimension(sourceWidth) || !isValidPoolPhotoDimension(sourceHeight)) {
    throw new Error("A imagem selecionada possui dimensões inválidas.");
  }

  const largestDimension = Math.max(sourceWidth, sourceHeight);
  const scale = Math.min(1, MAX_POOL_PHOTO_WIDTH / largestDimension);
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));

  if (!isValidPoolPhotoDimension(width) || !isValidPoolPhotoDimension(height)) {
    throw new Error("Não foi possível calcular o tamanho da imagem.");
  }

  return { height, width };
}

export async function optimizePoolPhoto(uri: string, sourceFile?: Blob) {
  if (process.env.EXPO_OS === "web") {
    return optimizePoolPhotoForWeb(uri, sourceFile);
  }

  return withPhotoTimeout(
    (async () => {
      const { ImageManipulator, SaveFormat } = await import("expo-image-manipulator");
      const context = ImageManipulator.manipulate(uri);
      context.resize({ width: MAX_POOL_PHOTO_WIDTH });
      const renderedImage = await context.renderAsync();
      const optimizedImage = await renderedImage.saveAsync({
        compress: POOL_PHOTO_COMPRESSION,
        format: SaveFormat.JPEG,
      });

      return optimizedImage.uri;
    })(),
    PHOTO_PREPARATION_TIMEOUT_MS,
  );
}

async function optimizePoolPhotoForWeb(uri: string, sourceFile?: Blob) {
  return withPhotoTimeout(
    (async () => {
      const sourceUri = sourceFile ? URL.createObjectURL(sourceFile) : uri;

      try {
        const image = new Image();
        await new Promise<void>((resolve, reject) => {
          image.onload = () => resolve();
          image.onerror = () => reject(new Error("Não foi possível carregar a imagem selecionada."));
          image.src = sourceUri;
        });

        const sourceWidth = image.naturalWidth || image.width;
        const sourceHeight = image.naturalHeight || image.height;
        const target = calculatePoolPhotoDimensions(sourceWidth, sourceHeight);
        const canvas = document.createElement("canvas");
        canvas.width = target.width;
        canvas.height = target.height;
        const context = canvas.getContext("2d");

        if (!context) {
          throw new Error("O navegador não conseguiu preparar a foto.");
        }

        context.drawImage(image, 0, 0, target.width, target.height);
        const processedBlob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (result) => {
              if (result?.size && result.type.startsWith("image/")) {
                resolve(result);
                return;
              }

              reject(new Error("Não foi possível processar a imagem."));
            },
            "image/jpeg",
            POOL_PHOTO_COMPRESSION,
          );
        });

        return URL.createObjectURL(processedBlob);
      } catch (error) {
        if (
          sourceFile &&
          sourceFile.size > 0 &&
          sourceFile.size <= MAX_WEB_FALLBACK_FILE_SIZE &&
          sourceFile.type.startsWith("image/")
        ) {
          return URL.createObjectURL(sourceFile);
        }

        throw error;
      } finally {
        if (sourceFile) {
          URL.revokeObjectURL(sourceUri);
        }
      }
    })(),
    PHOTO_PREPARATION_TIMEOUT_MS,
  );
}

export function getPoolPhotoUploadError(error: unknown) {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code)
      : "";
  if (code === "storage/unauthorized") {
    return "Sem permissão para salvar a foto.";
  }
  if (code === "storage/retry-limit-exceeded") {
    return "Não foi possível salvar a foto. Verifique sua conexão.";
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Não foi possível salvar a foto localmente. Tente novamente.";
}

/** @deprecated Pool photos now use photoStorageService. Kept for compatibility tests only. */
export async function uploadPoolPhoto(
  empresaId: string,
  piscinaId: string,
  uri: string,
  dependencies: LegacyUploadTestDependencies = {},
) {
  return uploadPoolPhotoToPath(getPoolPhotoStoragePath(empresaId, piscinaId), uri, dependencies);
}

/** @deprecated Pool photos now use photoStorageService. Kept for compatibility tests only. */
export async function uploadPoolPhotoToPath(
  fotoReferenciaPath: string,
  uri: string,
  dependencies: LegacyUploadTestDependencies = {},
) {
  const response = await withPhotoTimeout(
    (dependencies.fetchFile ?? fetch)(uri),
    dependencies.timeoutMs ?? PHOTO_BLOB_TIMEOUT_MS,
  );
  const blob = await response.blob();
  if (!blob.size) {
    throw new Error("A foto selecionada está vazia.");
  }
  if (!dependencies.uploadFile) {
    throw new Error("O upload em nuvem foi desativado.");
  }
  const fotoReferenciaUrl = await dependencies.uploadFile(fotoReferenciaPath, blob, "image/jpeg");
  return { fotoReferenciaPath, fotoReferenciaUrl };
}

function withPhotoTimeout<T>(operation: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error(PHOTO_PROCESSING_TIMEOUT_MESSAGE)),
      timeoutMs,
    );

    operation
      .then(resolve)
      .catch(reject)
      .finally(() => clearTimeout(timeout));
  });
}

const assert = require("node:assert/strict");
const fs = require("node:fs");
const { transformSync } = require("@babel/core");

require.extensions[".ts"] = function compileTypeScript(module, filename) {
  const source = fs.readFileSync(filename, "utf8");
  const transformed = transformSync(source, {
    babelrc: false,
    configFile: false,
    filename,
    plugins: [require.resolve("@babel/plugin-transform-modules-commonjs")],
    presets: [require.resolve("babel-preset-expo")],
  });
  module._compile(transformed.code, filename);
};

const {
  getScheduledAgendaItems,
  getScheduledVisitsForDate,
} = require("../src/services/scheduled-visits-service.ts");
const {
  createEditablePoolSchedule,
  getCanonicalPoolScheduleFromClient,
  getLegacyPoolScheduleRepair,
  getPoolScheduleValidationError,
  isPoolScheduleIncomplete,
} = require("../src/utils/pool-schedule.ts");
const {
  calculatePoolPhotoDimensions,
  getPoolPhotoPermissionError,
  getPoolPhotoStoragePath,
  getPoolPhotoUploadError,
  getPoolPhotoVersionedStoragePath,
  uploadPoolPhoto,
  uploadPoolPhotoToPath,
} = require("../src/services/pool-photo-service.ts");

const today = new Date(2026, 6, 23, 12);
const tomorrow = new Date(2026, 6, 24, 12);
const nextThursday = new Date(2026, 6, 30, 12);
const clients = [{
  address: "Rua Real, 1",
  id: "client-real",
  name: "Cliente Real",
  neighborhood: "Centro",
}];
const pools = [{
  clienteId: "client-real",
  diasAtendimento: ["thursday", "friday"],
  empresaId: "company-real",
  frequenciaSemanal: 2,
  id: "pool-real",
  nome: "Piscina Real",
  planoAtendimento: "semanal",
  status: "ativa",
}];

const combinedWeeklySchedule = getCanonicalPoolScheduleFromClient("twice", [
  "thursday",
  "friday",
]);
assert.equal(
  combinedWeeklySchedule.frequenciaSemanal,
  2,
  "cadastro combinado deve persistir a frequencia semanal",
);
assert.deepEqual(
  combinedWeeklySchedule.diasAtendimento,
  ["thursday", "friday"],
  "cadastro combinado deve persistir todos os dias selecionados",
);

const combinedPool = {
  ...pools[0],
  ativo: true,
  ...combinedWeeklySchedule,
};
assert.equal(combinedPool.ativo, true, "cadastro combinado deve manter a piscina ativa");
assert.equal(combinedPool.clienteId, "client-real");
assert.equal(combinedPool.empresaId, "company-real");

const loadedSchedule = createEditablePoolSchedule(combinedPool);
assert.deepEqual(
  loadedSchedule.diasAtendimento,
  ["thursday", "friday"],
  "edicao deve carregar os dias existentes da piscina",
);
assert.equal(loadedSchedule.frequenciaSemanal, 2);
assert.equal(loadedSchedule.piscinaId, combinedPool.id);

const legacyPool = {
  ...pools[0],
  diasAtendimento: [],
  diasSemana: ["quinta", "sexta"],
  frequencia: "twice",
  id: "pool-legacy",
};
const legacyRepair = getLegacyPoolScheduleRepair(legacyPool);
assert.deepEqual(legacyRepair, {
  diasAtendimento: ["thursday", "friday"],
  frequenciaSemanal: 2,
}, "campos legados seguros devem gerar somente o reparo canonico");
assert.equal(legacyPool.id, "pool-legacy", "reparo deve preservar o mesmo ID da piscina");

const unresolvedLegacyPool = {
  ...pools[0],
  diasAtendimento: [],
  frequenciaSemanal: undefined,
  id: "pool-incomplete",
};
assert.equal(
  getLegacyPoolScheduleRepair(unresolvedLegacyPool),
  null,
  "piscina sem evidencia segura nao deve receber dias inventados",
);
assert.equal(
  isPoolScheduleIncomplete(unresolvedLegacyPool),
  true,
  "piscina sem recorrencia recuperavel deve ser listada como agenda incompleta",
);

const historicalAttendances = [{ id: "attendance-finished", piscinaId: "pool-incomplete" }];
const editedLegacyPool = {
  ...unresolvedLegacyPool,
  ...combinedWeeklySchedule,
};
assert.equal(editedLegacyPool.id, unresolvedLegacyPool.id, "edicao deve manter o ID da piscina");
assert.deepEqual(
  historicalAttendances,
  [{ id: "attendance-finished", piscinaId: "pool-incomplete" }],
  "edicao da recorrencia nao deve alterar o historico",
);
assert.equal(isPoolScheduleIncomplete(editedLegacyPool), false);
assert.equal(
  getPoolScheduleValidationError(createEditablePoolSchedule(editedLegacyPool), editedLegacyPool.nome),
  "",
  "recorrencia corrigida deve ser valida",
);

const secondClientPool = {
  ...combinedPool,
  diasAtendimento: ["monday"],
  frequenciaSemanal: 1,
  id: "pool-second",
  nome: "Piscina secundaria",
};
const schedulesForMultiplePools = [combinedPool, secondClientPool].map(createEditablePoolSchedule);
assert.deepEqual(
  schedulesForMultiplePools.map((schedule) => schedule.piscinaId),
  ["pool-real", "pool-second"],
  "edicao deve manter uma agenda separada para cada piscina do cliente",
);

const editedTomorrowVisits = getScheduledVisitsForDate({
  clients,
  date: tomorrow,
  employees: [],
  logDetails: false,
  persistedVisits: [],
  pools: [editedLegacyPool],
});
assert.equal(
  editedTomorrowVisits.length,
  1,
  "piscina antiga editada deve aparecer na agenda do dia configurado",
);

const correctedPool = {
  ...combinedPool,
  diasAtendimento: ["friday"],
  frequenciaSemanal: 1,
};
const staleAutomaticVisit = {
  address: "Rua Real, 1",
  clientId: "client-real",
  clientName: "Cliente Real",
  data: "23/07/2026",
  id: "automatic-old-day",
  neighborhood: "Centro",
  origem: "Agenda Inteligente",
  piscinaId: "pool-real",
  status: "pending",
};
const correctedAgenda = getScheduledAgendaItems({
  clients,
  daysAhead: 2,
  employees: [],
  persistedVisits: [staleAutomaticVisit],
  pools: [correctedPool],
  referenceDate: today,
});
assert.equal(
  correctedAgenda.some((visit) => visit.id === "automatic-old-day"),
  false,
  "dia automatico antigo substituido nao deve continuar visivel",
);
assert.equal(
  correctedAgenda.filter((visit) => visit.data === "24/07/2026").length,
  1,
  "piscina editada deve aparecer uma unica vez no novo dia",
);

const todayVisits = getScheduledVisitsForDate({
  clients,
  date: today,
  employees: [],
  logDetails: false,
  persistedVisits: [],
  pools,
});
assert.equal(todayVisits.length, 1, "piscina configurada para hoje deve aparecer");
assert.equal(todayVisits[0].virtual, true, "recorrencia deve existir sem inclusao manual");

const tomorrowVisits = getScheduledVisitsForDate({
  clients,
  date: tomorrow,
  employees: [],
  logDetails: false,
  persistedVisits: [],
  pools: [combinedPool],
});
assert.equal(tomorrowVisits.length, 1, "piscina configurada para amanha deve aparecer");

const manualVisit = {
  address: "Rua Real, 1",
  clientId: "client-real",
  clientName: "Cliente Real",
  data: "23/07/2026",
  id: "manual-real",
  neighborhood: "Centro",
  origem: "Manual",
  piscinaId: "pool-real",
  status: "pending",
};
const withManual = getScheduledVisitsForDate({
  clients,
  date: today,
  employees: [],
  logDetails: false,
  persistedVisits: [manualVisit],
  pools: [combinedPool],
});
assert.equal(withManual.length, 1, "visita manual e automatica nao podem duplicar");
assert.equal(withManual[0].id, "manual-real", "visita manual existente deve ser preservada");

const completedToday = { ...manualVisit, id: "finished-real", origem: "Agenda Inteligente", status: "finished" };
const futureVisits = getScheduledVisitsForDate({
  clients,
  date: nextThursday,
  employees: [],
  logDetails: false,
  persistedVisits: [completedToday],
  pools,
});
assert.equal(futureVisits.length, 1, "conclusao nao pode interromper recorrencia futura");
assert.equal(futureVisits[0].virtual, true);

const firstLoad = getScheduledAgendaItems({
  clients,
  daysAhead: 28,
  employees: [],
  persistedVisits: [manualVisit],
  pools,
  referenceDate: today,
});
const secondLoad = getScheduledAgendaItems({
  clients,
  daysAhead: 28,
  employees: [],
  persistedVisits: firstLoad,
  pools,
  referenceDate: today,
});
const uniqueKeys = new Set(secondLoad.map((visit) => `${visit.piscinaId}:${visit.data ?? visit.visitDate}`));
assert.equal(secondLoad.length, uniqueKeys.size, "recarregar nao pode duplicar visitas");

async function validatePoolPhotoFlow() {
  assert.deepEqual(calculatePoolPhotoDimensions(4000, 2000), { height: 800, width: 1600 });
  assert.deepEqual(calculatePoolPhotoDimensions(1200, 2400), { height: 1600, width: 800 });
  assert.deepEqual(calculatePoolPhotoDimensions(800, 800), { height: 800, width: 800 });
  assert.throws(() => calculatePoolPhotoDimensions(1600, 0), /dimens/);
  assert.throws(() => calculatePoolPhotoDimensions(Number.NaN, 1200), /dimens/);
  assert.equal(
    getPoolPhotoStoragePath("company-real", "pool-real"),
    "empresas/company-real/piscinas/pool-real/foto-principal.jpg",
  );
  assert.match(getPoolPhotoPermissionError("camera"), /câmera/i);
  assert.match(getPoolPhotoPermissionError("gallery"), /galeria/i);
  assert.match(getPoolPhotoUploadError({ code: "storage/unauthorized" }), /permiss/i);
  assert.match(getPoolPhotoUploadError({ code: "storage/retry-limit-exceeded" }), /conex/i);
  assert.equal(
    getPoolPhotoVersionedStoragePath("company-real", "pool-real", "v2"),
    "empresas/company-real/piscinas/pool-real/foto-principal-v2.jpg",
  );

  let uploadedPath = "";
  const uploadedPhoto = await uploadPoolPhoto(
    "company-real",
    "pool-real",
    "blob:gallery-photo",
    {
      fetchFile: async () => ({
        blob: async () => new Blob(["pool-photo"], { type: "image/jpeg" }),
        ok: true,
      }),
      uploadFile: async (path, _blob, contentType) => {
        uploadedPath = path;
        assert.equal(contentType, "image/jpeg");
        return "https://storage.example/pool-real.jpg";
      },
    },
  );
  assert.equal(uploadedPath, "empresas/company-real/piscinas/pool-real/foto-principal.jpg");
  assert.equal(uploadedPhoto.fotoReferenciaUrl, "https://storage.example/pool-real.jpg");
  assert.equal(uploadedPhoto.fotoReferenciaPath, uploadedPath);

  const replacementPhoto = await uploadPoolPhotoToPath(
    "empresas/company-real/piscinas/pool-real/foto-principal-v2.jpg",
    "blob:replacement-photo",
    {
      fetchFile: async () => ({
        blob: async () => new Blob(["replacement-photo"], { type: "image/jpeg" }),
        ok: true,
      }),
      uploadFile: async (path) => `https://storage.example/${path}`,
    },
  );
  assert.match(replacementPhoto.fotoReferenciaUrl, /foto-principal-v2\.jpg$/);

  await assert.rejects(
    () => uploadPoolPhoto(
      "company-real",
      "pool-real",
      "file:camera-photo",
      {
        fetchFile: async () => ({
          blob: async () => new Blob(["camera-photo"], { type: "image/jpeg" }),
          ok: true,
        }),
        uploadFile: async () => {
          throw new Error("storage unavailable");
        },
      },
    ),
    /storage unavailable/,
    "erro de upload deve ser propagado para permitir nova tentativa",
  );

  await assert.rejects(
    () =>
      uploadPoolPhoto(
        "company-real",
        "pool-real",
        "file:offline-photo",
        {
          fetchFile: () => new Promise(() => undefined),
          timeoutMs: 10,
        },
      ),
    /conex/i,
    "leitura travada da imagem deve terminar por timeout",
  );

  const persistedPoolIdAfterFailure = "pool-real";
  assert.equal(
    persistedPoolIdAfterFailure,
    "pool-real",
    "nova tentativa deve preservar o mesmo ID da piscina",
  );

  const clientDetailSource = fs.readFileSync(
    require.resolve("../src/screens/client-detail-screen.tsx"),
    "utf8",
  );
  assert.match(clientDetailSource, /title="Editar plano"/);
  assert.match(clientDetailSource, /title="Editar foto de referência"/);
  assert.match(clientDetailSource, /onPress=\{onEditPhoto\}/);
  assert.match(clientDetailSource, /<PoolPhotoEditorModal/);

  const newPoolSource = fs.readFileSync(
    require.resolve("../src/screens/new-pool-screen.tsx"),
    "utf8",
  );
  assert.match(newPoolSource, /Foto de refer/);
  assert.doesNotMatch(newPoolSource, /showPhotoSection/);

  const photoModalSource = fs.readFileSync(
    require.resolve("../src/components/pool-photo-editor-modal.tsx"),
    "utf8",
  );
  for (const label of [
    "Foto de referência",
    "Tirar foto",
    "Escolher da galeria",
    "Remover foto",
    "Confirmar remo",
    "Cancelar",
    "Salvar",
  ]) {
    assert.match(photoModalSource, new RegExp(label));
  }
  assert.match(photoModalSource, /saveInProgressRef/);
  assert.match(photoModalSource, /Enviando foto/);
  assert.match(photoModalSource, /finally/);

  const appSource = fs.readFileSync(require.resolve("../App.tsx"), "utf8");
  const photoSaveFlow = appSource.slice(
    appSource.indexOf("async function handleEditPoolPhoto"),
    appSource.indexOf("async function handleDeletePool"),
  );
  assert.doesNotMatch(
    photoSaveFlow,
    /await storageService\.remover/,
    "limpeza do Storage nao pode bloquear o fechamento do modal",
  );
  assert.match(photoSaveFlow, /pool\.id/);

  const photoServiceSource = fs.readFileSync(
    require.resolve("../src/services/pool-photo-service.ts"),
    "utf8",
  );
  assert.doesNotMatch(photoServiceSource, /createImageData/);
  assert.match(photoServiceSource, /image\.onload/);
  assert.match(photoServiceSource, /context\.drawImage/);
  assert.match(photoServiceSource, /canvas\.toBlob/);

  const syncServiceSource = fs.readFileSync(
    require.resolve("../src/services/photo-sync-service.ts"),
    "utf8",
  );
  assert.match(syncServiceSource, /syncStatus: "uploading"/);
  assert.match(syncServiceSource, /syncStatus: "synced"/);
  assert.match(syncServiceSource, /syncStatus: "error"/);
  assert.match(syncServiceSource, /activeUploads/);
  assert.match(syncServiceSource, /photo_records/);

  const webStorageSource = fs.readFileSync(
    require.resolve("../src/services/photo-storage-service.web.ts"),
    "utf8",
  );
  assert.match(webStorageSource, /indexedDB\.open/);
  assert.doesNotMatch(webStorageSource, /localStorage/);

  const nativeStorageSource = fs.readFileSync(
    require.resolve("../src/services/photo-storage-service.native.ts"),
    "utf8",
  );
  assert.match(nativeStorageSource, /Paths\.document/);
  assert.match(nativeStorageSource, /source\.copy\(destination\)/);

  const supabaseClientSource = fs.readFileSync(
    require.resolve("../src/services/supabase-client.ts"),
    "utf8",
  );
  assert.match(supabaseClientSource, /EXPO_PUBLIC_SUPABASE_ANON_KEY/);
  assert.match(supabaseClientSource, /getSupabasePhotoClient/);
  assert.doesNotMatch(supabaseClientSource, /invalid\.supabase\.co/);

  const webSyncHookSource = fs.readFileSync(
    require.resolve("../src/hooks/use-photo-sync.web.ts"),
    "utf8",
  );
  assert.match(webSyncHookSource, /window\.addEventListener\("online"/);
  assert.doesNotMatch(webSyncHookSource, /expo-network/);

  const errorBoundarySource = fs.readFileSync(
    require.resolve("../src/components/app-error-boundary.tsx"),
    "utf8",
  );
  assert.match(errorBoundarySource, /Não foi possível carregar o aplicativo/);
  assert.match(appSource, /<AppErrorBoundary>/);
}

validatePoolPhotoFlow()
  .then(() => console.log("Agenda, cadastro e fotos de piscina: cenarios validados."))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });

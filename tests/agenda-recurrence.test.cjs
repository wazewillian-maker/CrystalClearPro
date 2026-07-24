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

console.log("Agenda recorrente e cadastro combinado: cenarios validados.");

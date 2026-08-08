const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { assertFails, assertSucceeds, initializeTestEnvironment } = require("@firebase/rules-unit-testing");
const {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} = require("firebase/firestore");

const PROJECT_ID = "next-pool-rules-test";
const rules = fs.readFileSync(path.join(__dirname, "..", "firestore.rules"), "utf8");

let testEnv;

function dbFor(uid) {
  return uid ? testEnv.authenticatedContext(uid).firestore() : testEnv.unauthenticatedContext().firestore();
}

async function seed() {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    const users = {
      ownerA: { ativo: true, empresaId: "empresa-a", nome: "Dono A", perfil: "dono", status: "ativo" },
      ownerB: { ativo: true, empresaId: "empresa-b", nome: "Dono B", perfil: "dono", status: "ativo" },
      partnerA: { ativo: true, empresaId: "empresa-a", nome: "Socio A", perfil: "socio", status: "ativo" },
      employeeA: {
        ativo: true,
        empresaId: "empresa-a",
        funcionarioId: "employee-record-a",
        nome: "Funcionario A",
        perfil: "funcionario",
        status: "ativo",
      },
      employeeA2: {
        ativo: true,
        empresaId: "empresa-a",
        funcionarioId: "employee-record-a2",
        nome: "Funcionario A2",
        perfil: "funcionario",
        status: "ativo",
      },
      clientAUser: {
        ativo: true,
        clienteId: "client-a",
        empresaId: "empresa-a",
        nome: "Cliente A",
        perfil: "cliente",
        status: "ativo",
      },
      inactiveA: { ativo: false, empresaId: "empresa-a", nome: "Inativo", perfil: "funcionario", status: "inativo" },
    };

    for (const [id, data] of Object.entries(users)) {
      await setDoc(doc(db, "usuarios", id), data);
    }

    await setDoc(doc(db, "empresas", "empresa-a"), { empresaId: "empresa-a", nome: "Empresa A", status: "ativa" });
    await setDoc(doc(db, "empresas", "empresa-b"), { empresaId: "empresa-b", nome: "Empresa B", status: "ativa" });
    await setDoc(doc(db, "configuracoesEmpresa", "empresa-a"), { empresaId: "empresa-a", nomeEmpresa: "Empresa A" });
    await setDoc(doc(db, "clientes", "client-a"), { empresaId: "empresa-a", nome: "Cliente A", status: "ativo", telefone: "111" });
    await setDoc(doc(db, "clientes", "client-b"), { empresaId: "empresa-b", nome: "Cliente B", status: "ativo", telefone: "222" });
    await setDoc(doc(db, "piscinas", "pool-a"), {
      clienteId: "client-a",
      empresaId: "empresa-a",
      funcionarioId: "employee-record-a",
      nome: "Piscina A",
      status: "ativa",
      valorMensal: 500,
    });
    await setDoc(doc(db, "piscinas", "pool-a2"), {
      clienteId: "client-a",
      empresaId: "empresa-a",
      funcionarioId: "employee-record-a2",
      nome: "Piscina A2",
      status: "ativa",
    });
    await setDoc(doc(db, "piscinas", "pool-b"), {
      clienteId: "client-b",
      empresaId: "empresa-b",
      nome: "Piscina B",
      status: "ativa",
    });
    await setDoc(doc(db, "piscinasOperacionais", "pool-a"), {
      bairro: "Centro",
      clienteId: "client-a",
      clienteNome: "Cliente A",
      empresaId: "empresa-a",
      funcionarioId: "employee-record-a",
      nome: "Piscina A",
      piscinaId: "pool-a",
      status: "ativa",
    });
    await setDoc(doc(db, "piscinasOperacionais", "pool-a2"), {
      bairro: "Centro",
      clienteId: "client-a",
      clienteNome: "Cliente A",
      empresaId: "empresa-a",
      funcionarioId: "employee-record-a2",
      nome: "Piscina A2",
      piscinaId: "pool-a2",
      status: "ativa",
    });
    await setDoc(doc(db, "visitas", "visit-a"), {
      clienteId: "client-a",
      data: "2026-08-03",
      empresaId: "empresa-a",
      funcionarioId: "employee-record-a",
      origem: "agenda",
      piscinaId: "pool-a",
      status: "pendente",
    });
    await setDoc(doc(db, "visitas", "visit-a2"), {
      clienteId: "client-a",
      data: "2026-08-03",
      empresaId: "empresa-a",
      funcionarioId: "employee-record-a2",
      origem: "agenda",
      piscinaId: "pool-a2",
      status: "pendente",
    });
    await setDoc(doc(db, "financeiro", "finance-a"), {
      clienteId: "client-a",
      empresaId: "empresa-a",
      mesReferencia: "2026-08",
      status: "pendente",
    });
    await setDoc(doc(db, "funcionarios", "employee-record-a"), {
      empresaId: "empresa-a",
      funcao: "funcionario",
      nome: "Funcionario A",
      status: "ativo",
      usuarioId: "employeeA",
    });
  });
}

async function runCase(name, operation) {
  await operation();
  process.stdout.write(`✓ ${name}\n`);
}

async function main() {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules },
  });

  try {
    await testEnv.clearFirestore();
    await seed();

    await runCase("nao autenticado nao le dados privados", async () => {
      await assertFails(getDoc(doc(dbFor(), "clientes", "client-a")));
    });

    await runCase("nao autenticado nao descobre se existe dono", async () => {
      await assertFails(getDocs(query(collection(dbFor(), "usuarios"), where("perfil", "==", "dono"))));
    });

    await runCase("dono le e lista a propria empresa", async () => {
      const db = dbFor("ownerA");
      await assertSucceeds(getDoc(doc(db, "clientes", "client-a")));
      const result = await assertSucceeds(getDocs(query(collection(db, "clientes"), where("empresaId", "==", "empresa-a"))));
      assert.equal(result.size, 1);
    });

    await runCase("dono nao le outra empresa", async () => {
      await assertFails(getDoc(doc(dbFor("ownerA"), "clientes", "client-b")));
    });

    await runCase("socio administra somente a propria empresa", async () => {
      const db = dbFor("partnerA");
      await assertSucceeds(setDoc(doc(db, "clientes", "client-created-by-partner"), {
        empresaId: "empresa-a",
        nome: "Novo cliente",
        status: "ativo",
      }));
      await assertFails(setDoc(doc(db, "clientes", "foreign-client"), {
        empresaId: "empresa-b",
        nome: "Invasao",
        status: "ativo",
      }));
      await assertFails(updateDoc(doc(db, "usuarios", "ownerA"), { ativo: false, status: "inativo" }));
    });

    await runCase("funcionario le somente piscina e visita atribuidas", async () => {
      const db = dbFor("employeeA");
      await assertSucceeds(getDoc(doc(db, "piscinasOperacionais", "pool-a")));
      await assertFails(getDoc(doc(db, "piscinasOperacionais", "pool-a2")));
      await assertFails(getDoc(doc(db, "piscinas", "pool-a")));
      await assertSucceeds(getDoc(doc(db, "visitas", "visit-a")));
      await assertFails(getDoc(doc(db, "visitas", "visit-a2")));
    });

    await runCase("funcionario nao le financeiro", async () => {
      await assertFails(getDoc(doc(dbFor("employeeA"), "financeiro", "finance-a")));
    });

    await runCase("funcionario nao promove a si mesmo", async () => {
      await assertFails(updateDoc(doc(dbFor("employeeA"), "usuarios", "employeeA"), { perfil: "dono" }));
    });

    await runCase("funcionario nao altera empresaId", async () => {
      await assertFails(updateDoc(doc(dbFor("employeeA"), "visitas", "visit-a"), { empresaId: "empresa-b" }));
      await assertFails(updateDoc(doc(dbFor("employeeA"), "usuarios", "employeeA"), { empresaId: "empresa-b" }));
    });

    await runCase("usuario inativo e bloqueado", async () => {
      await assertFails(getDoc(doc(dbFor("inactiveA"), "usuarios", "inactiveA")));
      await assertFails(getDoc(doc(dbFor("inactiveA"), "piscinas", "pool-a")));
    });

    await runCase("usuario ativo le o proprio perfil", async () => {
      await assertSucceeds(getDoc(doc(dbFor("employeeA"), "usuarios", "employeeA")));
    });

    await runCase("usuario nao le perfil de outra empresa", async () => {
      await assertFails(getDoc(doc(dbFor("employeeA"), "usuarios", "ownerB")));
    });

    await runCase("cliente e piscina de outra empresa sao isolados", async () => {
      const db = dbFor("ownerB");
      await assertFails(getDoc(doc(db, "clientes", "client-a")));
      await assertFails(getDoc(doc(db, "piscinas", "pool-a")));
    });

    await runCase("cliente autenticado le somente seus dados", async () => {
      const db = dbFor("clientAUser");
      await assertSucceeds(getDoc(doc(db, "clientes", "client-a")));
      await assertSucceeds(getDoc(doc(db, "piscinasOperacionais", "pool-a")));
      await assertFails(getDoc(doc(db, "piscinas", "pool-a")));
      await assertFails(getDoc(doc(db, "clientes", "client-b")));
    });

    await runCase("funcionario cria atendimento apenas para visita atribuida", async () => {
      const db = dbFor("employeeA");
      await assertSucceeds(setDoc(doc(db, "atendimentos", "attendance-own"), {
        checklist: {},
        clienteId: "client-a",
        data: "2026-08-03",
        empresaId: "empresa-a",
        funcionarioId: "employee-record-a",
        piscinaId: "pool-a",
        status: "concluido",
        visitaId: "visit-a",
      }));
      await assertFails(setDoc(doc(db, "atendimentos", "attendance-other"), {
        checklist: {},
        clienteId: "client-a",
        data: "2026-08-03",
        empresaId: "empresa-a",
        funcionarioId: "employee-record-a2",
        piscinaId: "pool-a2",
        status: "concluido",
        visitaId: "visit-a2",
      }));
    });

    await runCase("atendimento nao pode pertencer a outra empresa", async () => {
      await assertFails(setDoc(doc(dbFor("ownerA"), "atendimentos", "attendance-foreign"), {
        checklist: {},
        clienteId: "client-b",
        data: "2026-08-03",
        empresaId: "empresa-b",
        piscinaId: "pool-b",
      }));
    });

    await runCase("visita nao troca empresaId", async () => {
      await assertFails(updateDoc(doc(dbFor("ownerA"), "visitas", "visit-a"), { empresaId: "empresa-b" }));
    });

    await runCase("dono e socio executam operacoes administrativas permitidas", async () => {
      await assertSucceeds(updateDoc(doc(dbFor("ownerA"), "clientes", "client-a"), { nome: "Cliente A atualizado" }));
      await assertSucceeds(updateDoc(doc(dbFor("partnerA"), "financeiro", "finance-a"), { status: "pago" }));
      await assertFails(updateDoc(doc(dbFor("partnerA"), "configuracoesEmpresa", "empresa-a"), { nomeEmpresa: "Empresa A atualizada" }));
    });

    await runCase("colecao desconhecida e negada", async () => {
      const db = dbFor("ownerA");
      await assertFails(getDoc(doc(db, "segredos", "doc")));
      await assertFails(setDoc(doc(db, "segredos", "doc"), { empresaId: "empresa-a" }));
    });

    await runCase("primeiro acesso pelo cliente permanece bloqueado", async () => {
      const db = dbFor("newOwner");
      await assertFails(setDoc(doc(db, "empresas", "new-company"), { empresaId: "new-company", nome: "Nova" }));
      await assertFails(setDoc(doc(db, "usuarios", "newOwner"), {
        ativo: true,
        empresaId: "new-company",
        perfil: "dono",
        status: "ativo",
      }));
    });
  } finally {
    await testEnv.cleanup();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

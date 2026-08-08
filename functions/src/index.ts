import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { onDocumentWritten } from "firebase-functions/v2/firestore";

initializeApp();

const db = getFirestore();
const region = "southamerica-east1";
type MemberRole = "funcionario" | "socio" | "cliente";

export const createCompanyOwner = onCall({ enforceAppCheck: true, region }, async (request) => {
  if (request.auth) {
    throw new HttpsError("failed-precondition", "Use the team-management flow after signing in.");
  }
  const input = validateOwnerInput(request.data);
  const auth = getAuth();
  const user = await auth.createUser({
    displayName: input.ownerName,
    email: input.email,
    emailVerified: false,
    password: input.password,
  }).catch((error: { code?: string }) => {
    if (error.code === "auth/email-already-exists") {
      throw new HttpsError("already-exists", "Este e-mail ja esta cadastrado.");
    }
    throw new HttpsError("internal", "Nao foi possivel criar a conta inicial.");
  });

  const empresaRef = db.collection("empresas").doc();
  const now = FieldValue.serverTimestamp();
  try {
    await auth.setCustomUserClaims(user.uid, { empresaId: empresaRef.id, perfil: "dono" });
    const batch = db.batch();
    batch.set(empresaRef, { empresaId: empresaRef.id, nome: input.companyName, status: "ativa", criadoEm: now, atualizadoEm: now });
    batch.set(db.collection("configuracoesEmpresa").doc(empresaRef.id), {
      empresaId: empresaRef.id, nomeEmpresa: input.companyName, corPrincipal: "#1565FF", tema: "next-pool", criadoEm: now, atualizadoEm: now,
    });
    batch.set(db.collection("usuarios").doc(user.uid), {
      ativo: true, cargo: "Dono", email: input.email, empresaId: empresaRef.id, nome: input.ownerName, perfil: "dono", status: "ativo", telefone: input.phone, criadoEm: now, atualizadoEm: now,
    });
    await batch.commit();
    return { empresaId: empresaRef.id, uid: user.uid };
  } catch (error) {
    await auth.deleteUser(user.uid).catch(() => undefined);
    throw error instanceof HttpsError ? error : new HttpsError("internal", "Nao foi possivel provisionar a empresa.");
  }
});

export const createTeamMember = onCall({ enforceAppCheck: true, region }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Faca login para gerenciar a equipe.");
  const caller = await db.collection("usuarios").doc(request.auth.uid).get();
  const callerData = caller.data();
  if (!caller.exists || !callerData || !callerData.ativo || !["dono", "socio"].includes(callerData.perfil)) {
    throw new HttpsError("permission-denied", "Apenas gestores ativos podem criar usuarios.");
  }
  const input = validateMemberInput(request.data);
  const user = await getAuth().createUser({ displayName: input.nome, email: input.email, password: input.senhaTemporaria }).catch((error: { code?: string }) => {
    if (error.code === "auth/email-already-exists") throw new HttpsError("already-exists", "Este e-mail ja esta cadastrado.");
    throw new HttpsError("internal", "Nao foi possivel criar a conta.");
  });
  const now = FieldValue.serverTimestamp();
  const empresaId = String(callerData.empresaId);
  const funcionarioId = input.perfil === "cliente" ? undefined : db.collection("funcionarios").doc().id;
  const clienteId = input.perfil === "cliente" ? db.collection("clientes").doc().id : undefined;
  try {
    await getAuth().setCustomUserClaims(user.uid, { empresaId, perfil: input.perfil });
    const batch = db.batch();
    batch.set(db.collection("usuarios").doc(user.uid), {
      ativo: true, cargo: input.cargo ?? null, clienteId: clienteId ?? null, email: input.email, empresaId, funcionarioId: funcionarioId ?? null, nome: input.nome, perfil: input.perfil, status: "ativo", telefone: input.telefone ?? null, criadoEm: now, atualizadoEm: now,
    });
    if (funcionarioId) batch.set(db.collection("funcionarios").doc(funcionarioId), {
      cargo: input.cargo ?? "", email: input.email, empresaId, funcao: input.perfil, nome: input.nome, status: "ativo", telefone: input.telefone ?? "", usuarioId: user.uid, criadoEm: now, atualizadoEm: now,
    });
    if (clienteId) {
      batch.set(db.collection("clientes").doc(clienteId), {
        bairro: "", cidade: "", email: input.email, empresaId, endereco: "", nome: input.nome, observacoes: "", status: "ativo", telefone: input.telefone ?? "", usuarioId: user.uid, criadoEm: now, atualizadoEm: now,
      });
      batch.set(db.collection("piscinas").doc(), {
        clienteId, diaVencimento: 1, empresaId, litros: 0, nome: "Piscina principal", observacoes: "", planoAtendimento: "mensal", dataAvulsa: "", diaMensal: 1, diasAtendimento: [], status: "ativa", tipo: "", valorMensal: 0, criadoEm: now, atualizadoEm: now,
      });
    }
    await batch.commit();
    return { funcionarioId, uid: user.uid };
  } catch (error) {
    await getAuth().deleteUser(user.uid).catch(() => undefined);
    throw error instanceof HttpsError ? error : new HttpsError("internal", "Nao foi possivel provisionar o usuario.");
  }
});

/** Keeps the employee-safe projection compatible with all existing commercial pools. */
export const syncOperationalPool = onDocumentWritten({ document: "piscinas/{poolId}", region }, async (event) => {
  const before = event.data?.before;
  const after = event.data?.after;
  const operationalRef = db.collection("piscinasOperacionais").doc(event.params.poolId);
  if (!after?.exists) return operationalRef.delete();
  const pool = after.data();
  if (!pool) return operationalRef.delete();
  const client = await db.collection("clientes").doc(String(pool.clienteId)).get();
  if (!client.exists) return operationalRef.delete();
  const cliente = client.data()!;
  return operationalRef.set({
    empresaId: pool.empresaId, piscinaId: event.params.poolId, clienteId: pool.clienteId, funcionarioId: pool.funcionarioId ?? null,
    clienteNome: cliente.nome ?? "Cliente", clienteTelefone: cliente.telefone ?? "", endereco: cliente.endereco ?? "", bairro: cliente.bairro ?? "", cidade: cliente.cidade ?? "",
    nome: pool.nome, tipo: pool.tipo ?? "", litros: pool.litros ?? null, observacoes: pool.observacoes ?? "", fotoReferenciaPath: pool.fotoReferenciaPath ?? "", fotoReferenciaUrl: pool.fotoReferenciaUrl ?? "",
    planoAtendimento: pool.planoAtendimento ?? null, frequenciaSemanal: pool.frequenciaSemanal ?? null, diasAtendimento: pool.diasAtendimento ?? [], diaMensal: pool.diaMensal ?? null, dataAvulsa: pool.dataAvulsa ?? null,
    status: pool.status, atualizadoEm: FieldValue.serverTimestamp(),
  });
});

function validateOwnerInput(value: unknown) {
  const input = value as Record<string, unknown>;
  return { companyName: requiredText(input.companyName, "Nome da empresa"), ownerName: requiredText(input.ownerName, "Nome do dono"), email: email(input.email), phone: requiredText(input.phone, "Telefone"), password: password(input.password) };
}
function validateMemberInput(value: unknown) {
  const input = value as Record<string, unknown>;
  const perfil = input.perfil;
  if (perfil !== "funcionario" && perfil !== "socio" && perfil !== "cliente") throw new HttpsError("invalid-argument", "Perfil invalido.");
  return { cargo: optionalText(input.cargo), email: email(input.email), nome: requiredText(input.nome, "Nome"), perfil: perfil as MemberRole, senhaTemporaria: password(input.senhaTemporaria), telefone: optionalText(input.telefone) };
}
function requiredText(value: unknown, label: string) { const text = typeof value === "string" ? value.trim() : ""; if (!text) throw new HttpsError("invalid-argument", `${label} e obrigatorio.`); return text; }
function optionalText(value: unknown) { const text = typeof value === "string" ? value.trim() : ""; return text || undefined; }
function email(value: unknown) { const text = requiredText(value, "E-mail").toLowerCase(); if (!/^\S+@\S+\.\S+$/.test(text)) throw new HttpsError("invalid-argument", "E-mail invalido."); return text; }
function password(value: unknown) { const text = requiredText(value, "Senha"); if (text.length < 8) throw new HttpsError("invalid-argument", "A senha deve ter pelo menos 8 caracteres."); return text; }

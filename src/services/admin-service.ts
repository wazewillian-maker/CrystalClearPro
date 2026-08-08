import { sendPasswordResetEmail } from "firebase/auth";
import { collection, doc, serverTimestamp, updateDoc } from "firebase/firestore";

import { getFirebaseAuth } from "../firebase/auth";
import { getFirebaseFirestore } from "../firebase/firestore";
import { clientesRepository } from "../repositories/clientes-repository";
import { funcionariosRepository } from "../repositories/funcionarios-repository";
import { piscinasRepository } from "../repositories/piscinas-repository";
import { usuariosRepository } from "../repositories/usuarios-repository";
import type { Funcionario } from "../types/funcionario";
import type { Usuario, UsuarioPerfil } from "../types/usuario";
import { onboardingService } from "./onboarding-service";

export type AdminCreateUserInput = {
  cargo?: string;
  email: string;
  empresaId: string;
  nome: string;
  perfil: Extract<UsuarioPerfil, "funcionario" | "socio" | "cliente">;
  senhaTemporaria: string;
  telefone?: string;
};

export type AdminUpdateUserInput = {
  ativo: boolean;
  cargo?: string;
  nome: string;
  telefone?: string;
};

export const adminService = {
  listarUsuarios(empresaId: string) {
    return usuariosRepository.listByEmpresa(empresaId);
  },

  listarFuncionarios(empresaId: string) {
    return funcionariosRepository.listByEmpresa(empresaId);
  },

  async sincronizarFuncionarios(empresaId: string): Promise<number> {
    const [usuarios, funcionarios] = await Promise.all([
      usuariosRepository.listByEmpresa(empresaId),
      funcionariosRepository.listByEmpresa(empresaId),
    ]);
    let syncedCount = 0;

    for (const usuario of usuarios) {
      if (usuario.perfil !== "funcionario" && usuario.perfil !== "socio") {
        continue;
      }

      const funcionarioByUsuario = funcionarios.find((funcionario) => funcionario.usuarioId === usuario.id);
      const funcionarioById = usuario.funcionarioId
        ? funcionarios.find((funcionario) => funcionario.id === usuario.funcionarioId)
        : undefined;
      const existingFuncionario = funcionarioByUsuario ?? funcionarioById;

      if (existingFuncionario) {
        await Promise.all([
          funcionariosRepository.update(existingFuncionario.id, {
            cargo: usuario.cargo ?? "",
            email: usuario.email,
            empresaId: usuario.empresaId,
            funcao: usuario.perfil,
            nome: usuario.nome,
            status: isUsuarioAtivo(usuario) ? "ativo" : "inativo",
            telefone: usuario.telefone ?? "",
            usuarioId: usuario.id,
          }),
          usuario.funcionarioId === existingFuncionario.id
            ? Promise.resolve()
            : usuariosRepository.update(usuario.id, { funcionarioId: existingFuncionario.id }),
        ]);
        syncedCount += usuario.funcionarioId === existingFuncionario.id ? 0 : 1;
        continue;
      }

      const funcionarioId = usuario.funcionarioId || doc(collection(getFirebaseFirestore(), "funcionarios")).id;

      await funcionariosRepository.createWithId(funcionarioId, {
        cargo: usuario.cargo ?? "",
        email: usuario.email,
        empresaId: usuario.empresaId,
        funcao: usuario.perfil,
        nome: usuario.nome,
        status: isUsuarioAtivo(usuario) ? "ativo" : "inativo",
        telefone: usuario.telefone ?? "",
        usuarioId: usuario.id,
      });
      await usuariosRepository.update(usuario.id, { funcionarioId });
      syncedCount += 1;
    }

    return syncedCount;
  },

  async criarUsuario(input: AdminCreateUserInput): Promise<string> {
    const result = await onboardingService.createTeamMember({
      cargo: input.cargo,
      email: input.email,
      nome: input.nome,
      perfil: input.perfil,
      senhaTemporaria: input.senhaTemporaria,
      telefone: input.telefone,
    });
    return result.uid;
  },

  async atualizarUsuario(uid: string, input: AdminUpdateUserInput): Promise<void> {
    const funcionario = await getFuncionarioByUsuario(uid);

    await updateDoc(doc(getFirebaseFirestore(), "usuarios", uid), {
      ativo: input.ativo,
      cargo: input.cargo?.trim() || null,
      nome: input.nome.trim(),
      status: input.ativo ? "ativo" : "inativo",
      telefone: input.telefone?.trim() || null,
      atualizadoEm: serverTimestamp(),
    });

    if (funcionario) {
      await funcionariosRepository.update(funcionario.id, {
        cargo: input.cargo?.trim() || "",
        nome: input.nome.trim(),
        status: input.ativo ? "ativo" : "inativo",
        telefone: input.telefone?.trim() || "",
      });
    }
  },

  async desativarUsuario(uid: string): Promise<void> {
    const funcionario = await getFuncionarioByUsuario(uid);

    await updateDoc(doc(getFirebaseFirestore(), "usuarios", uid), {
      ativo: false,
      status: "inativo",
      atualizadoEm: serverTimestamp(),
    });

    if (funcionario) {
      await funcionariosRepository.update(funcionario.id, {
        status: "inativo",
      });
    }
  },

  async resetarSenha(email: string): Promise<void> {
    await sendPasswordResetEmail(getFirebaseAuth(), email.trim());
  },

  usuarioEstaAtivo(usuario: Usuario) {
    return isUsuarioAtivo(usuario);
  },
};

function isUsuarioAtivo(usuario: Usuario) {
  return usuario.ativo ?? usuario.status === "ativo";
}

async function getFuncionarioByUsuario(usuarioId: string): Promise<Funcionario | null> {
  const funcionarios = await funcionariosRepository.listByUsuario(usuarioId);
  return funcionarios[0] ?? null;
}

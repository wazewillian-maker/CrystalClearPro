import { httpsCallable } from "firebase/functions";

import { getFirebaseFunctions } from "../firebase/functions";
import type { UsuarioPerfil } from "../types/usuario";

type CreateCompanyOwnerInput = {
  companyName: string;
  ownerName: string;
  email: string;
  phone: string;
  password: string;
};

type CreateTeamMemberInput = {
  cargo?: string;
  email: string;
  nome: string;
  perfil: Extract<UsuarioPerfil, "funcionario" | "socio" | "cliente">;
  senhaTemporaria: string;
  telefone?: string;
};

export const onboardingService = {
  async createCompanyOwner(input: CreateCompanyOwnerInput) {
    const callable = httpsCallable<CreateCompanyOwnerInput, { empresaId: string; uid: string }>(
      getFirebaseFunctions(),
      "createCompanyOwner",
    );
    return (await callable(input)).data;
  },

  async createTeamMember(input: CreateTeamMemberInput) {
    const callable = httpsCallable<CreateTeamMemberInput, { funcionarioId?: string; uid: string }>(
      getFirebaseFunctions(),
      "createTeamMember",
    );
    return (await callable(input)).data;
  },
};

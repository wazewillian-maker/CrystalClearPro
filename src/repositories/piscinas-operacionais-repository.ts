import { collection, getDocs, query, where } from "firebase/firestore";

import { getFirebaseFirestore } from "../firebase/firestore";
import type { PiscinaOperacional } from "../types/piscina-operacional";
import { mapFirestoreDocs } from "./firestore-mapper";

const collectionName = "piscinasOperacionais";

export const piscinasOperacionaisRepository = {
  async listByFuncionario(empresaId: string, funcionarioId: string): Promise<PiscinaOperacional[]> {
    const snapshot = await getDocs(query(
      collection(getFirebaseFirestore(), collectionName),
      where("empresaId", "==", empresaId),
      where("funcionarioId", "==", funcionarioId),
    ));
    return mapFirestoreDocs<PiscinaOperacional>(snapshot);
  },

  async listByCliente(empresaId: string, clienteId: string): Promise<PiscinaOperacional[]> {
    const snapshot = await getDocs(query(
      collection(getFirebaseFirestore(), collectionName),
      where("empresaId", "==", empresaId),
      where("clienteId", "==", clienteId),
    ));
    return mapFirestoreDocs<PiscinaOperacional>(snapshot);
  },
};

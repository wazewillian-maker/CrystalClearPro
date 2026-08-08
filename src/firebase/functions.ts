import { getFunctions } from "firebase/functions";

import { getFirebaseApp } from "./config";

export function getFirebaseFunctions() {
  return getFunctions(getFirebaseApp(), process.env.EXPO_PUBLIC_FIREBASE_FUNCTIONS_REGION || "southamerica-east1");
}

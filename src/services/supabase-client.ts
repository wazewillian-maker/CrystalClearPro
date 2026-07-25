import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getFirebaseAuth } from "../firebase/auth";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";
let supabaseClient: SupabaseClient<any> | null = null;

export function isSupabasePhotoSyncConfigured() {
  if (!supabaseUrl || !supabaseAnonKey) return false;

  try {
    const url = new URL(supabaseUrl);
    return url.protocol === "https:" && url.hostname.endsWith(".supabase.co");
  } catch {
    return false;
  }
}

export function getSupabasePhotoClient() {
  if (!isSupabasePhotoSyncConfigured()) return null;
  if (supabaseClient) return supabaseClient;

  try {
    supabaseClient = createClient<any>(supabaseUrl, supabaseAnonKey, {
      accessToken: async () => {
        try {
          return (await getFirebaseAuth().currentUser?.getIdToken(false)) ?? null;
        } catch (error) {
          console.warn("Não foi possível obter o token para sincronizar fotos.", error);
          return null;
        }
      },
      auth: {
        persistSession: false,
      },
    });
    return supabaseClient;
  } catch (error) {
    console.warn("A sincronização de fotos não pôde ser inicializada.", error);
    return null;
  }
}

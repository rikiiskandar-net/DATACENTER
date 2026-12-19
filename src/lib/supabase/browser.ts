import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicEnv } from "./env";
let browserClient: ReturnType<typeof createBrowserClient> | undefined;
export function createBrowserSupabaseClient() {
 if(!browserClient){const {url,publishableKey}=getSupabasePublicEnv();browserClient=createBrowserClient(url,publishableKey);}
 return browserClient;
}
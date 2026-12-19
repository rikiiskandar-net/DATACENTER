"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { error: "invalidInput" | "invalidCredentials" | "authUnavailable" | null };

export async function login(_previousState: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !/^\S+@\S+\.\S+$/.test(email) || !password) return { error: "invalidInput" };

  let requiresMfa = false;
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: "invalidCredentials" };
    const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (assuranceError) { await supabase.auth.signOut(); return { error: "authUnavailable" }; }
    requiresMfa = assurance.nextLevel === "aal2" && assurance.currentLevel !== "aal2";
  } catch {
    return { error: "authUnavailable" };
  }

  if (requiresMfa) redirect("/login/mfa");
  redirect("/overview");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

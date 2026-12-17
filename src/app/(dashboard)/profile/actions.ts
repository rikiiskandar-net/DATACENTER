"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/authorization";
import { createClient } from "@/lib/supabase/server";

export async function updateProfile(formData: FormData) {
  const { userId } = await requirePermission("dashboard.read");
  const displayName = String(formData.get("displayName") ?? "").trim();
  const phoneNumber = String(formData.get("phoneNumber") ?? "").trim();

  if (!displayName || displayName.length > 80 || /[\\u0000-\\u001f\\u007f]/.test(displayName)) {
    redirect("/profile?error=invalid-name");
  }

  if (phoneNumber && (
    phoneNumber.length < 7 ||
    phoneNumber.length > 32 ||
    !/^[+0-9(). -]+$/.test(phoneNumber)
  )) {
    redirect("/profile?error=invalid-phone");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_profiles")
    .update({
      display_name: displayName,
      phone_number: phoneNumber || null,
    })
    .eq("id", userId)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    redirect("/profile?error=save-failed");
  }

  revalidatePath("/profile");
  revalidatePath("/overview");
  redirect("/profile?notice=saved");
}

import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

function redirectNoStore(path: string, origin: string) {
  const response = NextResponse.redirect(new URL(path, origin));
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");

  if (!code) return redirectNoStore("/login?error=invite-invalid", url.origin);

  const supabase = await createClient();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) return redirectNoStore("/login?error=invite-invalid", url.origin);

  const { data: userData, error: userError } = await supabase.auth.getUser();
  const user = userData.user;

  if (userError || !user?.email || !user.email_confirmed_at) {
    await supabase.auth.signOut();
    return redirectNoStore("/login?error=invite-invalid", url.origin);
  }

  if (url.searchParams.get("flow") === "email-change") {
    return redirectNoStore("/profile/security?notice=email-updated", url.origin);
  }

  // Metadata is only an invitation lookup reference. The database function independently
  // validates the confirmed Auth email, pending state, expiry, fixed Admin role, and token hash.
  const invitationId = user.user_metadata?.datacenter_invitation_id;
  const rawToken = url.searchParams.get("invite_token") ?? "";

  if (typeof invitationId !== "string" || !invitationId || !/^[a-f0-9]{64}$/i.test(rawToken)) {
    await supabase.auth.signOut();
    return redirectNoStore("/login?error=invite-invalid", url.origin);
  }

  const tokenHash = createHash("sha256").update(rawToken).digest("hex");
  const admin = createAdminClient();
  const { data: accepted, error: acceptanceError } = await admin.rpc("accept_admin_invitation", {
    p_invitation_id: invitationId,
    p_user_id: user.id,
    p_email: user.email.toLowerCase(),
    p_token_hash: tokenHash,
  });

  if (acceptanceError || accepted !== true) {
    await supabase.auth.signOut();
    return redirectNoStore("/login?error=invite-invalid", url.origin);
  }

  return redirectNoStore("/overview", url.origin);
}

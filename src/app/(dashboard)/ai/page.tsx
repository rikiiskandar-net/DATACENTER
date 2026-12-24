import { requirePermission } from "@/lib/auth/authorization";
import { AIWorkspace } from "@/components/ai/ai-workspace";
import "./ai-workspace.css";

export default async function AIWorkspacePage() {
  await requirePermission("ai.use");

  return (
    <AIWorkspace
      providerConfigured={Boolean(process.env.GROQ_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.BAZAARLINK_API_KEY)}
    />
  );
}

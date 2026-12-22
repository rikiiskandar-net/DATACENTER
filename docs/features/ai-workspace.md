# DATACENTER AI Workspace

## Scope

The first release adds a private, Super Admin-only AI chat workspace. Google Gemini is the first model provider. The provider factory is server-only so additional providers can be introduced without exposing credentials to the browser.

This release is intentionally chat-only:
- Users can create, list, open, and delete their own conversations.
- Assistant responses stream to the workspace.
- Conversation messages are persisted in Supabase.
- The assistant has no tools and cannot read, create, update, or delete data in other DATACENTER modules.

## Routes and files

- UI: `src/app/(dashboard)/ai/page.tsx`
- Chat API: `POST /api/ai/chat`
- Conversation API: `GET|POST /api/ai/conversations`
- Conversation detail: `GET|DELETE /api/ai/conversations/:conversationId`
- Provider factory: `src/lib/ai/provider.ts`
- Migration: `supabase/migrations/20261222_ai_workspace_foundation.sql`

## Provider configuration

Set `GOOGLE_GENERATIVE_AI_API_KEY` as a server-only encrypted/sensitive environment variable in Vercel for the environments that should use Gemini. Never use a `NEXT_PUBLIC_` prefix. Obtain or manage the key in Google AI Studio: https://aistudio.google.com/api-keys

Current provider/model:
- Provider: Google Gemini
- Model: `gemini-3.8-flash`
- SDK: `ai` + `@ai-sdk/react` + `@ai-sdk/google`
- Direct provider API call; Vercel AI Gateway is not required.

The API key is not committed to this repository. Chat remains disabled until the environment variable is configured and the deployment has been redeployed.

## Database

The migration creates:
- `ai_conversations`: owner, title, provider/model, timestamps.
- `ai_messages`: owner, conversation, role, text, timestamp.

Both tables have RLS enabled. Conversation and message reads are restricted to the owner. Authenticated clients may insert only user-role messages. Assistant messages are written by the server-only Supabase admin client after the request has passed permission, user identity, and conversation ownership checks.

Apply the migration to the DATACENTER Supabase project before using the workspace.

## Authorization and limits

- Permission code: `ai.use`
- The migration grants it to the `super_admin` role only.
- Dashboard navigation is hidden unless the current user has the permission.
- Every UI/API entry point checks permission on the server.
- Per-request limits: 10,000 prompt characters, 30 stored context messages, 1,200 output tokens, 8 user messages/minute, and 120 user messages/24 hours.
- The request limits are enforced using counts of persisted user messages; this is an initial application-level guard, not a transactional billing ledger.

## Security notes

- API key is read only on the server.
- The browser-supplied conversation history is not used as model context. The API verifies the owner and reconstructs context from Supabase.
- The assistant is explicitly instructed not to claim it has read or modified internal DATACENTER data.
- Do not add unrestricted SQL or database access to the model.
- Future tools must be server-side, use existing RBAC checks, validate arguments, record audit events, and require explicit confirmation for mutations or sensitive reads.

## Next stages

1. Add read-only tools for selected modules, gated by each module's permission.
2. Add safe write tools with preview/confirmation and audit logging.
3. Add provider/model settings, token/cost ledger, budgets, and optional knowledge search.

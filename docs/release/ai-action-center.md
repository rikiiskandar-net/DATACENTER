# AI Action Center Release

AI Workspace now includes an Action Center tab. The first release can prepare and create new projects or documents.

- Groq generates a structured proposal.
- The proposal is stored server-side and expires after ten minutes.
- The user reviews and explicitly confirms the proposed creation.
- The server re-checks `ai.use` and the relevant module manage permission.
- An atomic proposal claim prevents duplicate execution.
- Successful creation is written to append-only audit logs.

No updates, deletes, role changes, Password Vault access, or deployment operations are exposed.

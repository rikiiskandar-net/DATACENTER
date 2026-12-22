# AI Action Center

The first release supports creating projects and documents from a natural-language request.

1. The proposal endpoint requires `ai.use` and checks module permissions.
2. Groq generates a constrained JSON proposal, stored server-side for ten minutes.
3. The UI displays the proposal for review.
4. Execution requires an explicit confirmation and re-checks `ai.use` plus `projects.manage` or `documents.manage`.
5. An atomic status claim prevents duplicate execution from double-clicks or replayed requests.
6. Successful writes are recorded in append-only audit logs.

Only create operations are supported. Updates, deletes, role changes, Password Vault access, and deployments are not exposed to the agent.

# DATACENTER Personal AI Desktop Agent Roadmap

## Product direction

DATACENTER Desktop Agent is intended to become a user-controlled personal AI agent for the paired Ubuntu computer. It will combine:

1. **Coding Agent** — inspect, explain, edit, test, and review code inside explicitly registered workspaces.
2. **Browser Automation** — open pages, inspect browser content, click, type, navigate, upload, and verify web workflows.
3. **Computer Use** — observe the desktop and interact with accessible native application controls, pointer, and keyboard.
4. **Workflow Automation** — plan and execute bounded multi-step tasks, verify outcomes, and report an audit trail.

Ubuntu is the first supported platform. Windows support follows only after the Ubuntu implementation is stable.

## Current baseline

The agent currently provides:

- One-time pairing and revocable device credentials.
- Periodic outbound heartbeat.
- A local workspace allowlist.
- Read-only workspace tree, safe text-file read, and bounded code search.

The workspace explorer is still local CLI functionality. Cloud AI cannot yet request workspace reads, edit files, run commands, control a browser, or control the desktop.

## Target architecture

```text
DATACENTER AI Workspace (Groq / Gemini)
                 |
                 v
         Task Orchestrator
                 |
                 v
       Typed Tool / Action API
                 |
                 v
       Local Permission Engine
                 |
        +--------+---------+
        |                  |
        v                  v
  Browser Worker     Desktop Worker
   (Playwright)       (AT-SPI + Portal)
        |                  |
        +--------+---------+
                 |
                 v
        Local Ubuntu Session
                 |
                 v
       Verification + Audit Log
```

The cloud model proposes typed actions. The local agent validates every action against device state, workspace/site/application scope, user approval, budgets, and the emergency-stop state before dispatching it to a local worker. The cloud model must never receive a generic remote-shell or unrestricted desktop-control primitive.

## Platform and automation technology decisions

### Browser automation

Use **Playwright** as the primary browser automation engine. Prefer semantic locators (role, accessible name, label, and explicit test contracts) over coordinate clicks. Playwright's locator actions provide auto-waiting and actionability checks, which improves reliability for dynamic pages.

Run automation in a dedicated, visible browser context/profile owned by DATACENTER. Do not attach to or read the user's everyday browser profile by default. Reuse of an existing profile, cookies, saved credentials, downloads, or clipboard must be a separate opt-in capability with explicit scope and approval.

Initial browser capabilities should be narrow and typed:

- Open an allowlisted URL.
- Read page title and bounded accessible content.
- Click a uniquely identified link or button.
- Fill a named form field.
- Select an option or toggle a checkbox.
- Capture a bounded screenshot for verification.
- Close the automation-owned tab/context.

Uploads, downloads, authentication changes, sending messages, publishing, payments, and account changes require explicit approval.

Reference: https://playwright.dev/docs/best-practices

### Native desktop understanding

Use **AT-SPI over the session D-Bus** as the first semantic interface for native Linux applications. It can expose accessible names, roles, states, events, and supported actions. The agent should prefer invoking an element's accessible action over guessing screen coordinates.

AT-SPI coverage varies by toolkit and application. If an application does not expose useful accessibility information, report the limitation and use a separately approved visual/input fallback. Do not pretend all desktop applications are equally automatable.

Reference: https://ubuntu.com/os/docs/latest/explanation/graphical-interface/accessibility-stack/

### Screen capture and mouse / keyboard input

For GNOME Wayland sessions, evaluate the **XDG Desktop Portal RemoteDesktop + ScreenCast** APIs. A portal session is created, device types (keyboard/pointer/touchscreen) are selected, and starting the session presents a user-facing permission dialog. The portal can pair screen capture with the same remote-desktop session. Prefer the EIS/libei input path where supported; use documented D-Bus notification methods only as a compatibility fallback.

This provides an OS-mediated, user-consented route for desktop input rather than starting with a privileged system-wide input daemon. The implementation must detect the current session type and portal capabilities at runtime. X11 support must use a separately tested backend; Wayland assumptions must not silently be applied to X11, or vice versa.

No public RDP/VNC listener is required for this local-agent design. The agent continues to initiate authenticated outbound connections to DATACENTER.

References:
- https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.RemoteDesktop.html
- https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.ScreenCast.html

## Execution lifecycle

Every cloud-originated task must follow this lifecycle:

1. **Plan** — AI creates a short plan using typed operations and declares expected effects.
2. **Preflight** — local agent checks device pairing, user session, requested capabilities, app/site/workspace allowlists, and resource budgets.
3. **Preview** — DATACENTER shows the actions, target applications/sites, and possible side effects.
4. **Approval** — user approves the task or a clearly bounded subset. Approval is bound to the task/action digest, device, scope, and expiry; it cannot be reused for a different action.
5. **Execute** — local worker performs only approved typed operations. No arbitrary code or shell command is accepted by the browser/desktop worker.
6. **Verify** — take a fresh semantic snapshot or screenshot and check the expected postcondition. Stop and report when verification fails or the UI diverges from the plan.
7. **Audit** — record requester, device, task ID, action type, target, approval reference, timestamps, result, and bounded error details. Do not record passwords, tokens, private form values, or full page contents by default.

## Permission and safety model

### Default posture

- Observation is read-only and scoped.
- Browser automation runs only in the DATACENTER-owned browser context and on approved sites.
- Desktop control is disabled until a user starts and approves a local desktop-control session.
- Every session has a maximum duration, action count, per-action timeout, and bounded output/screenshot size.
- Every action rechecks the emergency-stop state immediately before execution.
- The user can stop the current task locally; stop must cancel queued and in-flight work and leave the worker in a neutral state.
- Device revocation or loss of the local authenticated session immediately disables remote commands.

### Actions that always require explicit, per-action approval

- Sending or forwarding messages or email.
- Publishing content or submitting public posts.
- Payments, purchases, financial transactions, or other commitments.
- Deleting files, records, accounts, or backups.
- Changing passwords, MFA, account recovery, permissions, or security settings.
- Uploading or sharing private files.
- Installing software, changing system configuration, or invoking privileged operations.
- Any action that cannot be reliably reversed or whose target/impact is ambiguous.

### Prohibited by default

- Arbitrary remote shell or arbitrary code execution.
- Root/sudo execution or privilege escalation.
- Reading password stores, SSH keys, browser credential databases, or secret files.
- Reusing personal browser sessions without a separate explicit opt-in.
- Bypassing CAPTCHA, MFA, consent dialogs, or access controls.
- Continuing after an unexpected dialog, origin change, permission prompt, or UI state that differs from the approved plan.

## Incremental delivery plan

### Stage 1 — Remote read-only workspace bridge

Expose the existing local `tree`, `read`, and `search` capabilities through an authenticated, device-bound command channel. Use typed request schemas, strict size limits, anti-replay identifiers, per-device authorization, workspace allowlist enforcement, and audit records. Do not add write or shell access.

### Stage 2 — Browser automation foundation

Add a dedicated Playwright worker and a typed browser action API. Initially support a small set of low-risk navigation and read-only interactions. Add browser-context lifecycle management, site allowlists, action budgets, screenshots, and postcondition verification. Add approval-gated actions only after the approval contract is implemented.

### Stage 3 — Desktop observation and accessibility

Detect the active desktop session, test AT-SPI availability, enumerate accessible windows and controls, and provide read-only UI snapshots. Add local diagnostics so the user can see which applications expose usable accessibility metadata.

### Stage 4 — Consent-based desktop input

Implement GNOME RemoteDesktop/ScreenCast portal sessions for screenshot capture and keyboard/pointer control. Require the user-facing portal grant and an explicit DATACENTER task approval. Add tested X11 support as a separate backend where needed.

### Stage 5 — Visual computer-use loop

Add screenshot analysis, bounded action proposals, a single-action execution/verification loop, and stop-on-divergence behavior. Prefer semantic controls; use visual coordinates only as a declared fallback with fresh screenshots and strict bounds.

### Stage 6 — Workflow orchestration

Allow AI to compose the above typed operations into multi-step tasks with checkpoints, resumable state, approval renewal when scope changes, and a final audit report. Add file editing, terminal execution, and Git mutations only as separate capabilities with independent policy, diff/command previews, approvals, timeouts, and rollback strategy.

## Quality gates

Every stage must include:

- Unit tests for authorization, approval expiry/replay, stop behavior, limits, and error handling.
- Mock-driver tests to verify the orchestrator cannot call an unapproved capability.
- Ubuntu integration tests for supported session types and browser versions.
- Tests that prove device revocation and emergency stop terminate command execution.
- Output redaction and audit-log privacy tests.
- `go test ./...`, `go vet ./...`, Linux build, and repository frontend quality checks before merge.

A stage must not be marked complete because a UI control merely appeared to work once. It is complete only after automated tests and a reproducible local verification procedure pass.

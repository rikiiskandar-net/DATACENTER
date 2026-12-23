# DATACENTER Desktop Agent

The Desktop Agent pairs an Ubuntu computer with DATACENTER and sends periodic heartbeats over HTTPS. It can optionally receive a narrow set of remote, read-only workspace commands.

## Current capabilities

- One-time device pairing with a short-lived code.
- A per-device 256-bit credential; only its SHA-256 hash is stored by DATACENTER.
- Heartbeat reporting for device name, operating system, architecture, agent version, and last-seen time.
- Local credential file protected with directory mode 0700 and file mode 0600.
- Device revocation from the DATACENTER Devices page.
- Local workspace allowlist and safe read-only tree/read/search operations.
- Optional polling for typed workspace commands: list, tree, read, and search.

The agent does not execute shell commands, modify files, control a browser, or control mouse/keyboard input in this phase.

## Requirements

- Go 1.27 or later.
- Ubuntu is the first supported target. The agent uses the Go standard library only.

## Build

From the repository root:

    cd apps/desktop-agent
    go test ./...
    go vet ./...
    go build -o ./bin/datacenter-agent ./cmd/datacenter-agent

## Pair

1. Open DATACENTER and navigate to System Operations → Devices.
2. Generate a one-time pairing code.
3. In this directory, run:

       go run ./cmd/datacenter-agent pair

4. Paste the code when prompted. The code expires after 10 minutes and can be used once.
5. Start the agent in heartbeat-only mode:

       go run ./cmd/datacenter-agent run

The agent uses https://datacenter.rikiiskandar.my.id by default. Set DATACENTER_URL to override the API base URL for development. HTTP is permitted only for localhost development.

## Enable remote read-only workspace commands

Remote command polling is deliberately **off by default**. Enable it only after the DATACENTER command bridge is deployed and you are ready for the paired agent to receive workspace inspection requests:

    go run ./cmd/datacenter-agent run --enable-workspace-commands

When enabled, the agent polls every two seconds for a short-lived, device-bound command. The only accepted operations are:

- workspace.list
- workspace.tree
- workspace.read
- workspace.search

Every operation is checked again against the local workspace allowlist and the existing path/file safety rules. Unsupported action types, unknown payload fields, path traversal, hidden/sensitive paths, and oversized results are rejected. The agent has no generic shell or arbitrary code execution operation.

## Local credential

The device token is stored at the operating system's user config directory under datacenter-agent/config.json. The agent creates the directory with mode 0700 and the file with mode 0600. Do not share this file. Revoke a lost or compromised device from the Devices page.

## Local workspace allowlist

Register only project directories DATACENTER may inspect:

    go run ./cmd/datacenter-agent workspace add /home/rikiiskandar/DATACENTER
    go run ./cmd/datacenter-agent workspace list

Remove access when it is no longer needed:

    go run ./cmd/datacenter-agent workspace remove /home/rikiiskandar/DATACENTER

The registry is stored in the user's private config directory at datacenter-agent/workspaces.json (directory mode 0700, file mode 0600). Paths must already exist and resolve to directories. Symlinks are resolved before registration, duplicate registrations are idempotent, and the registry is limited to 20 directories.

## Stop and disconnect

Press Ctrl+C to stop the agent process. This stops heartbeat and command polling. To permanently revoke access, use Revoke access on the DATACENTER Devices page. A revoked device cannot send heartbeats or claim new commands.

## Security boundaries

- The agent initiates HTTPS requests; no inbound PC port or public IP is required.
- The raw device token is shown only in the pairing response and stored locally. DATACENTER stores only its SHA-256 hash.
- Pairing codes are stored as hashes, expire after 10 minutes, and are consumed atomically once.
- Device and command tables have RLS enabled and direct access revoked from anon/authenticated roles. Only server-side service-role code uses them.
- Command delivery uses a single-use claim token, short expiry, bounded attempts, and device/owner checks.
- No arbitrary shell, terminal, write, browser, mouse, keyboard, or administrator/root capability exists in this phase.

# DATACENTER Desktop Agent

The first release is a deliberately limited Ubuntu-first device agent. It pairs a local computer with DATACENTER and sends a signed-in-device heartbeat over HTTPS.

## Current scope

- One-time device pairing with a short-lived code.
- A per-device 256-bit credential; only its SHA-256 hash is stored by DATACENTER.
- Heartbeat reporting for device name, operating system, architecture, agent version, and last-seen time.
- Local credential file protected with directory mode 0700 and file mode 0600.
- Device revocation from the DATACENTER Devices page.

This release does not read or modify project files, execute terminal commands, control a browser, or install a background service. Those capabilities will be added only after the tool permission and approval model is implemented.

## Requirements

- Go 1.27 or later (the current supported stable release line).
- Ubuntu is the first supported target. The code uses the Go standard library only.

## Build

From the repository root:

    cd apps/desktop-agent
    go test ./...
    go build -o ./bin/datacenter-agent ./cmd/datacenter-agent

## Pair

1. Open DATACENTER and navigate to System Operations → Devices.
2. Generate a one-time pairing code.
3. In this directory, run:

       go run ./cmd/datacenter-agent pair

4. Paste the code when prompted. The code expires after 10 minutes and can be used once.
5. Start the agent:

       go run ./cmd/datacenter-agent run

The agent uses https://datacenter.rikiiskandar.my.id by default. Set DATACENTER_URL to override the API base URL for development. HTTP is permitted only for localhost development.

## Local credential

The device token is stored at the operating system's user config directory under datacenter-agent/config.json. The agent creates the directory with mode 0700 and the file with mode 0600. Do not share this file. Revoke a lost or compromised device from the Devices page.

## Stop and disconnect

Press Ctrl+C to stop the agent process. To permanently revoke access, use Revoke access on the DATACENTER Devices page. A revoked device cannot send heartbeats.

## Security boundaries

- The agent initiates HTTPS requests; no inbound PC port or public IP is required.
- The raw device token is shown only in the pairing response and stored locally. DATACENTER stores only its SHA-256 hash.
- Pairing codes are stored as hashes, expire after 10 minutes, and are consumed atomically once.
- Device tables have RLS enabled and direct access revoked from anon/authenticated roles. Only server-side service-role code uses them.
- No arbitrary shell, filesystem, browser, or administrator/root capability exists in this phase.


## Local workspace allowlist

Register only project directories that DATACENTER may be allowed to work with in a later capability phase:

```bash
go run ./cmd/datacenter-agent workspace add /home/rikiiskandar/DATACENTER
go run ./cmd/datacenter-agent workspace list
```

Remove access when it is no longer needed:

```bash
go run ./cmd/datacenter-agent workspace remove /home/rikiiskandar/DATACENTER
```

The registry is stored in the user's private config directory at
`datacenter-agent/workspaces.json` (directory mode 0700, file mode 0600).
Paths must already exist and resolve to directories. Symlinks are resolved
before registration, duplicate registrations are idempotent, and the registry
is limited to 20 directories.

**Important:** this allowlist is local configuration only. This release does
not expose file contents, directory listings, terminal execution, or editing
to the cloud AI. Those capabilities will be added behind authenticated,
owner-scoped requests, explicit permissions, and approval controls in later
phases.


## Read-only workspace explorer

After registering a workspace, the local CLI can inspect it without changing files:

```bash
go run ./cmd/datacenter-agent workspace tree /home/rikiiskandar/DATACENTER
go run ./cmd/datacenter-agent workspace read /home/rikiiskandar/DATACENTER apps/desktop-agent/go.mod
go run ./cmd/datacenter-agent workspace search /home/rikiiskandar/DATACENTER "func main"
```

The explorer is local-only in this phase. It uses Go's `os.Root` filesystem boundary, rejects traversal and symlink components, skips hidden/sensitive paths and common dependency/build directories, reads only allowlisted text extensions, and enforces file, traversal, and search-output limits. It does not write files or execute commands, and is not yet exposed to the cloud AI.

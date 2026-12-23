package taskrunner

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/rikiiskandar-net/DATACENTER/apps/desktop-agent/internal/agentclient"
)

func prepareWorkspace(t *testing.T) string {
	t.Helper()
	configRoot := t.TempDir()
	t.Setenv("XDG_CONFIG_HOME", configRoot)
	root := filepath.Join(t.TempDir(), "project")
	if err := os.MkdirAll(root, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, "main.go"), []byte("package main\nfunc main() {}\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(root, ".env"), []byte("SECRET=never-read\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	return root
}

func TestExecuteListsOnlyRegisteredWorkspaces(t *testing.T) {
	root := prepareWorkspace(t)
	if _, err := os.Stat(root); err != nil {
		t.Fatal(err)
	}
	// Add through the workspace CLI operation to keep the same registry rules.
	// The runner itself has no workspace-registration capability.
	command := agentclient.RemoteCommand{Action: "workspace.list", Payload: json.RawMessage(`{}`)}
	result, code := Execute(command)
	if code != "" {
		t.Fatalf("unexpected error: %s", code)
	}
	var output struct {
		Workspaces []string `json:"workspaces"`
	}
	if err := json.Unmarshal(result, &output); err != nil {
		t.Fatal(err)
	}
	if len(output.Workspaces) != 0 {
		t.Fatalf("expected empty allowlist, got %#v", output.Workspaces)
	}
}

func TestExecuteRejectsUnsupportedAndTraversalCommands(t *testing.T) {
	root := prepareWorkspace(t)
	// Add the fixture through the local registry API.
	if _, err := addWorkspaceForTest(root); err != nil {
		t.Fatal(err)
	}

	_, code := Execute(agentclient.RemoteCommand{Action: "shell.exec", Payload: json.RawMessage(`{}`)})
	if code != "unsupported_command" {
		t.Fatalf("expected unsupported command, got %q", code)
	}

	result, code := Execute(agentclient.RemoteCommand{
		Action: "workspace.read",
		Payload: json.RawMessage(`{"workspaceRoot":"` + root + `","relativePath":"../outside.txt"}`),
	})
	if result != nil || code != "workspace_path_rejected" {
		t.Fatalf("expected traversal rejection, got result=%s code=%q", result, code)
	}
}

func TestExecuteReadsSafeFileAndSearchesCode(t *testing.T) {
	root := prepareWorkspace(t)
	if _, err := addWorkspaceForTest(root); err != nil {
		t.Fatal(err)
	}

	readResult, code := Execute(agentclient.RemoteCommand{
		Action: "workspace.read",
		Payload: json.RawMessage(`{"workspaceRoot":"` + root + `","relativePath":"main.go"}`),
	})
	if code != "" || !strings.Contains(string(readResult), "func main") {
		t.Fatalf("read failed: code=%q result=%s", code, readResult)
	}

	searchResult, code := Execute(agentclient.RemoteCommand{
		Action: "workspace.search",
		Payload: json.RawMessage(`{"workspaceRoot":"` + root + `","query":"func main"}`),
	})
	if code != "" || !strings.Contains(string(searchResult), "main.go") {
		t.Fatalf("search failed: code=%q result=%s", code, searchResult)
	}
}

func TestExecuteRejectsUnknownPayloadFields(t *testing.T) {
	_, code := Execute(agentclient.RemoteCommand{
		Action: "workspace.tree",
		Payload: json.RawMessage(`{"workspaceRoot":"/tmp/project","arbitrary":"value"}`),
	})
	if code != "invalid_command_payload" {
		t.Fatalf("expected payload rejection, got %q", code)
	}
}

func addWorkspaceForTest(root string) (string, error) {
	// Kept local to avoid exposing a register operation to remote commands.
	return addWorkspace(root)
}

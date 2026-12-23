package taskrunner

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/rikiiskandar-net/DATACENTER/apps/desktop-agent/internal/agentclient"
	"github.com/rikiiskandar-net/DATACENTER/apps/desktop-agent/internal/workspace"
)

func prepareWorkspace(t *testing.T) string {
	t.Helper()
	t.Setenv("XDG_CONFIG_HOME", t.TempDir())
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
	result, code := Execute(agentclient.RemoteCommand{
		Action: "workspace.list",
		Payload: json.RawMessage(`{}`),
	})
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

func TestExecuteSupportsTreeReadAndSearchWithinRegisteredRoot(t *testing.T) {
	root := prepareWorkspace(t)
	if _, err := workspace.Add(root); err != nil {
		t.Fatal(err)
	}

	treeResult, code := Execute(agentclient.RemoteCommand{
		Action: "workspace.tree",
		Payload: json.RawMessage(`{"workspaceRoot":"` + root + `","relativePath":"."}`),
	})
	if code != "" || !strings.Contains(string(treeResult), "main.go") {
		t.Fatalf("tree failed: code=%q result=%s", code, treeResult)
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

	listResult, code := Execute(agentclient.RemoteCommand{
		Action: "workspace.list",
		Payload: json.RawMessage(`{}`),
	})
	if code != "" || !strings.Contains(string(listResult), root) {
		t.Fatalf("list failed: code=%q result=%s", code, listResult)
	}
}

func TestExecuteRejectsUnsupportedCommandsTraversalAndSensitiveFiles(t *testing.T) {
	root := prepareWorkspace(t)
	if _, err := workspace.Add(root); err != nil {
		t.Fatal(err)
	}

	_, code := Execute(agentclient.RemoteCommand{Action: "shell.exec", Payload: json.RawMessage(`{}`)})
	if code != "unsupported_command" {
		t.Fatalf("expected unsupported command, got %q", code)
	}

	for _, relativePath := range []string{"../outside.txt", ".env"} {
		result, errorCode := Execute(agentclient.RemoteCommand{
			Action: "workspace.read",
			Payload: json.RawMessage(`{"workspaceRoot":"` + root + `","relativePath":"` + relativePath + `"}`),
		})
		if result != nil || errorCode != "workspace_path_rejected" {
			t.Fatalf("expected path rejection for %q, got result=%s code=%q", relativePath, result, errorCode)
		}
	}
}

func TestExecuteRejectsUnknownPayloadFieldsAndTrailingJSON(t *testing.T) {
	for _, payload := range []string{
		`{"workspaceRoot":"/tmp/project","arbitrary":"value"}`,
		`{"workspaceRoot":"/tmp/project"} {}`,
	} {
		_, code := Execute(agentclient.RemoteCommand{
			Action: "workspace.tree",
			Payload: json.RawMessage(payload),
		})
		if code != "invalid_command_payload" {
			t.Fatalf("expected payload rejection for %s, got %q", payload, code)
		}
	}
}

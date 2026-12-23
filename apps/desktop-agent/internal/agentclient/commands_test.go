package agentclient

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/rikiiskandar-net/DATACENTER/apps/desktop-agent/internal/config"
)

const testCommandID = "26cbc53f-a4cf-4527-8cdf-47aee7a8067d"
const testClaimToken = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"

func validExpiry() string {
	return time.Now().Add(45 * time.Second).Format(time.RFC3339)
}

func TestNextCommandAuthenticatesAndDecodesTypedCommand(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.URL.Path != "/api/desktop-agent/commands/next" {
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
		if r.Header.Get("Authorization") != "Bearer device-secret" {
			t.Fatal("device bearer token was not sent")
		}
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"command": map[string]any{
				"id": testCommandID,
				"claimToken": testClaimToken,
				"action": "workspace.tree",
				"payload": map[string]any{"workspaceRoot": "/home/test/project", "relativePath": "."},
				"expiresAt": validExpiry(),
			},
		})
	}))
	defer server.Close()

	client, err := New(server.URL)
	if err != nil {
		t.Fatal(err)
	}
	command, err := client.NextCommand(context.Background(), config.Config{DeviceToken: "device-secret"})
	if err != nil {
		t.Fatal(err)
	}
	if command == nil || command.ID != testCommandID || command.Action != "workspace.tree" {
		t.Fatalf("unexpected command: %#v", command)
	}
}

func TestNextCommandRejectsUnsupportedAction(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = fmt.Fprintf(w, `{"command":{"id":"%s","claimToken":"%s","action":"shell.exec","payload":{},"expiresAt":"%s"}}`,
			testCommandID, testClaimToken, validExpiry())
	}))
	defer server.Close()

	client, _ := New(server.URL)
	_, err := client.NextCommand(context.Background(), config.Config{DeviceToken: "device-secret"})
	if err == nil || !strings.Contains(err.Error(), "unsupported command") {
		t.Fatalf("expected unsupported command error, got %v", err)
	}
}

func TestCompleteCommandPostsAuthenticatedResult(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost || r.URL.Path != "/api/desktop-agent/commands/result" {
			t.Fatalf("unexpected request: %s %s", r.Method, r.URL.Path)
		}
		if r.Header.Get("Authorization") != "Bearer device-secret" {
			t.Fatal("device bearer token was not sent")
		}
		var body CommandCompletion
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Fatal(err)
		}
		if body.CommandID != testCommandID || body.Status != "succeeded" || string(body.Result) != `{"files":2}` {
			t.Fatalf("unexpected completion: %#v", body)
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"ok":true}`))
	}))
	defer server.Close()

	client, _ := New(server.URL)
	err := client.CompleteCommand(context.Background(), config.Config{DeviceToken: "device-secret"}, CommandCompletion{
		CommandID: testCommandID,
		ClaimToken: testClaimToken,
		Status: "succeeded",
		Result: json.RawMessage(`{"files":2}`),
	})
	if err != nil {
		t.Fatal(err)
	}
}

func TestCompleteCommandRejectsInvalidResults(t *testing.T) {
	client, _ := New("http://localhost:3000")
	for _, completion := range []CommandCompletion{
		{CommandID: testCommandID, ClaimToken: testClaimToken, Status: "succeeded"},
		{CommandID: testCommandID, ClaimToken: testClaimToken, Status: "failed"},
		{CommandID: testCommandID, ClaimToken: testClaimToken, Status: "succeeded", Result: json.RawMessage(`{"ok":true}`), ErrorCode: "oops"},
	} {
		if err := client.CompleteCommand(context.Background(), config.Config{DeviceToken: "x"}, completion); err == nil {
			t.Errorf("expected validation error for %#v", completion)
		}
	}
}

package taskrunner

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"strings"

	"github.com/rikiiskandar-net/DATACENTER/apps/desktop-agent/internal/agentclient"
	"github.com/rikiiskandar-net/DATACENTER/apps/desktop-agent/internal/workspace"
)

const maxResultBytes = 128 * 1024
const maxRemoteReadBytes = 48 * 1024

type listPayload struct{}
type treePayload struct {
	WorkspaceRoot string `json:"workspaceRoot"`
	RelativePath  string `json:"relativePath"`
}
type readPayload struct {
	WorkspaceRoot string `json:"workspaceRoot"`
	RelativePath  string `json:"relativePath"`
}
type searchPayload struct {
	WorkspaceRoot string `json:"workspaceRoot"`
	Query         string `json:"query"`
}

// Execute performs one typed read-only workspace command. It never accepts
// shell text, executable paths, or arbitrary filesystem operations.
func Execute(command agentclient.RemoteCommand) (json.RawMessage, string) {
	var value any
	switch command.Action {
	case "workspace.list":
		var input listPayload
		if err := decodePayload(command.Payload, &input); err != nil {
			return nil, "invalid_command_payload"
		}
		paths, err := workspace.List()
		if err != nil {
			return nil, "workspace_registry_unavailable"
		}
		value = map[string]any{"workspaces": paths}

	case "workspace.tree":
		var input treePayload
		if err := decodePayload(command.Payload, &input); err != nil || strings.TrimSpace(input.WorkspaceRoot) == "" {
			return nil, "invalid_command_payload"
		}
		if input.RelativePath == "" {
			input.RelativePath = "."
		}
		result, err := workspace.Tree(input.WorkspaceRoot, input.RelativePath)
		if err != nil {
			return nil, mapWorkspaceError(err)
		}
		value = result

	case "workspace.read":
		var input readPayload
		if err := decodePayload(command.Payload, &input); err != nil ||
			strings.TrimSpace(input.WorkspaceRoot) == "" || strings.TrimSpace(input.RelativePath) == "" {
			return nil, "invalid_command_payload"
		}
		content, err := workspace.ReadFile(input.WorkspaceRoot, input.RelativePath)
		if err != nil {
			return nil, mapWorkspaceError(err)
		}
		if len(content) > maxRemoteReadBytes {
			return nil, "result_too_large"
		}
		value = map[string]any{"path": input.RelativePath, "content": content}

	case "workspace.search":
		var input searchPayload
		if err := decodePayload(command.Payload, &input); err != nil ||
			strings.TrimSpace(input.WorkspaceRoot) == "" || strings.TrimSpace(input.Query) == "" {
			return nil, "invalid_command_payload"
		}
		matches, err := workspace.Search(input.WorkspaceRoot, input.Query)
		if err != nil {
			return nil, mapWorkspaceError(err)
		}
		value = map[string]any{"matches": matches}

	default:
		return nil, "unsupported_command"
	}

	encoded, err := json.Marshal(value)
	if err != nil {
		return nil, "result_encode_failed"
	}
	if len(encoded) > maxResultBytes {
		return nil, "result_too_large"
	}
	return encoded, ""
}

func decodePayload(raw json.RawMessage, target any) error {
	if len(raw) == 0 {
		raw = json.RawMessage("{}")
	}
	decoder := json.NewDecoder(bytes.NewReader(raw))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(target); err != nil {
		return err
	}
	var extra any
	if err := decoder.Decode(&extra); err != io.EOF {
		return errors.New("multiple JSON values or trailing data are not allowed")
	}
	return nil
}

func mapWorkspaceError(err error) string {
	message := strings.ToLower(err.Error())
	switch {
	case strings.Contains(message, "not registered"):
		return "workspace_not_registered"
	case strings.Contains(message, "path"), strings.Contains(message, "symbolic link"),
		strings.Contains(message, "hidden"), strings.Contains(message, "sensitive"),
		strings.Contains(message, "file type"):
		return "workspace_path_rejected"
	case strings.Contains(message, "exceeds"):
		return "workspace_limit_exceeded"
	default:
		return "workspace_operation_failed"
	}
}

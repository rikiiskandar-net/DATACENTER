package agentclient

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"time"

	"github.com/rikiiskandar-net/DATACENTER/apps/desktop-agent/internal/config"
)

const maxCommandResultBytes = 128 * 1024

type RemoteCommand struct {
	ID         string          `json:"id"`
	ClaimToken string          `json:"claimToken"`
	Action     string          `json:"action"`
	Payload    json.RawMessage `json:"payload"`
	ExpiresAt  string          `json:"expiresAt"`
}

type nextCommandResponse struct {
	Command *RemoteCommand `json:"command"`
}

type CommandCompletion struct {
	CommandID string          `json:"commandId"`
	ClaimToken string         `json:"claimToken"`
	Status    string          `json:"status"`
	Result    json.RawMessage `json:"result,omitempty"`
	ErrorCode string          `json:"errorCode,omitempty"`
}

func (c *Client) NextCommand(ctx context.Context, localConfig config.Config) (*RemoteCommand, error) {
	var output nextCommandResponse
	if err := c.doJSON(
		ctx,
		"POST",
		"/api/desktop-agent/commands/next",
		localConfig.DeviceToken,
		struct{}{},
		&output,
	); err != nil {
		return nil, err
	}

	if output.Command == nil {
		return nil, nil
	}

	command := output.Command
	if !isUUID(command.ID) || !validClaimToken(command.ClaimToken) {
		return nil, errors.New("DATACENTER returned an invalid command envelope")
	}
	expiresAt, err := time.Parse(time.RFC3339, command.ExpiresAt)
	if err != nil || !expiresAt.After(time.Now()) || expiresAt.After(time.Now().Add(2*time.Minute)) {
		return nil, errors.New("DATACENTER returned an expired or invalid command")
	}
	switch command.Action {
	case "workspace.list", "workspace.tree", "workspace.read", "workspace.search":
	default:
		return nil, errors.New("DATACENTER returned an unsupported command")
	}
	if len(command.Payload) == 0 || !json.Valid(command.Payload) {
		return nil, errors.New("DATACENTER returned an invalid command payload")
	}
	if len(command.Payload) > 2048 {
		return nil, errors.New("DATACENTER command payload exceeds the size limit")
	}
	return command, nil
}

func (c *Client) CompleteCommand(
	ctx context.Context,
	localConfig config.Config,
	completion CommandCompletion,
) error {
	if !isUUID(completion.CommandID) || len(completion.ClaimToken) != 43 {
		return errors.New("invalid command completion envelope")
	}

	switch completion.Status {
	case "succeeded":
		if len(completion.Result) == 0 || !json.Valid(completion.Result) || len(completion.Result) > maxCommandResultBytes {
			return errors.New("invalid or oversized command result")
		}
		if completion.ErrorCode != "" {
			return errors.New("successful command must not include an error code")
		}
	case "failed":
		if len(completion.Result) != 0 || !validErrorCode(completion.ErrorCode) {
			return errors.New("failed command requires a safe error code and no result")
		}
	default:
		return errors.New("unsupported command completion status")
	}

	return c.doJSON(
		ctx,
		"POST",
		"/api/desktop-agent/commands/result",
		localConfig.DeviceToken,
		completion,
		nil,
	)
}

func validClaimToken(value string) bool {
	if len(value) != 43 {
		return false
	}
	for _, char := range value {
		if !((char >= 'A' && char <= 'Z') || (char >= 'a' && char <= 'z') ||
			(char >= '0' && char <= '9') || char == '_' || char == '-') {
			return false
		}
	}
	return true
}

func isUUID(value string) bool {
	if len(value) != 36 {
		return false
	}
	for i, char := range value {
		switch i {
		case 8, 13, 18, 23:
			if char != '-' {
				return false
			}
		default:
			if !((char >= '0' && char <= '9') || (char >= 'a' && char <= 'f') || (char >= 'A' && char <= 'F')) {
				return false
			}
		}
	}
	return true
}

func validErrorCode(value string) bool {
	if len(value) == 0 || len(value) > 80 {
		return false
	}
	for _, char := range value {
		if !((char >= 'a' && char <= 'z') || (char >= '0' && char <= '9') || char == '_') {
			return false
		}
	}
	return !strings.HasPrefix(value, "_") && !strings.HasSuffix(value, "_")
}

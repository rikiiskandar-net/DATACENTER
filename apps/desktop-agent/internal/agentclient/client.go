package agentclient

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/rikiiskandar-net/DATACENTER/apps/desktop-agent/internal/config"
)

const maxResponseBytes = 1 << 20
const agentVersion = "0.1.0"

type Client struct {
	baseURL string
	http    *http.Client
}

type PairRequest struct {
	Code         string `json:"code"`
	DeviceName   string `json:"deviceName"`
	Platform     string `json:"platform"`
	Architecture string `json:"architecture"`
	AgentVersion string `json:"agentVersion"`
}

type PairResponse struct {
	DeviceID    string `json:"deviceId"`
	DeviceToken string `json:"deviceToken"`
}

type heartbeatRequest struct {
	DeviceName   string `json:"deviceName"`
	Platform     string `json:"platform"`
	Architecture string `json:"architecture"`
	AgentVersion string `json:"agentVersion"`
}

type APIError struct {
	StatusCode int
}

func (e *APIError) Error() string {
	return fmt.Sprintf("DATACENTER API returned HTTP %d", e.StatusCode)
}

func New(baseURL string) (*Client, error) {
	parsed, err := url.Parse(strings.TrimSpace(baseURL))
	if err != nil || parsed.Hostname() == "" {
		return nil, fmt.Errorf("invalid DATACENTER URL")
	}
	if parsed.User != nil || parsed.RawQuery != "" || parsed.Fragment != "" || (parsed.Path != "" && parsed.Path != "/") {
		return nil, fmt.Errorf("DATACENTER URL must not contain credentials, query parameters, or fragments")
	}

	secure := parsed.Scheme == "https"
	localHTTP := parsed.Scheme == "http" && isLocalHost(parsed.Hostname())
	if !secure && !localHTTP {
		return nil, fmt.Errorf("DATACENTER URL must use HTTPS (HTTP is allowed only for localhost development)")
	}

	return &Client{
		baseURL: strings.TrimRight(parsed.String(), "/"),
		http:    &http.Client{Timeout: 15 * time.Second},
	}, nil
}

func (c *Client) Pair(ctx context.Context, input PairRequest) (*PairResponse, error) {
	var output PairResponse
	if err := c.doJSON(ctx, http.MethodPost, "/api/desktop-agent/pair", "", input, &output); err != nil {
		return nil, err
	}
	if output.DeviceID == "" || output.DeviceToken == "" {
		return nil, fmt.Errorf("DATACENTER returned an incomplete pairing response")
	}
	return &output, nil
}

func (c *Client) Heartbeat(ctx context.Context, localConfig config.Config) error {
	input := heartbeatRequest{
		DeviceName:   localConfig.DeviceName,
		Platform:     runtimeOS(),
		Architecture: runtimeArch(),
		AgentVersion: agentVersion,
	}
	return c.doJSON(ctx, http.MethodPost, "/api/desktop-agent/heartbeat", localConfig.DeviceToken, input, nil)
}

func (c *Client) doJSON(ctx context.Context, method, path, token string, input, output any) error {
	body, err := json.Marshal(input)
	if err != nil {
		return fmt.Errorf("could not encode request")
	}

	request, err := http.NewRequestWithContext(ctx, method, c.baseURL+path, bytes.NewReader(body))
	if err != nil {
		return fmt.Errorf("could not create DATACENTER request")
	}
	request.Header.Set("Content-Type", "application/json")
	request.Header.Set("Accept", "application/json")
	if token != "" {
		request.Header.Set("Authorization", "Bearer "+token)
	}

	response, err := c.http.Do(request)
	if err != nil {
		return fmt.Errorf("could not reach DATACENTER: %w", err)
	}
	defer response.Body.Close()

	if response.StatusCode < 200 || response.StatusCode >= 300 {
		return &APIError{StatusCode: response.StatusCode}
	}
	if output == nil {
		_, _ = io.Copy(io.Discard, io.LimitReader(response.Body, maxResponseBytes))
		return nil
	}
	if err := json.NewDecoder(io.LimitReader(response.Body, maxResponseBytes)).Decode(output); err != nil {
		return fmt.Errorf("DATACENTER returned an invalid response")
	}
	return nil
}

func isLocalHost(host string) bool {
	if strings.EqualFold(host, "localhost") {
		return true
	}
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}

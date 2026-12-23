package main

import (
	"bufio"
	"context"
	"errors"
	"flag"
	"fmt"
	"os"
	"os/signal"
	"runtime"
	"strings"
	"syscall"
	"time"

	"github.com/rikiiskandar-net/DATACENTER/apps/desktop-agent/internal/agentclient"
	"github.com/rikiiskandar-net/DATACENTER/apps/desktop-agent/internal/config"
	"github.com/rikiiskandar-net/DATACENTER/apps/desktop-agent/internal/taskrunner"
	"github.com/rikiiskandar-net/DATACENTER/apps/desktop-agent/internal/workspace"
)

const agentVersion = "0.2.0"
const defaultDATACENTERURL = "https://datacenter.rikiiskandar.my.id"

func main() {
	if err := run(os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, "datacenter-agent:", err)
		os.Exit(1)
	}
}

func run(args []string) error {
	if len(args) == 0 {
		printUsage()
		return nil
	}

	switch args[0] {
	case "pair":
		return pair(args[1:])
	case "run":
		return runAgent(args[1:])
	case "workspace":
		return manageWorkspace(args[1:])
	case "version":
		fmt.Println(agentVersion)
		return nil
	case "help", "--help", "-h":
		printUsage()
		return nil
	default:
		printUsage()
		return fmt.Errorf("unknown command %q", args[0])
	}
}

func printUsage() {
	fmt.Println("DATACENTER Desktop Agent")
	fmt.Println("")
	fmt.Println("Commands:")
	fmt.Println("  pair   Pair this computer with a one-time DATACENTER code")
	fmt.Println("  run    Send heartbeats; optionally receive read-only workspace commands")
	fmt.Println("  workspace add <path>    Allow DATACENTER to access a project directory")
	fmt.Println("  workspace list          List allowed project directories")
	fmt.Println("  workspace remove <path> Remove a project directory from the allowlist")
	fmt.Println("  workspace tree <root> [relative-dir]  Inspect project structure (read-only)")
	fmt.Println("  workspace read <root> <relative-file> Read a safe text file (read-only)")
	fmt.Println("  workspace search <root> <query>       Search safe text files (read-only)")
	fmt.Println("  version")
	fmt.Println("")
	fmt.Println("Example:")
	fmt.Println("  go run ./cmd/datacenter-agent pair")
	fmt.Println("  go run ./cmd/datacenter-agent run")
	fmt.Println("  go run ./cmd/datacenter-agent run --enable-workspace-commands")
}

func pair(args []string) error {
	flags := flag.NewFlagSet("pair", flag.ContinueOnError)
	baseURL := flags.String("url", environmentOrDefault("DATACENTER_URL", defaultDATACENTERURL), "DATACENTER base URL")
	codeFlag := flags.String("code", "", "one-time pairing code (prompted when omitted)")
	nameFlag := flags.String("name", "", "friendly device name")
	if err := flags.Parse(args); err != nil {
		return err
	}

	code := strings.ToUpper(strings.TrimSpace(*codeFlag))
	if code == "" {
		fmt.Print("Pairing code: ")
		reader := bufio.NewReader(os.Stdin)
		input, err := reader.ReadString('\n')
		if err != nil && len(input) == 0 {
			return errors.New("could not read pairing code")
		}
		code = strings.ToUpper(strings.TrimSpace(input))
	}
	if len(code) != 32 {
		return errors.New("pairing code must contain 32 hexadecimal characters")
	}

	deviceName := strings.TrimSpace(*nameFlag)
	if deviceName == "" {
		host, err := os.Hostname()
		if err == nil {
			deviceName = host
		}
	}
	if deviceName == "" {
		deviceName = "Ubuntu Desktop"
	}

	api, err := agentclient.New(*baseURL)
	if err != nil {
		return err
	}

	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()

	pairResponse, err := api.Pair(ctx, agentclient.PairRequest{
		Code:         code,
		DeviceName:   deviceName,
		Platform:     runtime.GOOS,
		Architecture: runtime.GOARCH,
		AgentVersion: agentVersion,
	})
	if err != nil {
		return err
	}

	localConfig := config.Config{
		BaseURL:     strings.TrimRight(*baseURL, "/"),
		DeviceID:    pairResponse.DeviceID,
		DeviceToken: pairResponse.DeviceToken,
		DeviceName:  deviceName,
	}
	configPath, err := config.Save(localConfig)
	if err != nil {
		return fmt.Errorf("device paired but local credential could not be saved: %w; revoke the device in DATACENTER before retrying", err)
	}

	fmt.Println("Device paired successfully.")
	fmt.Println("Device ID:", pairResponse.DeviceID)
	fmt.Println("Credential file:", configPath)
	fmt.Println("Next: go run ./cmd/datacenter-agent run")
	return nil
}

func runAgent(args []string) error {
	flags := flag.NewFlagSet("run", flag.ContinueOnError)
	interval := flags.Duration("interval", 45*time.Second, "heartbeat interval")
	enableWorkspaceCommands := flags.Bool("enable-workspace-commands", false, "allow typed read-only workspace commands from DATACENTER")
	if err := flags.Parse(args); err != nil {
		return err
	}
	if *interval < 15*time.Second || *interval > 5*time.Minute {
		return errors.New("heartbeat interval must be between 15 seconds and 5 minutes")
	}

	localConfig, err := config.Load()
	if err != nil {
		return err
	}
	api, err := agentclient.New(localConfig.BaseURL)
	if err != nil {
		return err
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	fmt.Println("DATACENTER Desktop Agent connected. Press Ctrl+C to stop.")
	if *enableWorkspaceCommands {
		fmt.Println("Remote workspace commands: enabled (read-only operations only).")
	} else {
		fmt.Println("Remote workspace commands: disabled. Use --enable-workspace-commands to opt in.")
	}

	heartbeatTicker := time.NewTicker(*interval)
	defer heartbeatTicker.Stop()

	var commandTicker *time.Ticker
	var commandEvents <-chan time.Time
	if *enableWorkspaceCommands {
		commandTicker = time.NewTicker(2 * time.Second)
		commandEvents = commandTicker.C
		defer commandTicker.Stop()
	}

	if err := sendHeartbeat(ctx, api, localConfig); err != nil {
		if isInvalidDeviceCredential(err) {
			return errors.New("device credential is no longer valid; pair the device again")
		}
		fmt.Fprintln(os.Stderr, "Heartbeat failed; will retry:", err)
	} else {
		fmt.Println("Heartbeat acknowledged:", time.Now().Format(time.RFC3339))
	}

	for {
		select {
		case <-ctx.Done():
			fmt.Println("Desktop Agent stopped.")
			return nil
		case <-heartbeatTicker.C:
			if err := sendHeartbeat(ctx, api, localConfig); err != nil {
				if isInvalidDeviceCredential(err) {
					return errors.New("device credential is no longer valid; pair the device again")
				}
				fmt.Fprintln(os.Stderr, "Heartbeat failed; will retry:", err)
			} else {
				fmt.Println("Heartbeat acknowledged:", time.Now().Format(time.RFC3339))
			}
		case <-commandEvents:
			if err := pollAndExecuteCommand(ctx, api, localConfig); err != nil {
				if isInvalidDeviceCredential(err) {
					return errors.New("device credential is no longer valid; pair the device again")
				}
				fmt.Fprintln(os.Stderr, "Remote workspace command failed; will retry:", err)
			}
		}
	}
}

func sendHeartbeat(parent context.Context, api *agentclient.Client, localConfig config.Config) error {
	requestCtx, cancel := context.WithTimeout(parent, 15*time.Second)
	defer cancel()
	return api.Heartbeat(requestCtx, localConfig)
}

func pollAndExecuteCommand(parent context.Context, api *agentclient.Client, localConfig config.Config) error {
	pollCtx, cancelPoll := context.WithTimeout(parent, 10*time.Second)
	command, err := api.NextCommand(pollCtx, localConfig)
	cancelPoll()
	if err != nil || command == nil {
		return err
	}

	result, errorCode := taskrunner.Execute(*command)
	completion := agentclient.CommandCompletion{
		CommandID: command.ID,
		ClaimToken: command.ClaimToken,
	}
	if errorCode != "" {
		completion.Status = "failed"
		completion.ErrorCode = errorCode
	} else {
		completion.Status = "succeeded"
		completion.Result = result
	}

	resultCtx, cancelResult := context.WithTimeout(parent, 15*time.Second)
	defer cancelResult()
	return api.CompleteCommand(resultCtx, localConfig, completion)
}

func isInvalidDeviceCredential(err error) bool {
	var apiErr *agentclient.APIError
	return errors.As(err, &apiErr) && (apiErr.StatusCode == 401 || apiErr.StatusCode == 403)
}

func manageWorkspace(args []string) error {
	if len(args) == 0 {
		return errors.New("usage: workspace add <path> | list | remove <path> | tree <root> | read <root> <file> | search <root> <query>")
	}

	switch args[0] {
	case "tree":
		if len(args) < 2 || len(args) > 3 {
			return errors.New("usage: workspace tree <registered-root> [relative-dir]")
		}
		relative := "."
		if len(args) == 3 {
			relative = args[2]
		}
		result, err := workspace.Tree(args[1], relative)
		if err != nil {
			return err
		}
		fmt.Printf("Workspace: %s\nFiles: %d | Directories: %d\n", result.Root, result.Files, result.Directories)
		if len(result.Technologies) > 0 {
			fmt.Println("Detected:", strings.Join(result.Technologies, ", "))
		}
		for _, entry := range result.Entries {
			switch entry.Kind {
			case "directory":
				fmt.Println("DIR ", entry.Path)
			case "file":
				fmt.Printf("FILE %s (%d bytes)\n", entry.Path, entry.Size)
			default:
				fmt.Println("... output truncated ...")
			}
		}
		return nil

	case "read":
		if len(args) != 3 {
			return errors.New("usage: workspace read <registered-root> <relative-file>")
		}
		content, err := workspace.ReadFile(args[1], args[2])
		if err != nil {
			return err
		}
		fmt.Print(content)
		return nil

	case "search":
		if len(args) != 3 {
			return errors.New("usage: workspace search <registered-root> <query>")
		}
		matches, err := workspace.Search(args[1], args[2])
		if err != nil {
			return err
		}
		for _, match := range matches {
			fmt.Printf("%s:%d: %s\n", match.Path, match.Line, match.Text)
		}
		fmt.Printf("Matches: %d (limited search)\n", len(matches))
		return nil

	case "add":
		if len(args) != 2 {
			return errors.New("usage: workspace add <path>")
		}
		path, err := workspace.Add(args[1])
		if err != nil {
			return err
		}
		fmt.Println("Workspace allowed:", path)
		fmt.Println("Access is limited to this directory; no files have been read or changed.")
		return nil

	case "list":
		if len(args) != 1 {
			return errors.New("usage: workspace list")
		}
		paths, err := workspace.List()
		if err != nil {
			return err
		}
		if len(paths) == 0 {
			fmt.Println("No workspaces registered.")
			return nil
		}
		for _, path := range paths {
			fmt.Println(path)
		}
		return nil

	case "remove":
		if len(args) != 2 {
			return errors.New("usage: workspace remove <path>")
		}
		if err := workspace.Remove(args[1]); err != nil {
			return err
		}
		fmt.Println("Workspace removed from allowlist.")
		return nil

	default:
		return fmt.Errorf("unknown workspace command %q; use add, list, remove, tree, read, or search", args[0])
	}
}

func environmentOrDefault(name, fallback string) string {
	if value := strings.TrimSpace(os.Getenv(name)); value != "" {
		return value
	}
	return fallback
}

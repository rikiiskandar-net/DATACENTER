package workspace

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

const maxWorkspaces = 20

type Registry struct {
	Paths []string `json:"paths"`
}

func registryPath() (string, error) {
	root, err := os.UserConfigDir()
	if err != nil { return "", fmt.Errorf("locate user config directory: %w", err) }
	return filepath.Join(root, "datacenter-agent", "workspaces.json"), nil
}

func canonicalDirectory(input string) (string, error) {
	value := strings.TrimSpace(input)
	if value == "" { return "", errors.New("workspace path is required") }
	absolute, err := filepath.Abs(value)
	if err != nil { return "", fmt.Errorf("resolve workspace path: %w", err) }
	resolved, err := filepath.EvalSymlinks(absolute)
	if err != nil { return "", fmt.Errorf("workspace path must exist and resolve: %w", err) }
	info, err := os.Stat(resolved)
	if err != nil { return "", fmt.Errorf("inspect workspace path: %w", err) }
	if !info.IsDir() { return "", errors.New("workspace path must be a directory") }
	return filepath.Clean(resolved), nil
}

func Load() (Registry, error) {
	path, err := registryPath()
	if err != nil { return Registry{}, err }
	data, err := os.ReadFile(path)
	if errors.Is(err, os.ErrNotExist) { return Registry{Paths: []string{}}, nil }
	if err != nil { return Registry{}, fmt.Errorf("read workspace registry: %w", err) }
	var value Registry
	if err := json.Unmarshal(data, &value); err != nil { return Registry{}, errors.New("workspace registry is invalid") }
	if value.Paths == nil { value.Paths = []string{} }
	return value, nil
}

func save(value Registry) error {
	path, err := registryPath()
	if err != nil { return err }
	dir := filepath.Dir(path)
	if err := os.MkdirAll(dir, 0o700); err != nil { return fmt.Errorf("create private config directory: %w", err) }
	if err := os.Chmod(dir, 0o700); err != nil { return fmt.Errorf("secure config directory: %w", err) }
	data, err := json.MarshalIndent(value, "", "  ")
	if err != nil { return errors.New("encode workspace registry") }
	tmp, err := os.CreateTemp(dir, ".workspaces-*.tmp")
	if err != nil { return fmt.Errorf("create temporary registry: %w", err) }
	name := tmp.Name()
	defer os.Remove(name)
	if err := tmp.Chmod(0o600); err != nil { _ = tmp.Close(); return fmt.Errorf("secure registry: %w", err) }
	if _, err := tmp.Write(data); err != nil { _ = tmp.Close(); return fmt.Errorf("write registry: %w", err) }
	if err := tmp.Sync(); err != nil { _ = tmp.Close(); return fmt.Errorf("sync registry: %w", err) }
	if err := tmp.Close(); err != nil { return fmt.Errorf("close registry: %w", err) }
	if err := os.Rename(name, path); err != nil { return fmt.Errorf("save registry: %w", err) }
	return nil
}

func Add(input string) (string, error) {
	path, err := canonicalDirectory(input)
	if err != nil { return "", err }
	registry, err := Load()
	if err != nil { return "", err }
	for _, existing := range registry.Paths {
		if existing == path { return path, nil }
	}
	if len(registry.Paths) >= maxWorkspaces { return "", fmt.Errorf("workspace limit reached (%d)", maxWorkspaces) }
	registry.Paths = append(registry.Paths, path)
	if err := save(registry); err != nil { return "", err }
	return path, nil
}

func List() ([]string, error) {
	registry, err := Load()
	if err != nil { return nil, err }
	// Revalidate on every read so removed or redirected paths are never silently trusted.
	valid := make([]string, 0, len(registry.Paths))
	for _, item := range registry.Paths {
		path, err := canonicalDirectory(item)
		if err == nil && path == item { valid = append(valid, path) }
	}
	return valid, nil
}

func Remove(input string) error {
	path, err := canonicalDirectory(input)
	if err != nil { return err }
	registry, err := Load()
	if err != nil { return err }
	next := make([]string, 0, len(registry.Paths))
	found := false
	for _, item := range registry.Paths {
		if item == path { found = true; continue }
		next = append(next, item)
	}
	if !found { return errors.New("workspace is not registered") }
	registry.Paths = next
	return save(registry)
}

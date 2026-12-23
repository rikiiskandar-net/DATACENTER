package config

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

type Config struct {
	BaseURL     string `json:"baseUrl"`
	DeviceID    string `json:"deviceId"`
	DeviceToken string `json:"deviceToken"`
	DeviceName  string `json:"deviceName"`
}

func Path() (string, error) {
	root, err := os.UserConfigDir()
	if err != nil {
		return "", fmt.Errorf("could not locate user config directory: %w", err)
	}
	return filepath.Join(root, "datacenter-agent", "config.json"), nil
}

func Save(value Config) (string, error) {
	if strings.TrimSpace(value.BaseURL) == "" || strings.TrimSpace(value.DeviceID) == "" || strings.TrimSpace(value.DeviceToken) == "" {
		return "", fmt.Errorf("incomplete device configuration")
	}

	path, err := Path()
	if err != nil {
		return "", err
	}
	directory := filepath.Dir(path)
	if err := os.MkdirAll(directory, 0o700); err != nil {
		return "", fmt.Errorf("could not create private config directory: %w", err)
	}
	if err := os.Chmod(directory, 0o700); err != nil {
		return "", fmt.Errorf("could not secure config directory: %w", err)
	}

	encoded, err := json.MarshalIndent(value, "", "  ")
	if err != nil {
		return "", fmt.Errorf("could not encode device configuration")
	}

	temporary, err := os.CreateTemp(directory, ".config-*.tmp")
	if err != nil {
		return "", fmt.Errorf("could not create temporary config file: %w", err)
	}
	temporaryPath := temporary.Name()
	defer os.Remove(temporaryPath)

	if err := temporary.Chmod(0o600); err != nil {
		_ = temporary.Close()
		return "", fmt.Errorf("could not secure device credential file: %w", err)
	}
	if _, err := temporary.Write(encoded); err != nil {
		_ = temporary.Close()
		return "", fmt.Errorf("could not write device credential file: %w", err)
	}
	if err := temporary.Sync(); err != nil {
		_ = temporary.Close()
		return "", fmt.Errorf("could not sync device credential file: %w", err)
	}
	if err := temporary.Close(); err != nil {
		return "", fmt.Errorf("could not close device credential file: %w", err)
	}
	if err := os.Rename(temporaryPath, path); err != nil {
		return "", fmt.Errorf("could not save device credential file: %w", err)
	}
	if err := os.Chmod(path, 0o600); err != nil {
		return "", fmt.Errorf("could not secure saved device credential file: %w", err)
	}

	return path, nil
}

func Load() (Config, error) {
	path, err := Path()
	if err != nil {
		return Config{}, err
	}
	info, err := os.Lstat(path)
	if err != nil {
		return Config{}, fmt.Errorf("device is not paired yet; run the pair command first")
	}
	if !info.Mode().IsRegular() || info.Mode()&os.ModeSymlink != 0 {
		return Config{}, fmt.Errorf("device config must be a regular file")
	}
	if info.Mode().Perm()&0o077 != 0 {
		return Config{}, fmt.Errorf("device config permissions are too broad; run chmod 600 on %s", path)
	}

	encoded, err := os.ReadFile(path)
	if err != nil {
		return Config{}, fmt.Errorf("could not read device configuration: %w", err)
	}
	var value Config
	if err := json.Unmarshal(encoded, &value); err != nil {
		return Config{}, fmt.Errorf("device configuration is invalid")
	}
	if strings.TrimSpace(value.BaseURL) == "" || strings.TrimSpace(value.DeviceID) == "" || strings.TrimSpace(value.DeviceToken) == "" {
		return Config{}, fmt.Errorf("device configuration is incomplete; pair the device again")
	}
	return value, nil
}

package config

import (
	"os"
	"path/filepath"
	"testing"
)

func TestSaveAndLoadUsesPrivatePermissions(t *testing.T) {
	root := t.TempDir()
	t.Setenv("XDG_CONFIG_HOME", root)

	original := Config{
		BaseURL:     "https://datacenter.rikiiskandar.my.id",
		DeviceID:    "device-id",
		DeviceToken: "example-token",
		DeviceName:  "Ubuntu PC",
	}
	path, err := Save(original)
	if err != nil {
		t.Fatalf("Save() error = %v", err)
	}

	info, err := os.Stat(path)
	if err != nil {
		t.Fatalf("Stat() error = %v", err)
	}
	if info.Mode().Perm() != 0o600 {
		t.Fatalf("config file mode = %04o, want 0600", info.Mode().Perm())
	}

	loaded, err := Load()
	if err != nil {
		t.Fatalf("Load() error = %v", err)
	}
	if loaded != original {
		t.Fatalf("Load() = %#v, want %#v", loaded, original)
	}

	dirInfo, err := os.Stat(filepath.Dir(path))
	if err != nil {
		t.Fatalf("Stat(config directory) error = %v", err)
	}
	if dirInfo.Mode().Perm() != 0o700 {
		t.Fatalf("config directory mode = %04o, want 0700", dirInfo.Mode().Perm())
	}
}

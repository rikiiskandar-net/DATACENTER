package workspace

import (
	"os"
	"path/filepath"
	"reflect"
	"testing"
)

func TestWorkspaceRegistryLifecycle(t *testing.T) {
	t.Setenv("XDG_CONFIG_HOME", t.TempDir())
	root := t.TempDir()
	project := filepath.Join(root, "project")
	if err := os.Mkdir(project, 0o700); err != nil { t.Fatal(err) }

	added, err := Add(project)
	if err != nil { t.Fatal(err) }
	if added != project { t.Fatalf("Add() = %q, want %q", added, project) }
	if _, err := Add(project); err != nil { t.Fatalf("duplicate Add() should be idempotent: %v", err) }

	paths, err := List()
	if err != nil { t.Fatal(err) }
	if !reflect.DeepEqual(paths, []string{project}) { t.Fatalf("List() = %#v, want %#v", paths, []string{project}) }

	if err := Remove(project); err != nil { t.Fatal(err) }
	paths, err = List()
	if err != nil { t.Fatal(err) }
	if len(paths) != 0 { t.Fatalf("List() after Remove() = %#v, want empty", paths) }
}

func TestAddRejectsNonDirectory(t *testing.T) {
	t.Setenv("XDG_CONFIG_HOME", t.TempDir())
	file := filepath.Join(t.TempDir(), "not-a-directory")
	if err := os.WriteFile(file, []byte("x"), 0o600); err != nil { t.Fatal(err) }
	if _, err := Add(file); err == nil { t.Fatal("Add() accepted a regular file") }
}

func TestAddRejectsMissingPath(t *testing.T) {
	t.Setenv("XDG_CONFIG_HOME", t.TempDir())
	if _, err := Add(filepath.Join(t.TempDir(), "missing")); err == nil { t.Fatal("Add() accepted a missing path") }
}

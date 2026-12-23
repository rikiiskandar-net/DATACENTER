package workspace

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func testWorkspace(t *testing.T) string {
	t.Helper()
	t.Setenv("XDG_CONFIG_HOME", t.TempDir())
	root := t.TempDir()
	if err := os.Mkdir(filepath.Join(root, "src"), 0o700); err != nil { t.Fatal(err) }
	if err := os.WriteFile(filepath.Join(root, "go.mod"), []byte("module example.test/project\n"), 0o600); err != nil { t.Fatal(err) }
	if err := os.WriteFile(filepath.Join(root, "src", "main.go"), []byte("package main\nfunc main() {}\n"), 0o600); err != nil { t.Fatal(err) }
	if err := os.WriteFile(filepath.Join(root, ".env"), []byte("SECRET=do-not-read"), 0o600); err != nil { t.Fatal(err) }
	if _, err := Add(root); err != nil { t.Fatal(err) }
	return root
}

func TestTreeAndProjectDetection(t *testing.T) {
	root := testWorkspace(t)
	result, err := Tree(root, ".")
	if err != nil { t.Fatal(err) }
	if result.Files != 2 { t.Fatalf("Files = %d, want 2", result.Files) }
	if len(result.Technologies) != 1 || result.Technologies[0] != "Go" { t.Fatalf("Technologies = %#v", result.Technologies) }
}

func TestReadFileAndSensitiveFileBlocked(t *testing.T) {
	root := testWorkspace(t)
	content, err := ReadFile(root, "src/main.go")
	if err != nil || !strings.Contains(content, "package main") { t.Fatalf("ReadFile() = %q, %v", content, err) }
	if _, err := ReadFile(root, ".env"); err == nil { t.Fatal("ReadFile() exposed .env") }
}

func TestRejectPathTraversal(t *testing.T) {
	root := testWorkspace(t)
	if _, err := ReadFile(root, "../outside.txt"); err == nil { t.Fatal("ReadFile() accepted path traversal") }
	if _, err := Tree(root, "../../"); err == nil { t.Fatal("Tree() accepted path traversal") }
}

func TestRejectSymlink(t *testing.T) {
	root := testWorkspace(t)
	outside := filepath.Join(t.TempDir(), "outside.go")
	if err := os.WriteFile(outside, []byte("package leaked"), 0o600); err != nil { t.Fatal(err) }
	if err := os.Symlink(outside, filepath.Join(root, "src", "escape.go")); err != nil { t.Skipf("symlinks unavailable: %v", err) }
	if _, err := ReadFile(root, "src/escape.go"); err == nil { t.Fatal("ReadFile() followed a symlink") }
	result, err := Tree(root, ".")
	if err != nil { t.Fatal(err) }
	for _, entry := range result.Entries { if strings.Contains(entry.Path, "escape.go") { t.Fatal("Tree() exposed a symlink") } }
}

func TestReadRejectsOversizedFile(t *testing.T) {
	root := testWorkspace(t)
	data := make([]byte, maxReadBytes+1)
	if err := os.WriteFile(filepath.Join(root, "large.go"), data, 0o600); err != nil { t.Fatal(err) }
	if _, err := ReadFile(root, "large.go"); err == nil { t.Fatal("ReadFile() accepted oversized file") }
}

func TestSearchSkipsSecretsAndFindsCode(t *testing.T) {
	root := testWorkspace(t)
	matches, err := Search(root, "package main")
	if err != nil { t.Fatal(err) }
	if len(matches) != 1 || matches[0].Path != "src/main.go" { t.Fatalf("Search() = %#v", matches) }
	if _, err := Search(root, "x"); err == nil { t.Fatal("Search() accepted a one-character query") }
}

func TestRejectUnregisteredWorkspace(t *testing.T) {
	t.Setenv("XDG_CONFIG_HOME", t.TempDir())
	root := t.TempDir()
	if _, err := Tree(root, "."); err == nil { t.Fatal("Tree() accepted an unregistered workspace") }
}

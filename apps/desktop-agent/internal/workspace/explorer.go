package workspace

import (
	"bufio"
	"errors"
	"fmt"
	"io"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strings"
)

const (
	maxTreeEntries = 1000
	maxTreeDepth = 8
	maxReadBytes = 256 * 1024
	maxSearchFiles = 2000
	maxSearchMatches = 200
	maxSearchOutputBytes = 512 * 1024
)

type Entry struct {
	Path string `json:"path"`
	Kind string `json:"kind"`
	Size int64 `json:"size,omitempty"`
}

type SearchMatch struct {
	Path string `json:"path"`
	Line int `json:"line"`
	Text string `json:"text"`
}

type ProjectInfo struct {
	Root string `json:"root"`
	Files int `json:"files"`
	Directories int `json:"directories"`
	Technologies []string `json:"technologies"`
	Entries []Entry `json:"entries"`
}

var ignoredDirectories = map[string]bool{
	".git": true, ".svn": true, ".hg": true, "node_modules": true,
	"vendor": true, ".next": true, ".nuxt": true, ".output": true,
	"dist": true, "build": true, "coverage": true, ".cache": true,
	".venv": true, "venv": true, "__pycache__": true, "target": true,
	"bin": true, "obj": true, ".idea": true, ".vscode": true,
}

var allowedTextExtensions = map[string]bool{
	".go": true, ".mod": true, ".sum": true, ".ts": true, ".tsx": true,
	".js": true, ".jsx": true, ".mjs": true, ".cjs": true, ".json": true,
	".jsonc": true, ".yaml": true, ".yml": true, ".toml": true, ".md": true,
	".mdx": true, ".css": true, ".scss": true, ".html": true, ".htm": true,
	".sql": true, ".sh": true, ".bash": true, ".zsh": true, ".py": true,
	".rs": true, ".java": true, ".kt": true, ".c": true, ".h": true,
	".cpp": true, ".hpp": true, ".cs": true, ".rb": true, ".php": true,
	".vue": true, ".svelte": true, ".graphql": true, ".gql": true,
	".xml": true, ".txt": true, ".lock": true, ".gitignore": true,
	".dockerignore": true, ".editorconfig": true, ".prettierrc": true,
	".eslintrc": true, ".env.example": true,
}

func sensitiveName(name string) bool {
	lower := strings.ToLower(name)
	if strings.HasPrefix(name, ".") { return true }
	if strings.Contains(lower, "secret") || strings.Contains(lower, "credential") ||
		strings.Contains(lower, "token") || strings.Contains(lower, "password") ||
		strings.Contains(lower, "private") { return true }
	switch lower {
	case "id_rsa", "id_ed25519", "authorized_keys", "known_hosts",
		"config.json", "service-account.json", "credentials.json":
		return true
	}
	for _, suffix := range []string{".pem", ".key", ".p12", ".pfx", ".keystore", ".jks"} {
		if strings.HasSuffix(lower, suffix) { return true }
	}
	return false
}

func allowedTextFile(name string) bool {
	if sensitiveName(name) { return false }
	if strings.HasPrefix(name, ".") { return false }
	return allowedTextExtensions[strings.ToLower(filepath.Ext(name))]
}

func openWorkspace(input string) (*os.Root, string, error) {
	registered, err := List()
	if err != nil { return nil, "", err }
	requested, err := canonicalDirectory(input)
	if err != nil { return nil, "", err }
	allowed := false
	for _, item := range registered { if item == requested { allowed = true; break } }
	if !allowed { return nil, "", errors.New("workspace is not registered; add it to the local allowlist first") }
	root, err := os.OpenRoot(requested)
	if err != nil { return nil, "", fmt.Errorf("open workspace safely: %w", err) }
	return root, requested, nil
}

func safeRelative(value string) (string, error) {
	if value == "" { return ".", nil }
	if filepath.IsAbs(value) || !filepath.IsLocal(value) {
		return "", errors.New("path must be relative to the registered workspace")
	}
	clean := filepath.Clean(value)
	if clean == ".." || strings.HasPrefix(clean, ".."+string(filepath.Separator)) {
		return "", errors.New("path escapes the registered workspace")
	}
	return clean, nil
}

// rejectSymlinkComponents rejects symlinks in every path component. os.Root
// additionally confines opens to the workspace even if a path is raced.
func rejectSymlinkComponents(root *os.Root, relative string) error {
	clean, err := safeRelative(relative)
	if err != nil { return err }
	if clean == "." { return nil }
	current := ""
	for _, part := range strings.Split(clean, string(filepath.Separator)) {
		if part == "" || part == "." { continue }
		if sensitiveName(part) { return errors.New("access to hidden or sensitive paths is blocked") }
		current = filepath.Join(current, part)
		info, err := root.Lstat(current)
		if err != nil { return fmt.Errorf("inspect workspace path: %w", err) }
		if info.Mode()&os.ModeSymlink != 0 { return errors.New("symbolic links are not accessible") }
	}
	return nil
}

func readDirectory(root *os.Root, directory string) ([]os.DirEntry, error) {\n\tfile, err := root.Open(directory)\n\tif err != nil { return nil, err }\n\tdefer file.Close()\n\treturn file.ReadDir(-1)\n}\n\nfunc Tree(workspacePath, relative string) (ProjectInfo, error) {
	root, canonical, err := openWorkspace(workspacePath)
	if err != nil { return ProjectInfo{}, err }
	defer root.Close()
	rel, err := safeRelative(relative)
	if err != nil { return ProjectInfo{}, err }
	if err := rejectSymlinkComponents(root, rel); err != nil { return ProjectInfo{}, err }
	info, err := root.Stat(rel)
	if err != nil { return ProjectInfo{}, fmt.Errorf("inspect directory: %w", err) }
	if !info.IsDir() { return ProjectInfo{}, errors.New("tree target must be a directory") }

	result := ProjectInfo{Root: canonical, Technologies: []string{}, Entries: []Entry{}}
	seen := 0
	tech := map[string]bool{}
	var walk func(string, int) error
	walk = func(dir string, depth int) error {
		if depth > maxTreeDepth { return nil }
		entries, err := readDirectory(root, dir)
		if err != nil { return fmt.Errorf("read directory %s: %w", dir, err) }
		for _, item := range entries {
			name := item.Name()
			if sensitiveName(name) || ignoredDirectories[name] { continue }
			if item.Type()&os.ModeSymlink != 0 { continue }
			relPath := name
			if dir != "." { relPath = filepath.Join(dir, name) }
			seen++
			if seen > maxTreeEntries { return nil }
			if item.IsDir() {
				result.Directories++
				result.Entries = append(result.Entries, Entry{Path: filepath.ToSlash(relPath), Kind: "directory"})
				if err := walk(relPath, depth+1); err != nil { return err }
				continue
			}
			if !item.Type().IsRegular() || !allowedTextFile(name) { continue }
			fileInfo, err := root.Stat(relPath)
			if err != nil || !fileInfo.Mode().IsRegular() { continue }
			result.Files++
			result.Entries = append(result.Entries, Entry{Path: filepath.ToSlash(relPath), Kind: "file", Size: fileInfo.Size()})
			switch name {
			case "package.json": tech["Node.js"] = true
			case "go.mod": tech["Go"] = true
			case "pyproject.toml", "requirements.txt": tech["Python"] = true
			case "Cargo.toml": tech["Rust"] = true
			case "composer.json": tech["PHP"] = true
			case "pom.xml", "build.gradle", "build.gradle.kts": tech["Java/JVM"] = true
			case "next.config.js", "next.config.ts", "next.config.mjs": tech["Next.js"] = true
			case "vite.config.ts", "vite.config.js": tech["Vite"] = true
			}
		}
		return nil
	}
	if err := walk(rel, 0); err != nil { return ProjectInfo{}, err }
	sort.Slice(result.Entries, func(i, j int) bool { return result.Entries[i].Path < result.Entries[j].Path })
	for item := range tech { result.Technologies = append(result.Technologies, item) }
	sort.Strings(result.Technologies)
	if seen > maxTreeEntries { result.Entries = append(result.Entries, Entry{Path: "...", Kind: "truncated"}) }
	return result, nil
}

func ReadFile(workspacePath, relative string) (string, error) {
	root, _, err := openWorkspace(workspacePath)
	if err != nil { return "", err }
	defer root.Close()
	rel, err := safeRelative(relative)
	if err != nil { return "", err }
	if rel == "." { return "", errors.New("a file path is required") }
	if err := rejectSymlinkComponents(root, rel); err != nil { return "", err }
	if !allowedTextFile(filepath.Base(rel)) { return "", errors.New("file type is not readable by the workspace explorer") }
	file, err := root.Open(rel)
	if err != nil { return "", fmt.Errorf("open workspace file: %w", err) }
	defer file.Close()
	info, err := file.Stat()
	if err != nil { return "", err }
	if !info.Mode().IsRegular() { return "", errors.New("only regular files can be read") }
	if info.Size() > maxReadBytes { return "", fmt.Errorf("file exceeds the %d-byte read limit", maxReadBytes) }
	data, err := io.ReadAll(io.LimitReader(file, maxReadBytes+1))
	if err != nil { return "", fmt.Errorf("read workspace file: %w", err) }
	if len(data) > maxReadBytes { return "", fmt.Errorf("file exceeds the %d-byte read limit", maxReadBytes) }
	for _, b := range data { if b == 0 { return "", errors.New("binary files are not readable") } }
	return string(data), nil
}

func Search(workspacePath, query string) ([]SearchMatch, error) {
	query = strings.TrimSpace(query)
	if len(query) < 2 || len(query) > 120 { return nil, errors.New("search query must be between 2 and 120 characters") }
	root, _, err := openWorkspace(workspacePath)
	if err != nil { return nil, err }
	defer root.Close()
	matches := []SearchMatch{}
	filesScanned, outputBytes := 0, 0
	lowerQuery := strings.ToLower(query)
	var walk func(string, int) error
	walk = func(dir string, depth int) error {
		if depth > maxTreeDepth || len(matches) >= maxSearchMatches || outputBytes >= maxSearchOutputBytes { return nil }
		entries, err := readDirectory(root, dir)
		if err != nil { return fmt.Errorf("read directory %s: %w", dir, err) }
		for _, item := range entries {
			if len(matches) >= maxSearchMatches || outputBytes >= maxSearchOutputBytes { break }
			name := item.Name()
			if sensitiveName(name) || ignoredDirectories[name] || item.Type()&os.ModeSymlink != 0 { continue }
			rel := name
			if dir != "." { rel = filepath.Join(dir, name) }
			if item.IsDir() {
				if err := walk(rel, depth+1); err != nil { return err }
				continue
			}
			if !item.Type().IsRegular() || !allowedTextFile(name) { continue }
			filesScanned++
			if filesScanned > maxSearchFiles { return nil }
			file, err := root.Open(rel)
			if err != nil { continue }
			info, statErr := file.Stat()
			if statErr != nil || !info.Mode().IsRegular() || info.Size() > maxReadBytes { file.Close(); continue }
			reader := bufio.NewScanner(io.LimitReader(file, maxReadBytes+1))
			reader.Buffer(make([]byte, 4096), maxReadBytes+1)
			lineNo := 0
			for reader.Scan() {
				lineNo++
				line := reader.Text()
				if strings.Contains(strings.ToLower(line), lowerQuery) {
					text := strings.TrimSpace(line)
					if len(text) > 500 { text = text[:500] }
					matches = append(matches, SearchMatch{Path: filepath.ToSlash(rel), Line: lineNo, Text: text})
					outputBytes += len(text)
					if len(matches) >= maxSearchMatches || outputBytes >= maxSearchOutputBytes { break }
				}
			}
			file.Close()
		}
		return nil
	}
	if err := walk(".", 0); err != nil { return nil, err }
	return matches, nil
}

// cleanDisplayPath keeps CLI output relative and normalizes separators.
func cleanDisplayPath(value string) string { return path.Clean(filepath.ToSlash(value)) }

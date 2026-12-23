package agentclient

import "testing"

func TestNewAcceptsSecureAndLocalDevelopmentURLs(t *testing.T) {
	for _, value := range []string{
		"https://datacenter.rikiiskandar.my.id",
		"http://localhost:3000",
		"http://127.0.0.1:3000",
		"http://[::1]:3000",
	} {
		if _, err := New(value); err != nil {
			t.Errorf("New(%q) returned unexpected error: %v", value, err)
		}
	}
}

func TestNewRejectsInsecureRemoteAndMalformedURLs(t *testing.T) {
	for _, value := range []string{
		"http://example.com",
		"ftp://localhost",
		"not-a-url",
		"https://user:password@example.com",
		"https://example.com/path",
		"https://example.com/?token=secret",
	} {
		if _, err := New(value); err == nil {
			t.Errorf("New(%q) should reject this URL", value)
		}
	}
}

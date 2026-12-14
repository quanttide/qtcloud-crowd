package main

import (
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"

	"github.com/quanttide/qtcloud-crowd-provider/internal/store"
)

// 存活检查免鉴权：FC 与 k8s 探活打这个路径，不能要求任何头。
func TestHealthz(t *testing.T) {
	srv := httptest.NewServer(newMux(store.NewLocal(), filepath.Join(t.TempDir(), "crowd.json")))
	defer srv.Close()

	resp, err := http.Get(srv.URL + "/healthz")
	if err != nil {
		t.Fatalf("GET /healthz: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		t.Fatalf("状态码 = %d，期望 200", resp.StatusCode)
	}
	body := make([]byte, 64)
	n, _ := resp.Body.Read(body)
	if got, want := string(body[:n]), `{"status":"ok"}`; got != want {
		t.Errorf("响应 = %q，期望 %q", got, want)
	}
}

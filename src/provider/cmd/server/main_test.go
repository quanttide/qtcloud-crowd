package main

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"

	"github.com/quanttide/qtcloud-crowd-provider/internal/partner"
	"github.com/quanttide/qtcloud-crowd-provider/internal/settlement"
	"github.com/quanttide/qtcloud-crowd-provider/internal/store"
	"github.com/quanttide/qtcloud-crowd-provider/internal/task"
)

// TestSmoke 冒烟测试：从空数据集起，走完整 REST API：
// 空库可读 → 各写一条 → 再次读取验证 → 落盘检查。
// 测试自己造数据，不依赖仓库内夹具，避免本地夹具与线上事实源漂移。
func TestSmoke(t *testing.T) {
	key := filepath.Join(t.TempDir(), "crowd.json")
	srv := httptest.NewServer(newMux(store.NewLocal(), key))
	t.Cleanup(srv.Close)

	// 1) 空库启动：三个视角都是空列表。
	if got := getList[task.Task](t, srv.URL+"/tasks"); len(got) != 0 {
		t.Fatalf("空库任务 want 0, got %d", len(got))
	}
	if got := getList[partner.Partner](t, srv.URL+"/partners"); len(got) != 0 {
		t.Fatalf("空库执行方 want 0, got %d", len(got))
	}
	if got := getList[settlement.Settlement](t, srv.URL+"/settlements"); len(got) != 0 {
		t.Fatalf("空库结算 want 0, got %d", len(got))
	}

	// 2) 各写一条：发布任务（带验收）/ 认证执行方 / 记一笔结算。
	putJSON(t, srv.URL+"/tasks", `{"slug":"t1","title":"整理会议纪要","description":"输出行动项","detail":{"business":"量潮课堂","status":"待认领","background":"会议纪要整理","content":["整理行动项"],"inputs":["会议记录"],"deliverable":"行动项清单","acceptance":["行动项含负责人与截止日"],"notes":[]},"status":"published"}`)
	putJSON(t, srv.URL+"/partners", `{"id":"p1","name":"张三","type":"agent","certified":true}`)
	postJSON(t, srv.URL+"/settlements", `{"id":"s1","task_id":"t1","partner_id":"p1","amount":200,"settled_at":"2026-12-20T10:00:00+08:00"}`)

	// 3) 再次读取验证写入生效。
	if got := getList[task.Task](t, srv.URL+"/tasks"); len(got) != 1 {
		t.Fatalf("写入后任务 want 1, got %d", len(got))
	}
	if got := getList[partner.Partner](t, srv.URL+"/partners"); len(got) != 1 {
		t.Fatalf("写入后执行方 want 1, got %d", len(got))
	}
	if got := getList[settlement.Settlement](t, srv.URL+"/settlements"); len(got) != 1 {
		t.Fatalf("写入后结算 want 1, got %d", len(got))
	}
	// 任务书契形与 published 过滤：课堂实践货架的数据源口径。
	tasks := getList[task.Task](t, srv.URL+"/tasks")
	if tasks[0].Slug != "t1" || tasks[0].Status != task.StatusPublished {
		t.Fatalf("任务不符: %+v", tasks[0])
	}
	if tasks[0].Detail.Business == "" || len(tasks[0].Detail.Acceptance) == 0 {
		t.Fatalf("任务缺任务书 detail: %+v", tasks[0])
	}
	if got := getList[task.Task](t, srv.URL+"/tasks?status=published"); len(got) != 1 {
		t.Fatalf("published 查询 want 1, got %d", len(got))
	}

	// 4) 数据已持久化到文件（原子写落盘）。
	raw, err := os.ReadFile(key)
	if err != nil {
		t.Fatalf("读取落盘文件: %v", err)
	}
	var ds store.Dataset
	if err := json.Unmarshal(raw, &ds); err != nil {
		t.Fatalf("落盘 JSON 解析: %v", err)
	}
	if len(ds.Tasks) != 1 || len(ds.Partners) != 1 || len(ds.Settlements) != 1 {
		t.Fatalf("落盘内容不一致: tasks=%d partners=%d settlements=%d", len(ds.Tasks), len(ds.Partners), len(ds.Settlements))
	}
	if _, err := os.Stat(key + ".tmp"); !os.IsNotExist(err) {
		t.Fatal("原子写后不应残留 .tmp 文件")
	}
}

func getList[T any](t *testing.T, url string) []T {
	t.Helper()
	resp, err := http.Get(url)
	if err != nil {
		t.Fatalf("GET %s: %v", url, err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("GET %s want 200, got %d: %s", url, resp.StatusCode, body)
	}
	var out []T
	if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
		t.Fatalf("decode %s: %v", url, err)
	}
	return out
}

func putJSON(t *testing.T, url, body string) {
	t.Helper()
	req(t, http.MethodPut, url, body, http.StatusOK)
}

func postJSON(t *testing.T, url, body string) {
	t.Helper()
	req(t, http.MethodPost, url, body, http.StatusOK)
}

func req(t *testing.T, method, url, body string, wantStatus int) {
	t.Helper()
	req, err := http.NewRequest(method, url, bytes.NewBufferString(body))
	if err != nil {
		t.Fatalf("new request: %v", err)
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatalf("%s %s: %v", method, url, err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != wantStatus {
		body, _ := io.ReadAll(resp.Body)
		t.Fatalf("%s %s want %d, got %d: %s", method, url, wantStatus, resp.StatusCode, body)
	}
}

// TestGetenvFallback 验证默认环境变量取值。
func TestGetenvFallback(t *testing.T) {
	if got := getenv("QTCLOUD_CROWD_ADDR_NOT_SET_12345", ":8080"); got != ":8080" {
		t.Fatalf("want :8080, got %s", got)
	}
}

package partner

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"

	"github.com/quanttide/qtcloud-crowd-provider/internal/store"
)

func newTestHandler(t *testing.T) http.Handler {
	t.Helper()
	key := filepath.Join(t.TempDir(), "crowd.json")
	return NewHandler(NewRepository(store.NewLocal(), key))
}

func doJSON(t *testing.T, h http.Handler, method, path, body string) *httptest.ResponseRecorder {
	t.Helper()
	var r io.Reader
	if body != "" {
		r = bytes.NewBufferString(body)
	}
	req := httptest.NewRequest(method, path, r)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec
}

func decodeList[T any](t *testing.T, rec *httptest.ResponseRecorder) []T {
	t.Helper()
	var out []T
	if err := json.Unmarshal(rec.Body.Bytes(), &out); err != nil {
		t.Fatalf("decode: %v", err)
	}
	return out
}

func TestPartnerCertifyFlow(t *testing.T) {
	h := newTestHandler(t)

	// 新增待认证执行方
	body := `{"id":"p1","name":"张三","type":"agent","certified":false}`
	if rec := doJSON(t, h, http.MethodPut, "/partners", body); rec.Code != http.StatusOK {
		t.Fatalf("PUT want 200, got %d: %s", rec.Code, rec.Body.String())
	}

	// 认证动作：certified 置 true
	body2 := `{"id":"p1","name":"张三","type":"agent","certified":true}`
	if rec := doJSON(t, h, http.MethodPut, "/partners", body2); rec.Code != http.StatusOK {
		t.Fatalf("PUT 认证 want 200, got %d", rec.Code)
	}

	got := decodeList[Partner](t, doJSON(t, h, http.MethodGet, "/partners", ""))
	if len(got) != 1 || !got[0].Certified {
		t.Fatalf("want 1 条已认证执行方，got %+v", got)
	}
}

func TestPartnerInvalidTypeRejected(t *testing.T) {
	h := newTestHandler(t)
	rec := doJSON(t, h, http.MethodPut, "/partners", `{"id":"p1","name":"张三","type":"mystery","certified":false}`)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("非法 type want 400, got %d", rec.Code)
	}
}

func TestPartnerMissingNameRejected(t *testing.T) {
	h := newTestHandler(t)
	rec := doJSON(t, h, http.MethodPut, "/partners", `{"id":"p1","type":"agent","certified":false}`)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("缺 name want 400, got %d", rec.Code)
	}
}

func TestPartnerListEmpty(t *testing.T) {
	h := newTestHandler(t)
	rec := doJSON(t, h, http.MethodGet, "/partners", "")
	if rec.Code != http.StatusOK {
		t.Fatalf("want 200, got %d", rec.Code)
	}
	if got := decodeList[Partner](t, rec); len(got) != 0 {
		t.Fatalf("want empty, got %+v", got)
	}
}

// newSeededHandler 用预置数据集构建执行方 handler（跨资源引用校验需要任务/结算）。
func newSeededHandler(t *testing.T, seed string) (http.Handler, string) {
	t.Helper()
	dir := t.TempDir()
	key := filepath.Join(dir, "crowd.json")
	st := store.NewLocal()
	if err := st.Put(t.Context(), key, []byte(seed)); err != nil {
		t.Fatalf("seed: %v", err)
	}
	return NewHandler(NewRepository(st, key)), key
}

// TestPartnerDetailGet 单执行方读取：命中 200，未知 404。
func TestPartnerDetailGet(t *testing.T) {
	h := newTestHandler(t)
	if rec := doJSON(t, h, http.MethodPut, "/partners", `{"id":"p1","name":"张三","type":"agent","certified":false}`); rec.Code != http.StatusOK {
		t.Fatalf("PUT want 200, got %d", rec.Code)
	}

	rec := doJSON(t, h, http.MethodGet, "/partners/p1", "")
	if rec.Code != http.StatusOK {
		t.Fatalf("GET 详情 want 200, got %d: %s", rec.Code, rec.Body.String())
	}
	var got Partner
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if got.ID != "p1" || got.Name != "张三" {
		t.Fatalf("详情不符: %+v", got)
	}

	if rec := doJSON(t, h, http.MethodGet, "/partners/nope", ""); rec.Code != http.StatusNotFound {
		t.Fatalf("未知执行方 want 404, got %d", rec.Code)
	}
}

// TestPartnerUpdatePartial 局部更新：只覆盖传入字段，未传字段保留。
func TestPartnerUpdatePartial(t *testing.T) {
	h := newTestHandler(t)
	if rec := doJSON(t, h, http.MethodPut, "/partners", `{"id":"p1","name":"张三","type":"agent","certified":false}`); rec.Code != http.StatusOK {
		t.Fatalf("PUT want 200, got %d", rec.Code)
	}

	rec := doJSON(t, h, http.MethodPut, "/partners/p1", `{"name":"张三丰"}`)
	if rec.Code != http.StatusOK {
		t.Fatalf("局部更新 want 200, got %d: %s", rec.Code, rec.Body.String())
	}
	var got Partner
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if got.Name != "张三丰" || got.Type != TypeAgent || got.Certified {
		t.Fatalf("更新结果不符: %+v", got)
	}
}

// TestPartnerUpdateRejectsBadPatch 非法局部更新：改 id / 未知字段 / 非法 type 都 400。
func TestPartnerUpdateRejectsBadPatch(t *testing.T) {
	h := newTestHandler(t)
	if rec := doJSON(t, h, http.MethodPut, "/partners", `{"id":"p1","name":"张三","type":"agent","certified":false}`); rec.Code != http.StatusOK {
		t.Fatalf("PUT want 200, got %d", rec.Code)
	}

	if rec := doJSON(t, h, http.MethodPut, "/partners/p1", `{"id":"p2"}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("改 id want 400, got %d", rec.Code)
	}
	if rec := doJSON(t, h, http.MethodPut, "/partners/p1", `{"phone":"123"}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("未知字段 want 400, got %d", rec.Code)
	}
	if rec := doJSON(t, h, http.MethodPut, "/partners/p1", `{"type":"mystery"}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("非法 type want 400, got %d", rec.Code)
	}
}

// TestPartnerDeleteGuards 删除：未被引用可删；被任务/结算引用默认 409，force 放行。
func TestPartnerDeleteGuards(t *testing.T) {
	seed := `{"tasks":[{"slug":"t1","partner_id":"p1"}],` +
		`"partners":[{"id":"p1","name":"张三","type":"agent","certified":true},{"id":"p2","name":"李四","type":"channel","certified":true}],` +
		`"settlements":[{"id":"s1","task_id":"t1","partner_id":"p1","amount":1,"settled_at":"2026-12-19T10:00:00+08:00"}]}`
	h, _ := newSeededHandler(t, seed)

	// p2 未被引用：直接删。
	rec := doJSON(t, h, http.MethodDelete, "/partners/p2", "")
	if rec.Code != http.StatusOK {
		t.Fatalf("未引用执行方 want 200, got %d: %s", rec.Code, rec.Body.String())
	}
	var deleted Partner
	if err := json.Unmarshal(rec.Body.Bytes(), &deleted); err != nil {
		t.Fatal(err)
	}
	if deleted.ID != "p2" {
		t.Fatalf("返回被删执行方不符: %+v", deleted)
	}

	// p1 被任务/结算引用：409。
	if rec := doJSON(t, h, http.MethodDelete, "/partners/p1", ""); rec.Code != http.StatusConflict {
		t.Fatalf("被引用 want 409, got %d", rec.Code)
	}
	// force：放行。
	if rec := doJSON(t, h, http.MethodDelete, "/partners/p1?force=1", ""); rec.Code != http.StatusOK {
		t.Fatalf("force 删除 want 200, got %d", rec.Code)
	}
	// 未知：404。
	if rec := doJSON(t, h, http.MethodDelete, "/partners/nope", ""); rec.Code != http.StatusNotFound {
		t.Fatalf("未知执行方 want 404, got %d", rec.Code)
	}

	got := decodeList[Partner](t, doJSON(t, h, http.MethodGet, "/partners", ""))
	if len(got) != 0 {
		t.Fatalf("删除后应无执行方, got %+v", got)
	}
}

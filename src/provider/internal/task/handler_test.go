package task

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

// newTestHandler 用本地文件存储 + 临时文件构建任务 handler。
func newTestHandler(t *testing.T) (http.Handler, string) {
	t.Helper()
	dir := t.TempDir()
	key := filepath.Join(dir, "data", "crowd.json")
	st := store.NewLocal()
	return NewHandler(NewRepository(st, key)), key
}

// taskBody 构造 qtclass 任务书契形的任务 JSON：slug / title / description / detail / status。
func taskBody(slug, title, status string, acceptance string) string {
	return `{"slug":"` + slug + `","title":"` + title + `","description":"摘要","detail":{"business":"量潮课堂","status":"待认领","background":"任务背景","content":["第一步"],"inputs":["输入"],"deliverable":"交付物","acceptance":` + acceptance + `,"notes":["备注"]},"status":"` + status + `"}`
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

func TestTaskListEmpty(t *testing.T) {
	h, _ := newTestHandler(t)
	rec := doJSON(t, h, http.MethodGet, "/tasks", "")
	if rec.Code != http.StatusOK {
		t.Fatalf("want 200, got %d", rec.Code)
	}
	if got := decodeList[Task](t, rec); len(got) != 0 {
		t.Fatalf("want empty, got %+v", got)
	}
}

// TestTaskListStatusFilter status 过滤：?status=published 只返回 published 任务；
// 不带 status 返回全部；非法 status 返回 400（前台 qtcrowd-provider 上架契约）。
func TestTaskListStatusFilter(t *testing.T) {
	h, _ := newTestHandler(t)
	putOK(t, h, taskBody("t1", "A", "published", `["达标"]`))
	putOK(t, h, taskBody("t2", "B", "reviewing", `["达标"]`))
	putOK(t, h, taskBody("t3", "C", "accepted", `["达标"]`))

	// ?status=published：只返回 published（上架契约：可上架任务）。
	rec := doJSON(t, h, http.MethodGet, "/tasks?status=published", "")
	if rec.Code != http.StatusOK {
		t.Fatalf("want 200, got %d", rec.Code)
	}
	got := decodeList[Task](t, rec)
	if len(got) != 1 || got[0].Slug != "t1" || got[0].Status != StatusPublished {
		t.Fatalf("status=published want 仅 t1(published), got %+v", got)
	}

	// 公开字段是 qtclass 任务书契形。
	if got[0].Title != "A" || got[0].Description != "摘要" || got[0].Detail.Business != "量潮课堂" || len(got[0].Detail.Acceptance) != 1 {
		t.Fatalf("任务契约字段不符: %+v", got[0])
	}

	// 不带 status：返回全部（3 条）。
	all := decodeList[Task](t, doJSON(t, h, http.MethodGet, "/tasks", ""))
	if len(all) != 3 {
		t.Fatalf("不带 status want 全部 3 条, got %d", len(all))
	}

	// 非法 status → 400。
	if rec := doJSON(t, h, http.MethodGet, "/tasks?status=bogus", ""); rec.Code != http.StatusBadRequest {
		t.Fatalf("非法 status want 400, got %d", rec.Code)
	}
}

func TestTaskUpsertAndOverwrite(t *testing.T) {
	h, _ := newTestHandler(t)

	if rec := doJSON(t, h, http.MethodPut, "/tasks", taskBody("t1", "撰写财报摘要", "pending", `["覆盖收入利润现金流"]`)); rec.Code != http.StatusOK {
		t.Fatalf("PUT 新增 want 200, got %d: %s", rec.Code, rec.Body.String())
	}

	// 同 slug 覆盖：status 改为 reviewing
	if rec := doJSON(t, h, http.MethodPut, "/tasks", taskBody("t1", "撰写财报摘要", "reviewing", `["覆盖收入利润现金流"]`)); rec.Code != http.StatusOK {
		t.Fatalf("PUT 覆盖 want 200, got %d: %s", rec.Code, rec.Body.String())
	}

	got := decodeList[Task](t, doJSON(t, h, http.MethodGet, "/tasks", ""))
	if len(got) != 1 {
		t.Fatalf("同 slug 覆盖后应只有 1 条，got %d", len(got))
	}
	if got[0].Status != StatusReviewing {
		t.Fatalf("status want reviewing, got %s", got[0].Status)
	}
}

func TestTaskPublishWithoutCriteriaRejected(t *testing.T) {
	// 失败路径：验收准则兜底——说不清验收不能发布（进入 reviewing / published）。
	h, _ := newTestHandler(t)
	rec := doJSON(t, h, http.MethodPut, "/tasks", taskBody("t1", "说不清的任务", "reviewing", `[]`))
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("want 400, got %d", rec.Code)
	}
}

func TestTaskMissingSlugRejected(t *testing.T) {
	h, _ := newTestHandler(t)
	rec := doJSON(t, h, http.MethodPut, "/tasks", `{"title":"no slug"}`)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("want 400, got %d", rec.Code)
	}
}

func TestTaskUpsertPreservesOtherResources(t *testing.T) {
	// 数据隔离：任务写回不能弄丢执行方/结算（共享数据集文档）。
	h, key := newTestHandler(t)
	seed := `{"tasks":[` + taskBody("t1", "A", "pending", `[]`) + `],"partners":[{"id":"p1","name":"张三","type":"agent","certified":true}],"settlements":[]}`
	if err := store.NewLocal().Put(t.Context(), key, []byte(seed)); err != nil {
		t.Fatalf("seed: %v", err)
	}

	rec := doJSON(t, h, http.MethodPut, "/tasks", taskBody("t2", "B", "pending", `[]`))
	if rec.Code != http.StatusOK {
		t.Fatalf("want 200, got %d", rec.Code)
	}

	data, err := store.NewLocal().Get(t.Context(), key)
	if err != nil {
		t.Fatalf("Get: %v", err)
	}
	var ds store.Dataset
	if err := json.Unmarshal(data, &ds); err != nil {
		t.Fatalf("unmarshal: %v", err)
	}
	if len(ds.Tasks) != 2 {
		t.Fatalf("tasks want 2, got %d", len(ds.Tasks))
	}
	if len(ds.Partners) != 1 {
		t.Fatalf("partners want 1, got %d", len(ds.Partners))
	}
}

// TestTaskStateMachineFlow 状态机流转：pending→reviewing→published→accepted（认领）→reviewing（交付）→done。
func TestTaskStateMachineFlow(t *testing.T) {
	h, _ := newTestHandler(t)
	steps := []struct {
		method string
		path   string
		body   string
		want   Status
	}{
		{http.MethodPut, "/tasks", taskBody("t1", "渠道推广任务", "pending", `["推广数据完整"]`), StatusPending},
		{http.MethodPut, "/tasks", taskBody("t1", "渠道推广任务", "reviewing", `["推广数据完整"]`), StatusReviewing},
		{http.MethodPut, "/tasks", taskBody("t1", "渠道推广任务", "published", `["推广数据完整"]`), StatusPublished},
		{http.MethodPost, "/tasks/t1/claim", `{"partner_id":"p1"}`, StatusAccepted},
		{http.MethodPost, "/tasks/t1/deliver", ``, StatusReviewing},
		{http.MethodPut, "/tasks", taskBody("t1", "渠道推广任务", "done", `["推广数据完整"]`), StatusDone},
	}
	for _, s := range steps {
		rec := doJSON(t, h, s.method, s.path, s.body)
		if rec.Code != http.StatusOK {
			t.Fatalf("%s %s want 200, got %d: %s", s.method, s.path, rec.Code, rec.Body.String())
		}
		var got Task
		if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
			t.Fatalf("decode: %v", err)
		}
		if got.Status != s.want {
			t.Fatalf("%s %s want status %s, got %s", s.method, s.path, s.want, got.Status)
		}
	}

	list := decodeList[Task](t, doJSON(t, h, http.MethodGet, "/tasks", ""))
	if len(list) != 1 || list[0].Status != StatusDone {
		t.Fatalf("最终状态 want done, got %+v", list)
	}
}

// TestTaskClaimWriteBack 写回 API——认领：成功（published→accepted）/ 未知任务 404 / 状态非法 400。
func TestTaskClaimWriteBack(t *testing.T) {
	h, _ := newTestHandler(t)
	putOK(t, h, taskBody("t1", "A", "published", `["达标"]`))
	putOK(t, h, taskBody("t2", "B", "reviewing", `["达标"]`))

	// 成功：published→accepted，partner_id 落库。
	rec := doJSON(t, h, http.MethodPost, "/tasks/t1/claim", `{"partner_id":"p1"}`)
	if rec.Code != http.StatusOK {
		t.Fatalf("claim 成功 want 200, got %d: %s", rec.Code, rec.Body.String())
	}
	var got Task
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if got.Status != StatusAccepted || got.PartnerID != "p1" {
		t.Fatalf("认领结果不符: %+v", got)
	}

	// 未知任务 → 404。
	if rec := doJSON(t, h, http.MethodPost, "/tasks/nope/claim", `{"partner_id":"p1"}`); rec.Code != http.StatusNotFound {
		t.Fatalf("未知任务 want 404, got %d", rec.Code)
	}
	// 状态非法（reviewing 不可认领）→ 400。
	if rec := doJSON(t, h, http.MethodPost, "/tasks/t2/claim", `{"partner_id":"p1"}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("非 published 认领 want 400, got %d", rec.Code)
	}
	// 缺 partner_id → 400。
	if rec := doJSON(t, h, http.MethodPost, "/tasks/t1/claim", `{}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("缺 partner_id want 400, got %d", rec.Code)
	}
}

// TestTaskDeliverWriteBack 写回 API——交付：成功（accepted→reviewing）/ 未知任务 404 / 状态非法 400。
func TestTaskDeliverWriteBack(t *testing.T) {
	h, _ := newTestHandler(t)
	putOK(t, h, taskBody("t1", "A", "published", `["达标"]`))
	putOK(t, h, taskBody("t2", "B", "reviewing", `["达标"]`))
	// 认领 t1 → accepted。
	if rec := doJSON(t, h, http.MethodPost, "/tasks/t1/claim", `{"partner_id":"p1"}`); rec.Code != http.StatusOK {
		t.Fatalf("预置认领 want 200, got %d", rec.Code)
	}

	// 成功：accepted→reviewing。
	rec := doJSON(t, h, http.MethodPost, "/tasks/t1/deliver", "")
	if rec.Code != http.StatusOK {
		t.Fatalf("deliver 成功 want 200, got %d: %s", rec.Code, rec.Body.String())
	}
	var got Task
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if got.Status != StatusReviewing {
		t.Fatalf("交付后 want reviewing, got %s", got.Status)
	}

	// 未知任务 → 404。
	if rec := doJSON(t, h, http.MethodPost, "/tasks/nope/deliver", ""); rec.Code != http.StatusNotFound {
		t.Fatalf("未知任务 want 404, got %d", rec.Code)
	}
	// 状态非法（reviewing 不可交付）→ 400。
	if rec := doJSON(t, h, http.MethodPost, "/tasks/t2/deliver", ""); rec.Code != http.StatusBadRequest {
		t.Fatalf("非 accepted 交付 want 400, got %d", rec.Code)
	}
}

func putOK(t *testing.T, h http.Handler, body string) {
	t.Helper()
	if rec := doJSON(t, h, http.MethodPut, "/tasks", body); rec.Code != http.StatusOK {
		t.Fatalf("PUT want 200, got %d: %s", rec.Code, rec.Body.String())
	}
}

// TestTaskDetailGet 单任务读取：命中 200，未知 404。
func TestTaskDetailGet(t *testing.T) {
	h, _ := newTestHandler(t)
	putOK(t, h, taskBody("t1", "A", "published", `["达标"]`))

	rec := doJSON(t, h, http.MethodGet, "/tasks/t1", "")
	if rec.Code != http.StatusOK {
		t.Fatalf("GET 详情 want 200, got %d: %s", rec.Code, rec.Body.String())
	}
	var got Task
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if got.Slug != "t1" || got.Title != "A" {
		t.Fatalf("详情不符: %+v", got)
	}

	if rec := doJSON(t, h, http.MethodGet, "/tasks/nope", ""); rec.Code != http.StatusNotFound {
		t.Fatalf("未知任务 want 404, got %d", rec.Code)
	}
}

// TestTaskUpdatePartial 局部更新：只覆盖传入字段，detail 按字段合并、数组整体替换，status 不变。
func TestTaskUpdatePartial(t *testing.T) {
	h, _ := newTestHandler(t)
	putOK(t, h, taskBody("t1", "A", "published", `["旧验收"]`))

	body := `{"title":"新标题","detail":{"acceptance":["新验收"]}}`
	rec := doJSON(t, h, http.MethodPut, "/tasks/t1", body)
	if rec.Code != http.StatusOK {
		t.Fatalf("局部更新 want 200, got %d: %s", rec.Code, rec.Body.String())
	}
	var got Task
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if got.Title != "新标题" {
		t.Fatalf("title 未更新: %+v", got)
	}
	if got.Status != StatusPublished {
		t.Fatalf("status 应保持不变, got %s", got.Status)
	}
	if got.Detail.Business != "量潮课堂" {
		t.Fatalf("detail 未传入的字段应保留, got %+v", got.Detail)
	}
	if len(got.Detail.Acceptance) != 1 || got.Detail.Acceptance[0] != "新验收" {
		t.Fatalf("acceptance 应整体替换, got %+v", got.Detail.Acceptance)
	}
}

// TestTaskUpdateRejectsBadPatch 非法局部更新：改 slug / 未知字段 / 空 body 都返回 400。
func TestTaskUpdateRejectsBadPatch(t *testing.T) {
	h, _ := newTestHandler(t)
	putOK(t, h, taskBody("t1", "A", "pending", `["达标"]`))

	if rec := doJSON(t, h, http.MethodPut, "/tasks/t1", `{"slug":"t9"}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("改 slug want 400, got %d", rec.Code)
	}
	if rec := doJSON(t, h, http.MethodPut, "/tasks/t1", `{"reward":1}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("未知字段 want 400, got %d", rec.Code)
	}
	if rec := doJSON(t, h, http.MethodPut, "/tasks/t1", `{}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("空 patch want 400, got %d", rec.Code)
	}
	// published 任务把验收清空 → 400（说不清验收不能上架）。
	if rec := doJSON(t, h, http.MethodPut, "/tasks/t1", `{"status":"published","detail":{"acceptance":[]}}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("published 无验收 want 400, got %d", rec.Code)
	}
	if rec := doJSON(t, h, http.MethodPut, "/tasks/t1", `{"detail":null}`); rec.Code != http.StatusBadRequest {
		t.Fatalf("detail=null want 400, got %d", rec.Code)
	}
}

// TestTaskDeleteGuards 删除：普通任务可删；已认领/已完成/已结算默认拒绝，force 放行。
func TestTaskDeleteGuards(t *testing.T) {
	h, key := newTestHandler(t)
	putOK(t, h, taskBody("pending-task", "P", "pending", `["达标"]`))
	putOK(t, h, taskBody("accepted-task", "A", "accepted", `["达标"]`))
	putOK(t, h, taskBody("done-task", "D", "done", `["达标"]`))
	putOK(t, h, taskBody("settled-task", "S", "done", `["达标"]`))

	// 预置一笔结算，引用 settled-task。
	seedSettlement(t, key, "s1", "settled-task", "p1")

	// 普通任务：直接删除。
	rec := doJSON(t, h, http.MethodDelete, "/tasks/pending-task", "")
	if rec.Code != http.StatusOK {
		t.Fatalf("普通任务 want 200, got %d: %s", rec.Code, rec.Body.String())
	}
	var deleted Task
	if err := json.Unmarshal(rec.Body.Bytes(), &deleted); err != nil {
		t.Fatal(err)
	}
	if deleted.Slug != "pending-task" {
		t.Fatalf("返回被删任务不符: %+v", deleted)
	}

	// 未知任务：404。
	if rec := doJSON(t, h, http.MethodDelete, "/tasks/nope", ""); rec.Code != http.StatusNotFound {
		t.Fatalf("未知任务 want 404, got %d", rec.Code)
	}
	// 已认领：409。
	if rec := doJSON(t, h, http.MethodDelete, "/tasks/accepted-task", ""); rec.Code != http.StatusConflict {
		t.Fatalf("已认领 want 409, got %d", rec.Code)
	}
	// 已完成：409。
	if rec := doJSON(t, h, http.MethodDelete, "/tasks/done-task", ""); rec.Code != http.StatusConflict {
		t.Fatalf("已完成 want 409, got %d", rec.Code)
	}
	// 已结算：409。
	if rec := doJSON(t, h, http.MethodDelete, "/tasks/settled-task", ""); rec.Code != http.StatusConflict {
		t.Fatalf("已结算 want 409, got %d", rec.Code)
	}
	// force：放行。
	for _, slug := range []string{"accepted-task", "done-task", "settled-task"} {
		if rec := doJSON(t, h, http.MethodDelete, "/tasks/"+slug+"?force=1", ""); rec.Code != http.StatusOK {
			t.Fatalf("%s force 删除 want 200, got %d: %s", slug, rec.Code, rec.Body.String())
		}
	}

	got := decodeList[Task](t, doJSON(t, h, http.MethodGet, "/tasks", ""))
	if len(got) != 0 {
		t.Fatalf("删除后应无任务, got %+v", got)
	}
}

// seedSettlement 往共享数据集里塞一笔结算（模拟任务已有账目引用）。
func seedSettlement(t *testing.T, key, id, taskID, partnerID string) {
	t.Helper()
	raw, err := store.NewLocal().Get(t.Context(), key)
	if err != nil {
		t.Fatalf("seed read: %v", err)
	}
	var ds store.Dataset
	if err := json.Unmarshal(raw, &ds); err != nil {
		t.Fatalf("seed unmarshal: %v", err)
	}
	body := `{"id":"` + id + `","task_id":"` + taskID + `","partner_id":"` + partnerID + `","amount":100,"settled_at":"2026-12-19T10:00:00+08:00"}`
	ds.Settlements = append(ds.Settlements, json.RawMessage(body))
	if err := ds.Save(t.Context(), store.NewLocal(), key); err != nil {
		t.Fatalf("seed save: %v", err)
	}
}

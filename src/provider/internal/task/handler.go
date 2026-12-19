package task

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"

	"github.com/quanttide/qtcloud-crowd-provider/internal/store"
)

// Handler 暴露任务 REST API：
//
//	GET    /tasks                任务列表（?status=published 供前台拉取上架）
//	PUT    /tasks                保存单个任务（slug 相同则覆盖；status 走状态机）
//	GET    /tasks/{slug}         读取单个任务
//	PUT    /tasks/{slug}         局部更新单个任务（只传要改的字段；detail 按字段合并、数组整体替换）
//	DELETE /tasks/{slug}         删除单个任务（?force=1 跳过状态与结算守卫）
//	POST   /tasks/{slug}/claim   写回 API：认领（published→accepted，body: partner_id）
//	POST   /tasks/{slug}/deliver 写回 API：交付（accepted→reviewing）
type Handler struct {
	repo *Repository
}

// NewHandler 创建任务 HTTP handler。
func NewHandler(repo *Repository) http.Handler {
	return &Handler{repo: repo}
}

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	switch {
	case r.Method == http.MethodGet && r.URL.Path == "/tasks":
		h.list(w, r)
	case r.Method == http.MethodPut && r.URL.Path == "/tasks":
		h.upsert(w, r)
	case r.Method == http.MethodPost && strings.HasPrefix(r.URL.Path, "/tasks/"):
		h.writeBack(w, r)
	default:
		if r.URL.Path == "/tasks" {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		slug, ok := parseDetailPath(r.URL.Path)
		if !ok {
			http.Error(w, "not found", http.StatusNotFound)
			return
		}
		switch r.Method {
		case http.MethodGet:
			h.detail(w, r, slug)
		case http.MethodPut:
			h.update(w, r, slug)
		case http.MethodDelete:
			h.remove(w, r, slug)
		default:
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		}
	}
}

// list 返回任务列表；支持 ?status= 过滤（如 ?status=published——前台 qtcrowd-provider
// 上架时拉取可上架任务）。status 为空返回全部；非法 status 返回 400。
func (h *Handler) list(w http.ResponseWriter, r *http.Request) {
	status := Status(r.URL.Query().Get("status"))
	if status != "" && !isValidStatus(status) {
		http.Error(w, "invalid status: "+string(status), http.StatusBadRequest)
		return
	}

	tasks, err := h.repo.List(r.Context())
	if err != nil {
		log.Printf("task list: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	if status != "" {
		filtered := make([]Task, 0, len(tasks))
		for _, t := range tasks {
			if t.Status == status {
				filtered = append(filtered, t)
			}
		}
		tasks = filtered
	}
	writeJSON(w, http.StatusOK, tasks)
}

// isValidStatus 判断是否为已知任务状态（pending/reviewing/published/accepted/done）。
func isValidStatus(s Status) bool {
	switch s {
	case StatusPending, StatusReviewing, StatusPublished, StatusAccepted, StatusDone:
		return true
	default:
		return false
	}
}

func (h *Handler) upsert(w http.ResponseWriter, r *http.Request) {
	var t Task
	if err := json.NewDecoder(r.Body).Decode(&t); err != nil {
		http.Error(w, "invalid json body", http.StatusBadRequest)
		return
	}
	if err := validateTask(t); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	if err := h.repo.Upsert(r.Context(), t); err != nil {
		log.Printf("task upsert: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, t)
}

// detail 读取单个任务；不存在 404。
func (h *Handler) detail(w http.ResponseWriter, r *http.Request, slug string) {
	t, err := h.repo.Get(r.Context(), slug)
	if err != nil {
		if errors.Is(err, store.ErrNotFound) {
			http.Error(w, "task not found", http.StatusNotFound)
			return
		}
		log.Printf("task get: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, t)
}

// update 局部更新：只覆盖请求体里出现的字段。
// detail 按字段合并（数组整体替换），其余顶层字段整体替换；slug 不允许改。
func (h *Handler) update(w http.ResponseWriter, r *http.Request, slug string) {
	cur, err := h.repo.Get(r.Context(), slug)
	if err != nil {
		if errors.Is(err, store.ErrNotFound) {
			http.Error(w, "task not found", http.StatusNotFound)
			return
		}
		log.Printf("task get: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	patch, err := decodePatch(r.Body)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}

	fields, err := taskFields(cur)
	if err != nil {
		log.Printf("task encode: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	for key, value := range patch {
		switch key {
		case "slug":
			var next string
			if err := json.Unmarshal(value, &next); err != nil {
				http.Error(w, "invalid slug", http.StatusBadRequest)
				return
			}
			if next != slug {
				http.Error(w, "slug cannot be changed", http.StatusBadRequest)
				return
			}
		case "title", "description", "tags", "partner_id", "status":
			fields[key] = value
		case "detail":
			merged, err := mergeDetail(fields["detail"], value)
			if err != nil {
				http.Error(w, err.Error(), http.StatusBadRequest)
				return
			}
			fields["detail"] = merged
		default:
			http.Error(w, "unknown field: "+key, http.StatusBadRequest)
			return
		}
	}

	updated, err := decodeTask(fields)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if err := validateTask(updated); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if err := h.repo.Upsert(r.Context(), updated); err != nil {
		log.Printf("task update: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

// remove 删除任务；默认拒绝已认领/已完成/已结算的任务，?force=1 才放行。
func (h *Handler) remove(w http.ResponseWriter, r *http.Request, slug string) {
	force := isForce(r)
	t, err := h.repo.Delete(r.Context(), slug, force)
	switch {
	case err == nil:
		writeJSON(w, http.StatusOK, t)
	case errors.Is(err, store.ErrNotFound):
		http.Error(w, "task not found", http.StatusNotFound)
	case errors.Is(err, ErrTaskInProgress), errors.Is(err, ErrTaskDone), errors.Is(err, ErrTaskSettled):
		http.Error(w, err.Error()+"（可加 ?force=1 强制删除）", http.StatusConflict)
	default:
		log.Printf("task delete: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
	}
}

// writeBack 处理前台写回：POST /tasks/{id}/claim 与 /deliver。
// 前台（qtcrowd）依赖后台做写操作，本 API 是唯一入口。
func (h *Handler) writeBack(w http.ResponseWriter, r *http.Request) {
	id, action, ok := parseWriteBackPath(r.URL.Path)
	if !ok {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}
	switch action {
	case "claim":
		h.claim(w, r, id)
	case "deliver":
		h.deliver(w, r, id)
	default:
		http.Error(w, "not found", http.StatusNotFound)
	}
}

// claim 认领：published→accepted，body 带 partner_id。
func (h *Handler) claim(w http.ResponseWriter, r *http.Request, id string) {
	t, ok := h.getForWriteBack(w, r, id)
	if !ok {
		return
	}
	if t.Status != StatusPublished {
		http.Error(w, "task not published: only published tasks can be claimed", http.StatusBadRequest)
		return
	}
	var body struct {
		PartnerID string `json:"partner_id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "invalid json body", http.StatusBadRequest)
		return
	}
	if body.PartnerID == "" {
		http.Error(w, "partner_id required", http.StatusBadRequest)
		return
	}

	t.Status = StatusAccepted
	t.PartnerID = body.PartnerID
	if err := h.repo.Upsert(r.Context(), t); err != nil {
		log.Printf("task claim upsert: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, t)
}

// deliver 交付：accepted→reviewing（待验收）。
func (h *Handler) deliver(w http.ResponseWriter, r *http.Request, id string) {
	t, ok := h.getForWriteBack(w, r, id)
	if !ok {
		return
	}
	if t.Status != StatusAccepted {
		http.Error(w, "task not accepted: only accepted tasks can deliver", http.StatusBadRequest)
		return
	}

	t.Status = StatusReviewing
	if err := h.repo.Upsert(r.Context(), t); err != nil {
		log.Printf("task deliver upsert: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, t)
}

// getForWriteBack 读取写回目标任务：未知任务 404，读失败 500。
func (h *Handler) getForWriteBack(w http.ResponseWriter, r *http.Request, id string) (Task, bool) {
	t, err := h.repo.Get(r.Context(), id)
	if err != nil {
		if errors.Is(err, store.ErrNotFound) {
			http.Error(w, "task not found", http.StatusNotFound)
			return Task{}, false
		}
		log.Printf("task get: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return Task{}, false
	}
	return t, true
}

// parseWriteBackPath 解析 POST /tasks/{id}/{action}，返回 id 与动作。
func parseWriteBackPath(path string) (id, action string, ok bool) {
	rest := strings.TrimPrefix(path, "/tasks/")
	i := strings.LastIndex(rest, "/")
	if i <= 0 || i == len(rest)-1 {
		return "", "", false
	}
	return rest[:i], rest[i+1:], true
}

// parseDetailPath 解析 /tasks/{slug}；带子路径（claim/deliver）或空 slug 时不算详情路径。
func parseDetailPath(path string) (slug string, ok bool) {
	rest, found := strings.CutPrefix(path, "/tasks/")
	if !found || rest == "" || strings.Contains(rest, "/") {
		return "", false
	}
	return rest, true
}

// validateTask 模型层写入校验：slug 必填、状态合法、进 reviewing/published 必须说得清验收。
func validateTask(t Task) error {
	if strings.TrimSpace(t.Slug) == "" {
		return errors.New("task slug required")
	}
	if !isValidStatus(t.Status) {
		return fmt.Errorf("invalid status: %s", t.Status)
	}
	if (t.Status == StatusReviewing || t.Status == StatusPublished) && !t.CanPublish() {
		return errors.New("acceptance criteria required")
	}
	return nil
}

// decodePatch 读取局部更新体：必须是 JSON 对象，且不能为空。
func decodePatch(body io.Reader) (map[string]json.RawMessage, error) {
	var patch map[string]json.RawMessage
	if err := json.NewDecoder(body).Decode(&patch); err != nil {
		return nil, errors.New("invalid json body")
	}
	if len(patch) == 0 {
		return nil, errors.New("empty patch: 至少传一个要改的字段")
	}
	return patch, nil
}

// taskFields 把现有任务转成可合并的字段表。
func taskFields(t Task) (map[string]json.RawMessage, error) {
	raw, err := json.Marshal(t)
	if err != nil {
		return nil, err
	}
	var fields map[string]json.RawMessage
	if err := json.Unmarshal(raw, &fields); err != nil {
		return nil, err
	}
	return fields, nil
}

// mergeDetail 合并 detail：patch 里的每个键覆盖现有值，数组整体替换。
func mergeDetail(cur, patch json.RawMessage) (json.RawMessage, error) {
	current := map[string]json.RawMessage{}
	if len(cur) > 0 {
		if err := json.Unmarshal(cur, &current); err != nil {
			return nil, errors.New("existing detail is not an object")
		}
	}
	var changes map[string]json.RawMessage
	if err := json.Unmarshal(patch, &changes); err != nil || changes == nil {
		return nil, errors.New("detail must be a json object")
	}
	for key, value := range changes {
		current[key] = value
	}
	return json.Marshal(current)
}

// decodeTask 把合并后的字段表还原为任务模型。
func decodeTask(fields map[string]json.RawMessage) (Task, error) {
	raw, err := json.Marshal(fields)
	if err != nil {
		return Task{}, err
	}
	var t Task
	if err := json.Unmarshal(raw, &t); err != nil {
		return Task{}, errors.New("invalid task fields")
	}
	return t, nil
}

// isForce 判断是否带强制参数（force=1/true）。
func isForce(r *http.Request) bool {
	value := r.URL.Query().Get("force")
	return value == "1" || value == "true"
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("write json: %v", err)
	}
}

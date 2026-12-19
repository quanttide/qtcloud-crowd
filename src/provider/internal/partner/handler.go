package partner

import (
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"strings"

	"github.com/quanttide/qtcloud-crowd-provider/internal/store"
)

// Handler 暴露执行方 REST API：
//
//	GET    /partners       执行方名单
//	PUT    /partners       保存单个执行方（含认证动作：certified=true）
//	GET    /partners/{id}  读取单个执行方
//	PUT    /partners/{id}  局部更新单个执行方（只传要改的字段）
//	DELETE /partners/{id}  删除单个执行方（?force=1 跳过引用守卫）
type Handler struct {
	repo *Repository
}

// NewHandler 创建执行方 HTTP handler。
func NewHandler(repo *Repository) http.Handler {
	return &Handler{repo: repo}
}

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	switch {
	case r.Method == http.MethodGet && r.URL.Path == "/partners":
		h.list(w, r)
	case r.Method == http.MethodPut && r.URL.Path == "/partners":
		h.upsert(w, r)
	default:
		if r.URL.Path == "/partners" {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		id, ok := parseDetailPath(r.URL.Path)
		if !ok {
			http.Error(w, "not found", http.StatusNotFound)
			return
		}
		switch r.Method {
		case http.MethodGet:
			h.detail(w, r, id)
		case http.MethodPut:
			h.update(w, r, id)
		case http.MethodDelete:
			h.remove(w, r, id)
		default:
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		}
	}
}

func (h *Handler) list(w http.ResponseWriter, r *http.Request) {
	partners, err := h.repo.List(r.Context())
	if err != nil {
		log.Printf("partner list: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, partners)
}

func (h *Handler) upsert(w http.ResponseWriter, r *http.Request) {
	var p Partner
	if err := json.NewDecoder(r.Body).Decode(&p); err != nil {
		http.Error(w, "invalid json body", http.StatusBadRequest)
		return
	}
	if err := validatePartner(p); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if err := h.repo.Upsert(r.Context(), p); err != nil {
		log.Printf("partner upsert: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, p)
}

// detail 读取单个执行方；不存在 404。
func (h *Handler) detail(w http.ResponseWriter, r *http.Request, id string) {
	p, err := h.repo.Get(r.Context(), id)
	if err != nil {
		if errors.Is(err, store.ErrNotFound) {
			http.Error(w, "partner not found", http.StatusNotFound)
			return
		}
		log.Printf("partner get: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, p)
}

// update 局部更新：只覆盖请求体里出现的字段；id 不允许改。
func (h *Handler) update(w http.ResponseWriter, r *http.Request, id string) {
	cur, err := h.repo.Get(r.Context(), id)
	if err != nil {
		if errors.Is(err, store.ErrNotFound) {
			http.Error(w, "partner not found", http.StatusNotFound)
			return
		}
		log.Printf("partner get: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}

	patch, err := decodePatch(r.Body)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	fields, err := partnerFields(cur)
	if err != nil {
		log.Printf("partner encode: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	for key, value := range patch {
		switch key {
		case "id":
			var next string
			if err := json.Unmarshal(value, &next); err != nil {
				http.Error(w, "invalid id", http.StatusBadRequest)
				return
			}
			if next != id {
				http.Error(w, "id cannot be changed", http.StatusBadRequest)
				return
			}
		case "name", "type", "certified":
			fields[key] = value
		default:
			http.Error(w, "unknown field: "+key, http.StatusBadRequest)
			return
		}
	}

	updated, err := decodePartner(fields)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if err := validatePartner(updated); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if err := h.repo.Upsert(r.Context(), updated); err != nil {
		log.Printf("partner update: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, updated)
}

// remove 删除执行方；默认拒绝仍被任务或结算引用的执行方，?force=1 才放行。
func (h *Handler) remove(w http.ResponseWriter, r *http.Request, id string) {
	force := isForce(r)
	p, err := h.repo.Delete(r.Context(), id, force)
	switch {
	case err == nil:
		writeJSON(w, http.StatusOK, p)
	case errors.Is(err, store.ErrNotFound):
		http.Error(w, "partner not found", http.StatusNotFound)
	case errors.Is(err, ErrPartnerReferenced):
		http.Error(w, err.Error()+"（可加 ?force=1 强制删除）", http.StatusConflict)
	default:
		log.Printf("partner delete: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
	}
}

// validatePartner 模型层校验：id / name 必填，type 必须是 channel/agent/training。
func validatePartner(p Partner) error {
	if p.ID == "" || p.Name == "" {
		return errors.New("partner id and name required")
	}
	if !validType(p.Type) {
		return errors.New("partner type must be channel/agent/training")
	}
	return nil
}

func validType(t Type) bool {
	switch t {
	case TypeChannel, TypeAgent, TypeTraining:
		return true
	default:
		return false
	}
}

// parseDetailPath 解析 /partners/{id}；空 id 或带子路径时不算详情路径。
func parseDetailPath(path string) (id string, ok bool) {
	rest, found := strings.CutPrefix(path, "/partners/")
	if !found || rest == "" || strings.Contains(rest, "/") {
		return "", false
	}
	return rest, true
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

// partnerFields 把现有执行方转成可合并的字段表。
func partnerFields(p Partner) (map[string]json.RawMessage, error) {
	raw, err := json.Marshal(p)
	if err != nil {
		return nil, err
	}
	var fields map[string]json.RawMessage
	if err := json.Unmarshal(raw, &fields); err != nil {
		return nil, err
	}
	return fields, nil
}

// decodePartner 把合并后的字段表还原为执行方模型。
func decodePartner(fields map[string]json.RawMessage) (Partner, error) {
	raw, err := json.Marshal(fields)
	if err != nil {
		return Partner{}, err
	}
	var p Partner
	if err := json.Unmarshal(raw, &p); err != nil {
		return Partner{}, errors.New("invalid partner fields")
	}
	return p, nil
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

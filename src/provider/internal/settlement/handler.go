package settlement

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strings"

	"github.com/quanttide/qtcloud-crowd-provider/internal/store"
)

// Handler 暴露结算 REST API：
//
//	GET    /settlements       结算台账
//	POST   /settlements       验收通过记一笔
//	GET    /settlements/{id}  读取单笔结算
//	DELETE /settlements/{id}  删除单笔结算（账本更正：记错删了重记）
//
// 没有 update：结算不可改数，只能删了重记。
type Handler struct {
	repo *Repository
}

// NewHandler 创建结算 HTTP handler。
func NewHandler(repo *Repository) http.Handler {
	return &Handler{repo: repo}
}

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	switch {
	case r.Method == http.MethodGet && r.URL.Path == "/settlements":
		h.list(w, r)
	case r.Method == http.MethodPost && r.URL.Path == "/settlements":
		h.create(w, r)
	default:
		if r.URL.Path == "/settlements" {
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
		case http.MethodDelete:
			h.remove(w, r, id)
		default:
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		}
	}
}

func (h *Handler) list(w http.ResponseWriter, r *http.Request) {
	items, err := h.repo.List(r.Context())
	if err != nil {
		log.Printf("settlement list: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, items)
}

func (h *Handler) create(w http.ResponseWriter, r *http.Request) {
	var s Settlement
	if err := json.NewDecoder(r.Body).Decode(&s); err != nil {
		http.Error(w, "invalid json body", http.StatusBadRequest)
		return
	}
	if s.ID == "" || s.TaskID == "" || s.PartnerID == "" {
		http.Error(w, "id, task_id and partner_id required", http.StatusBadRequest)
		return
	}
	if s.Amount <= 0 {
		http.Error(w, "amount must be positive", http.StatusBadRequest)
		return
	}
	if err := h.repo.Create(r.Context(), s); err != nil {
		log.Printf("settlement create: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, s)
}

// detail 读取单笔结算；不存在 404。
func (h *Handler) detail(w http.ResponseWriter, r *http.Request, id string) {
	s, err := h.repo.Get(r.Context(), id)
	if err != nil {
		if errors.Is(err, store.ErrNotFound) {
			http.Error(w, "settlement not found", http.StatusNotFound)
			return
		}
		log.Printf("settlement get: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, s)
}

// remove 删除单笔结算并返回被删记录；不存在 404。
func (h *Handler) remove(w http.ResponseWriter, r *http.Request, id string) {
	s, err := h.repo.Delete(r.Context(), id)
	if err != nil {
		if errors.Is(err, store.ErrNotFound) {
			http.Error(w, "settlement not found", http.StatusNotFound)
			return
		}
		log.Printf("settlement delete: %v", err)
		http.Error(w, "internal error", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, s)
}

// parseDetailPath 解析 /settlements/{id}；空 id 或带子路径时不算详情路径。
func parseDetailPath(path string) (id string, ok bool) {
	rest, found := strings.CutPrefix(path, "/settlements/")
	if !found || rest == "" || strings.Contains(rest, "/") {
		return "", false
	}
	return rest, true
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("write json: %v", err)
	}
}

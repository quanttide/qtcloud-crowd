package partner

import (
	"context"
	"encoding/json"
	"errors"

	"github.com/quanttide/qtcloud-crowd-provider/internal/store"
)

// ErrPartnerReferenced 表示执行方仍被任务或结算引用；默认拒绝删除，force 才放行。
var ErrPartnerReferenced = errors.New("partner: 仍被任务或结算引用")

// Repository 是执行方仓储：从数据集文档中读写执行方。
type Repository struct {
	st  store.Store
	key string
}

// NewRepository 创建执行方仓储。
func NewRepository(st store.Store, key string) *Repository {
	return &Repository{st: st, key: key}
}

// List 返回全部执行方（不存在时为空切片）。
func (r *Repository) List(ctx context.Context) ([]Partner, error) {
	ds, err := store.Load(ctx, r.st, r.key)
	if err != nil {
		return nil, err
	}
	partners := make([]Partner, 0, len(ds.Partners))
	for _, raw := range ds.Partners {
		var p Partner
		if err := json.Unmarshal(raw, &p); err != nil {
			return nil, err
		}
		partners = append(partners, p)
	}
	return partners, nil
}

// Get 按 id 读取执行方；不存在时返回 store.ErrNotFound。
func (r *Repository) Get(ctx context.Context, id string) (Partner, error) {
	ds, err := store.Load(ctx, r.st, r.key)
	if err != nil {
		return Partner{}, err
	}
	for _, raw := range ds.Partners {
		var p Partner
		if err := json.Unmarshal(raw, &p); err != nil {
			return Partner{}, err
		}
		if p.ID == id {
			return p, nil
		}
	}
	return Partner{}, store.ErrNotFound
}

// Upsert 保存执行方：同 id 覆盖，否则追加。
func (r *Repository) Upsert(ctx context.Context, p Partner) error {
	ds, err := store.Load(ctx, r.st, r.key)
	if err != nil {
		return err
	}
	raw, err := json.Marshal(p)
	if err != nil {
		return err
	}
	for i, existing := range ds.Partners {
		var cur Partner
		if err := json.Unmarshal(existing, &cur); err != nil {
			return err
		}
		if cur.ID == p.ID {
			ds.Partners[i] = raw
			return ds.Save(ctx, r.st, r.key)
		}
	}
	ds.Partners = append(ds.Partners, raw)
	return ds.Save(ctx, r.st, r.key)
}

// Delete 删除执行方并返回被删对象。默认拒绝仍被任务认领或结算引用的执行方，
// force=true 时跳过守卫（运维清理用）。
func (r *Repository) Delete(ctx context.Context, id string, force bool) (Partner, error) {
	ds, err := store.Load(ctx, r.st, r.key)
	if err != nil {
		return Partner{}, err
	}
	for i, raw := range ds.Partners {
		var p Partner
		if err := json.Unmarshal(raw, &p); err != nil {
			return Partner{}, err
		}
		if p.ID != id {
			continue
		}
		if !force {
			referenced, err := partnerReferenced(ds, id)
			if err != nil {
				return Partner{}, err
			}
			if referenced {
				return Partner{}, ErrPartnerReferenced
			}
		}
		ds.Partners = append(ds.Partners[:i], ds.Partners[i+1:]...)
		if err := ds.Save(ctx, r.st, r.key); err != nil {
			return Partner{}, err
		}
		return p, nil
	}
	return Partner{}, store.ErrNotFound
}

// partnerReferenced 判断执行方是否仍被任务（认领方）或结算引用。
func partnerReferenced(ds *store.Dataset, id string) (bool, error) {
	for _, raw := range ds.Tasks {
		var t struct {
			PartnerID string `json:"partner_id"`
		}
		if err := json.Unmarshal(raw, &t); err != nil {
			return false, err
		}
		if t.PartnerID == id {
			return true, nil
		}
	}
	for _, raw := range ds.Settlements {
		var s struct {
			PartnerID string `json:"partner_id"`
		}
		if err := json.Unmarshal(raw, &s); err != nil {
			return false, err
		}
		if s.PartnerID == id {
			return true, nil
		}
	}
	return false, nil
}

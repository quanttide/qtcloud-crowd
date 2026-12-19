package task

import (
	"context"
	"encoding/json"
	"errors"

	"github.com/quanttide/qtcloud-crowd-provider/internal/store"
)

// 删除守卫：默认拒绝，只有显式 force 才放行。
var (
	ErrTaskInProgress = errors.New("task: 已认领的任务不可删除")
	ErrTaskDone       = errors.New("task: 已完成的任务不可删除")
	ErrTaskSettled    = errors.New("task: 已有结算记录的任务不可删除")
)

// Repository 是任务仓储：从数据集文档中读写任务。
type Repository struct {
	st  store.Store
	key string
}

// NewRepository 创建任务仓储。
func NewRepository(st store.Store, key string) *Repository {
	return &Repository{st: st, key: key}
}

// List 返回全部任务（不存在时为空切片）。
func (r *Repository) List(ctx context.Context) ([]Task, error) {
	ds, err := store.Load(ctx, r.st, r.key)
	if err != nil {
		return nil, err
	}
	tasks := make([]Task, 0, len(ds.Tasks))
	for _, raw := range ds.Tasks {
		var t Task
		if err := json.Unmarshal(raw, &t); err != nil {
			return nil, err
		}
		tasks = append(tasks, t)
	}
	return tasks, nil
}

// Get 按 slug 读取任务；不存在时返回 store.ErrNotFound。
func (r *Repository) Get(ctx context.Context, slug string) (Task, error) {
	ds, err := store.Load(ctx, r.st, r.key)
	if err != nil {
		return Task{}, err
	}
	for _, raw := range ds.Tasks {
		var t Task
		if err := json.Unmarshal(raw, &t); err != nil {
			return Task{}, err
		}
		if t.Slug == slug {
			return t, nil
		}
	}
	return Task{}, store.ErrNotFound
}

// Upsert 保存任务：同 slug 覆盖，否则追加。
func (r *Repository) Upsert(ctx context.Context, t Task) error {
	ds, err := store.Load(ctx, r.st, r.key)
	if err != nil {
		return err
	}
	raw, err := json.Marshal(t)
	if err != nil {
		return err
	}
	for i, existing := range ds.Tasks {
		var cur Task
		if err := json.Unmarshal(existing, &cur); err != nil {
			return err
		}
		if cur.Slug == t.Slug {
			ds.Tasks[i] = raw
			return ds.Save(ctx, r.st, r.key)
		}
	}
	ds.Tasks = append(ds.Tasks, raw)
	return ds.Save(ctx, r.st, r.key)
}

// Delete 删除任务并返回被删对象。守卫：
//   - 已认领（accepted）不可删——执行方正在做，删掉等于吞掉人家的活；
//   - 已有结算的任务不可删——账目要对得上；
//   - 已完成（done）不可删——保留验收证据。
//
// force=true 时跳过以上守卫（运维清理用），由调用方承担后果。
func (r *Repository) Delete(ctx context.Context, slug string, force bool) (Task, error) {
	ds, err := store.Load(ctx, r.st, r.key)
	if err != nil {
		return Task{}, err
	}
	for i, raw := range ds.Tasks {
		var t Task
		if err := json.Unmarshal(raw, &t); err != nil {
			return Task{}, err
		}
		if t.Slug != slug {
			continue
		}
		if !force {
			if t.Status == StatusAccepted {
				return Task{}, ErrTaskInProgress
			}
			settled, err := hasSettlement(ds, slug)
			if err != nil {
				return Task{}, err
			}
			if settled {
				return Task{}, ErrTaskSettled
			}
			if t.Status == StatusDone {
				return Task{}, ErrTaskDone
			}
		}
		ds.Tasks = append(ds.Tasks[:i], ds.Tasks[i+1:]...)
		if err := ds.Save(ctx, r.st, r.key); err != nil {
			return Task{}, err
		}
		return t, nil
	}
	return Task{}, store.ErrNotFound
}

// hasSettlement 判断任务是否已有结算记录（账目引用校验）。
func hasSettlement(ds *store.Dataset, slug string) (bool, error) {
	for _, raw := range ds.Settlements {
		var s struct {
			TaskID string `json:"task_id"`
		}
		if err := json.Unmarshal(raw, &s); err != nil {
			return false, err
		}
		if s.TaskID == slug {
			return true, nil
		}
	}
	return false, nil
}

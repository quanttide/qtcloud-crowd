// Package task 实现"事：任务审核"——任务模型、仓储与 HTTP API。
//
// 任务契约以 qtclass 任务书为准：slug 标识、description 摘要、detail 结构化任务书；
// 众包侧只额外维护审核/认领生命周期 status 以及库存标签 tags。
package task

import "strings"

// Status 是任务状态（pending → reviewing → published → done）。
//
// 审核通过 = published（上架查询：前台经 GET /api/tasks?status=published 拉取）；
// 认领写回 published → accepted，交付写回 accepted → reviewing（待验收）。
type Status string

const (
	StatusPending   Status = "pending"
	StatusReviewing Status = "reviewing"
	StatusPublished Status = "published" // 审核通过，可上架（前台经 ?status=published 拉取）
	StatusAccepted  Status = "accepted"  // 已被执行方认领
	StatusDone      Status = "done"
)

// Detail 是任务书的结构化详情（qtclass 任务定义 detail 字段）。
type Detail struct {
	Business    string   `json:"business"`           // 业务线
	Category    string   `json:"category,omitempty"` // 库存侧类别（课堂货架不消费）
	Status      string   `json:"status"`             // 业务显示状态（如「待认领」），不是学员进度
	Background  string   `json:"background"`         // 任务背景
	Content     []string `json:"content"`            // 任务内容
	Inputs      []string `json:"inputs"`             // 任务输入
	Deliverable string   `json:"deliverable"`        // 交付物
	Acceptance  []string `json:"acceptance"`         // 验收标准
	Notes       []string `json:"notes"`              // 其他
}

// HasAcceptance 判断验收标准是否非空：说不清验收 = 不能发布（模型层约束）。
func (d Detail) HasAcceptance() bool {
	for _, line := range d.Acceptance {
		if strings.TrimSpace(line) != "" {
			return true
		}
	}
	return false
}

// Tags 是库存侧两把尺（需求的精确程度 × 验收标准的开放程度）；
// 课堂货架不消费，保留给众包 Lite 的分类筛选。
type Tags struct {
	Requirement string `json:"requirement,omitempty"`
	Acceptance  string `json:"acceptance,omitempty"`
}

// Task 是任务模型。
// 公开字段（slug/title/description/detail）与 qtclass 任务定义同形；
// status 是众包审核/认领生命周期，PartnerID 记录认领方（写回 API 写入）。
type Task struct {
	Slug        string `json:"slug"`
	Title       string `json:"title"`
	Description string `json:"description"`
	Detail      Detail `json:"detail"`
	Tags        *Tags  `json:"tags,omitempty"`
	PartnerID   string `json:"partner_id,omitempty"` // 认领方
	Status      Status `json:"status"`
}

// CanPublish 是验收准则兜底（模型层约束）：任务说不清验收 = 不能发布。
func (t Task) CanPublish() bool {
	return strings.TrimSpace(t.Slug) != "" && t.Detail.HasAcceptance()
}

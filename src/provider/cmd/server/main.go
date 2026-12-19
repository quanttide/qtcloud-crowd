// qtcloud-crowd-provider：量潮众包管理云服务端。
//
// 环境变量：
//   - QTCLOUD_CROWD_ADDR   监听地址，默认 :8080
//   - QTCLOUD_CROWD_DATA   数据文件路径（OSS 下为对象名），默认 data/crowd.json
//   - QTCLOUD_CROWD_STORE  存储后端，默认 local；设为 oss 走阿里云 OSS
//   - QTCLOUD_OSS_ENDPOINT / QTCLOUD_OSS_BUCKET /
//     QTCLOUD_OSS_ACCESS_KEY_ID / QTCLOUD_OSS_ACCESS_KEY_SECRET  OSS 配置
//     （后台私有桶——前台只经数据 API 读，后台不建公开桶、不投递）
package main

import (
	"log"
	"net/http"
	"os"

	"github.com/quanttide/qtcloud-crowd-provider/internal/partner"
	"github.com/quanttide/qtcloud-crowd-provider/internal/settlement"
	"github.com/quanttide/qtcloud-crowd-provider/internal/store"
	"github.com/quanttide/qtcloud-crowd-provider/internal/task"
)

func main() {
	addr := getenv("QTCLOUD_CROWD_ADDR", ":8080")
	dataKey := getenv("QTCLOUD_CROWD_DATA", "data/crowd.json")
	storeType := getenv("QTCLOUD_CROWD_STORE", "local")

	st := newStore(storeType)

	log.Printf("qtcloud-crowd-provider listening on %s (store=%s, data=%s)", addr, storeType, dataKey)
	if err := http.ListenAndServe(addr, newMux(st, dataKey)); err != nil {
		log.Fatal(err)
	}
}

// newStore 按 QTCLOUD_CROWD_STORE 选择存储后端。
func newStore(storeType string) store.Store {
	if storeType == "oss" {
		ossStore, err := store.NewOSS(store.OSSConfig{
			Endpoint:        getenv("QTCLOUD_OSS_ENDPOINT", ""),
			Bucket:          getenv("QTCLOUD_OSS_BUCKET", ""),
			AccessKeyID:     getenv("QTCLOUD_OSS_ACCESS_KEY_ID", ""),
			AccessKeySecret: getenv("QTCLOUD_OSS_ACCESS_KEY_SECRET", ""),
		})
		if err != nil {
			log.Fatalf("failed to create OSS store: %v", err)
		}
		return ossStore
	}
	return store.NewLocal()
}

// newMux 组装路由：人（执行方）/财（结算）/事（任务）三组 REST API。
// 任务注册在 /tasks 与 /tasks/（写回 API 走子路径 /claim、/deliver）。
func newMux(st store.Store, dataKey string) http.Handler {
	mux := http.NewServeMux()
	// 存活检查：免鉴权，FC 与 k8s 探活打这个路径
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write([]byte(`{"status":"ok"}`))
	})
	tasks := task.NewHandler(task.NewRepository(st, dataKey))
	mux.Handle("/tasks", tasks)
	mux.Handle("/tasks/", tasks)
	mux.Handle("/partners", partner.NewHandler(partner.NewRepository(st, dataKey)))
	mux.Handle("/partners/", partner.NewHandler(partner.NewRepository(st, dataKey)))
	mux.Handle("/settlements", settlement.NewHandler(settlement.NewRepository(st, dataKey)))
	mux.Handle("/settlements/", settlement.NewHandler(settlement.NewRepository(st, dataKey)))
	return mux
}

func getenv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

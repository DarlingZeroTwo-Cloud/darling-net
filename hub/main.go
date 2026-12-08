package main

import (
	"encoding/json"
	"flag"
	"log"
	"net/http"
	"os"

	"darling-net/internal/signal"
	"darling-net/web"
)

// DarlingNet Hub —— 信令服务器（仅信令，不转发业务数据）+ Web 管理面板。
func main() {
	addr := flag.String("addr", ":8080", "HTTP 监听地址")
	flag.Parse()

	sig := signal.NewServer()

	mux := http.NewServeMux()

	// 信令端点（WebSocket）
	mux.Handle("/signal", sig.Handler())

	// 管理面板数据接口
	mux.HandleFunc("/api/status", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store")
		rooms := sig.Snapshot()
		members := 0
		for _, rm := range rooms {
			members += len(rm.Members)
		}
		writeJSON(w, map[string]interface{}{
			"rooms":    rooms,
			"members":  members,
			"rooms_n":  len(rooms),
		})
	})

	// 健康检查
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`{"status":"ok","service":"darling-net-hub"}`))
	})

	// 管理面板（内嵌 MD3 单页）
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Write(web.IndexHTML)
	})

	log.Printf("DarlingNet Hub 启动于 %s", *addr)
	log.Printf("  信令端点: ws://%s/signal", *addr)
	log.Printf("  管理面板: http://%s/", *addr)
	if err := http.ListenAndServe(*addr, mux); err != nil {
		log.Printf("HTTP 服务退出: %v", err)
		os.Exit(1)
	}
}

// writeJSON 写 JSON 响应（统一错误处理）。
func writeJSON(w http.ResponseWriter, v interface{}) {
	b, err := json.Marshal(v)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	w.Write(b)
}

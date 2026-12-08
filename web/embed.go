// Package web 内嵌 Hub 管理面板前端资源。
package web

import _ "embed"

// IndexHTML 内嵌的管理面板单页（MD3 风格）。
//
//go:embed index.html
var IndexHTML []byte

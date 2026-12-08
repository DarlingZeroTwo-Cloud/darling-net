package p2p

import (
	"sync"
	"time"
)

// TunnelState 隧道电源状态。
type TunnelState int

const (
	// StateSleep 睡眠态：仅低频 keepalive，极省 CPU。
	StateSleep TunnelState = iota
	// StateActive 活跃态：全速收发与解密。
	StateActive
)

func (s TunnelState) String() string {
	if s == StateActive {
		return "ACTIVE"
	}
	return "SLEEP"
}

// RateMeter 基于 EWMA 的速率计（字节/秒）。
// 并发安全。每次 Add 累加字节；Rate 返回平滑后的速率估计。
type RateMeter struct {
	mu       sync.Mutex
	bytes    uint64
	window   time.Duration
	lastCalc time.Time
	ewma     float64
	alpha    float64 // EWMA 平滑系数
	inited   bool
}

// NewRateMeter 创建速率计。window 为计算周期，alpha 为 EWMA 平滑系数(0~1)。
func NewRateMeter(window time.Duration, alpha float64) *RateMeter {
	return &RateMeter{
		window:   window,
		lastCalc: time.Now(),
		alpha:    alpha,
	}
}

// Add 累加 n 字节。
func (m *RateMeter) Add(n int) {
	m.mu.Lock()
	m.bytes += uint64(n)
	m.mu.Unlock()
}

// Rate 计算并返回当前 EWMA 速率（字节/秒）。建议周期性调用（如每秒）。
func (m *RateMeter) Rate() float64 {
	m.mu.Lock()
	defer m.mu.Unlock()
	now := time.Now()
	elapsed := now.Sub(m.lastCalc).Seconds()
	if elapsed <= 0 {
		return m.ewma
	}
	instant := float64(m.bytes) / elapsed
	m.bytes = 0
	m.lastCalc = now

	if !m.inited {
		m.ewma = instant
		m.inited = true
		return m.ewma
	}
	m.ewma = m.alpha*instant + (1-m.alpha)*m.ewma
	return m.ewma
}

// PowerMode 省流模式。
type PowerMode int

const (
	// ModeHighSpeed 高速模式：隧道始终 ACTIVE，不睡眠。
	ModeHighSpeed PowerMode = iota
	// ModePowerSave 省流模式：空闲隧道进入 SLEEP。
	ModePowerSave
)

// StateDecider 状态决策器（带迟滞，避免频繁抖动）。
type StateDecider struct {
	ActiveBps float64 // 高于该速率 -> ACTIVE
	SleepBps  float64 // 低于该速率 -> SLEEP（应 < ActiveBps，形成迟滞）
}

// Decide 根据当前速率与迟滞阈值决定目标状态。
// cur 为当前状态；返回期望的新状态。
func (d StateDecider) Decide(cur TunnelState, rateBps float64) TunnelState {
	switch cur {
	case StateSleep:
		// 睡眠中，只有速率升到 ActiveBps 才唤醒
		if rateBps >= d.ActiveBps {
			return StateActive
		}
		return StateSleep
	case StateActive:
		// 活跃中，速率降到 SleepBps 以下才睡眠（迟滞）
		if rateBps < d.SleepBps {
			return StateSleep
		}
		return StateActive
	}
	return StateActive
}

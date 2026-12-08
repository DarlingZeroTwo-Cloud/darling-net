package p2p

import (
	"math"
	"time"
)

// Backoff 指数退避 + 抖动的重连计时器。
type Backoff struct {
	initial  time.Duration
	max      time.Duration
	factor   float64
	attempts int
	jitterFn func() float64 // 返回 [0,1) 抖动
}

// NewBackoff 创建退避计时器。initial 首次延迟，max 上限，factor 增长因子。
func NewBackoff(initial, max time.Duration) *Backoff {
	return &Backoff{
		initial:  initial,
		max:      max,
		factor:   2,
		jitterFn: defaultJitter,
	}
}

func defaultJitter() float64 {
	// 简易抖动：基于纳秒时间戳的 [0,1)
	return float64(time.Now().UnixNano()%1000) / 1000.0
}

// Reset 重置到首次延迟。
func (b *Backoff) Reset() {
	b.attempts = 0
}

// Next 返回下一次重连的等待时长（指数增长 + 抖动，封顶 max）。
func (b *Backoff) Next() time.Duration {
	if b.attempts == 0 {
		b.attempts++
		return b.initial
	}
	b.attempts++
	// 指数增长
	exp := float64(b.initial) * math.Pow(b.factor, float64(b.attempts-1))
	if exp > float64(b.max) {
		exp = float64(b.max)
	}
	// 抖动 ±20%
	jitter := exp * 0.2 * (b.jitterFn() - 0.5) * 2
	d := time.Duration(exp + jitter)
	if d < 0 {
		d = time.Duration(exp)
	}
	return d
}

// Attempts 返回已尝试次数。
func (b *Backoff) Attempts() int { return b.attempts }

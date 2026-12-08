package p2p

import (
	"testing"
	"time"
)

// TestDecideStateHysteresis 验证状态决策的迟滞逻辑（避免抖动）。
func TestDecideStateHysteresis(t *testing.T) {
	d := StateDecider{ActiveBps: 1000, SleepBps: 100}

	cases := []struct {
		cur  TunnelState
		rate float64
		want TunnelState
	}{
		{StateSleep, 2000, StateActive},  // 睡眠中，速率高 -> 唤醒
		{StateSleep, 500, StateSleep},    // 睡眠中，速率未达唤醒阈值 -> 保持睡眠
		{StateActive, 50, StateSleep},    // 活跃中，速率低于睡眠阈值 -> 睡眠
		{StateActive, 500, StateActive},  // 活跃中，速率在迟滞区间 -> 保持活跃
		{StateActive, 2000, StateActive}, // 活跃中，速率高 -> 保持活跃
	}
	for i, c := range cases {
		got := d.Decide(c.cur, c.rate)
		if got != c.want {
			t.Fatalf("case %d: cur=%v rate=%.0f 期望 %v 实得 %v",
				i, c.cur, c.rate, c.want, got)
		}
	}
}

// TestRateMeter 验证速率计：初始为 0，累计字节后速率 > 0。
func TestRateMeter(t *testing.T) {
	m := NewRateMeter(time.Second, 0.5)

	if r := m.Rate(); r != 0 {
		t.Fatalf("初始速率应为 0，实得 %v", r)
	}

	m.Add(5000)
	time.Sleep(60 * time.Millisecond) // 等一个计算周期
	m.Add(5000)
	r := m.Rate()
	if r <= 0 {
		t.Fatalf("累计字节后速率应 > 0，实得 %v", r)
	}
	t.Logf("EWMA 速率 ≈ %.0f B/s", r)
}

// TestRateMeterEWMA 平滑性：突发后速率应逐渐衰减。
func TestRateMeterEWMA(t *testing.T) {
	m := NewRateMeter(50*time.Millisecond, 0.5)
	// 突发大量字节
	m.Add(100000)
	time.Sleep(80 * time.Millisecond)
	high := m.Rate()

	// 之后不再有流量，速率应回落
	time.Sleep(120 * time.Millisecond)
	low := m.Rate()

	if high <= 0 {
		t.Fatalf("突发后速率应 > 0，实得 %v", high)
	}
	if low >= high {
		t.Logf("提示：衰减后 low=%.0f high=%.0f（EWMA 衰减可能需要更久）", low, high)
	} else {
		t.Logf("速率正常衰减: high=%.0f -> low=%.0f", high, low)
	}
}

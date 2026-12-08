package signal

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

// dialWS 连接到测试服务器的 /signal，返回连接。
func dialWS(t *testing.T, srvURL string) *websocket.Conn {
	t.Helper()
	u, err := url.Parse(srvURL)
	if err != nil {
		t.Fatalf("parse url: %v", err)
	}
	wsURL := "ws://" + u.Host + "/signal"
	c, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}
	return c
}

// readMsg 读取一条信令消息，超时则失败。
func readMsg(t *testing.T, c *websocket.Conn) Message {
	t.Helper()
	_ = c.SetReadDeadline(time.Now().Add(3 * time.Second))
	var msg Message
	if err := c.ReadJSON(&msg); err != nil {
		t.Fatalf("read: %v", err)
	}
	return msg
}

// waitType 一直读到指定类型的消息（跳过其它类型）。
func waitType(t *testing.T, c *websocket.Conn, typ string) Message {
	t.Helper()
	deadline := time.Now().Add(3 * time.Second)
	for time.Now().Before(deadline) {
		_ = c.SetReadDeadline(time.Now().Add(1 * time.Second))
		var msg Message
		if err := c.ReadJSON(&msg); err != nil {
			continue
		}
		if msg.Type == typ {
			return msg
		}
	}
	t.Fatalf("等待 %s 超时", typ)
	return Message{}
}

// TestSignalingJoinAndPeers 验证：A 加入空房间；B 加入后 A 能收到 peer-joined；
// B 能收到含 A 的成员列表。
func TestSignalingJoinAndPeers(t *testing.T) {
	s := NewServer()
	srv := httptest.NewServer(s.Handler())
	defer srv.Close()

	a := dialWS(t, srv.URL)
	defer a.Close()
	b := dialWS(t, srv.URL)
	defer b.Close()

	// A 加入房间 room1
	a.WriteJSON(Message{Type: TypeJoin, Room: "room1", Name: "A"})
	joinedA := waitType(t, a, TypeJoined)
	if joinedA.SelfID == "" {
		t.Fatalf("A 应拿到 selfId")
	}
	if len(joinedA.Peers) != 0 {
		t.Fatalf("A 第一个加入，成员应为空，实得 %d", len(joinedA.Peers))
	}

	// B 加入同一房间
	b.WriteJSON(Message{Type: TypeJoin, Room: "room1", Name: "B"})
	joinedB := waitType(t, b, TypeJoined)
	if len(joinedB.Peers) != 1 || joinedB.Peers[0].Name != "A" {
		t.Fatalf("B 应看到成员 A，实得 %+v", joinedB.Peers)
	}

	// A 应收到 peer-joined(B)
	pj := waitType(t, a, TypePeerJoined)
	if pj.Peer == nil || pj.Peer.Name != "B" {
		t.Fatalf("A 应收到 B 加入，实得 %+v", pj.Peer)
	}
}

// TestCandidatesRelay 验证 candidate 经 Hub 定向转发给目标成员。
func TestCandidatesRelay(t *testing.T) {
	s := NewServer()
	srv := httptest.NewServer(s.Handler())
	defer srv.Close()

	a := dialWS(t, srv.URL)
	defer a.Close()
	b := dialWS(t, srv.URL)
	defer b.Close()

	a.WriteJSON(Message{Type: TypeJoin, Room: "roomX", Name: "A"})
	waitType(t, a, TypeJoined)
	b.WriteJSON(Message{Type: TypeJoin, Room: "roomX", Name: "B"})
	joinedB := waitType(t, b, TypeJoined)
	aID := joinedB.Peers[0].ID
	waitType(t, a, TypePeerJoined)
	bID := joinedB.SelfID

	// A 发 candidates 给 B
	cands := []Candidate{{IP: "1.2.3.4", Port: 1234, Proto: "udp"}}
	a.WriteJSON(Message{Type: TypeCandidates, To: bID, Candidates: cands})

	// B 应收到来自 A 的 candidates
	got := waitType(t, b, TypeCandidates)
	if got.From != aID || len(got.Candidates) != 1 || got.Candidates[0].IP != "1.2.3.4" {
		t.Fatalf("B 收到的 candidates 不符: %+v", got)
	}
}

// TestSnapshot 验证客户端 join 后，Snapshot 能反映房间与成员（供 Web 面板）。
func TestSnapshot(t *testing.T) {
	s := NewServer()
	srv := httptest.NewServer(s.Handler())
	defer srv.Close()

	a := dialWS(t, srv.URL)
	defer a.Close()
	b := dialWS(t, srv.URL)
	defer b.Close()

	a.WriteJSON(Message{Type: TypeJoin, Room: "panel-room", Name: "Alice"})
	waitType(t, a, TypeJoined)
	b.WriteJSON(Message{Type: TypeJoin, Room: "panel-room", Name: "Bob"})
	waitType(t, b, TypeJoined)
	waitType(t, a, TypePeerJoined)

	snap := s.Snapshot()
	if len(snap) != 1 {
		t.Fatalf("应有 1 个房间，实得 %d", len(snap))
	}
	if snap[0].ID != "panel-room" {
		t.Fatalf("房间 ID 不符: %s", snap[0].ID)
	}
	if len(snap[0].Members) != 2 {
		t.Fatalf("应有 2 个成员，实得 %d", len(snap[0].Members))
	}
	names := map[string]bool{}
	for _, m := range snap[0].Members {
		names[m.Name] = true
	}
	if !names["Alice"] || !names["Bob"] {
		t.Fatalf("成员应含 Alice/Bob: %+v", snap[0].Members)
	}
}

// 确保包能被 json 序列化（信封字段校验）。
func TestMessageJSON(t *testing.T) {
	m := Message{Type: TypeJoined, SelfID: "n1", Peers: []PeerInfo{{ID: "n2", Name: "B"}}}
	b, err := json.Marshal(m)
	if err != nil {
		t.Fatalf("marshal: %v", err)
	}
	var back Message
	if err := json.Unmarshal(b, &back); err != nil {
		t.Fatalf("unmarshal: %v", err)
	}
	if back.SelfID != "n1" || len(back.Peers) != 1 || back.Peers[0].Name != "B" {
		t.Fatalf("round-trip 不符: %+v", back)
	}
	// 确认包能被 http 服务（占位）
	_ = http.StatusOK
}

package signal

import (
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

const (
	writeWait  = 10 * time.Second
	pongWait   = 60 * time.Second
	pingPeriod = (pongWait * 9) / 10
	sendBuf    = 64
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  4096,
	WriteBufferSize: 4096,
	CheckOrigin:     func(*http.Request) bool { return true },
}

// Server 信令服务器核心。
// 并发模型：
//   - s.mu 只保护 s.rooms（房间表的增删查）。
//   - 每个 room.peersMu 只保护该房间的 peers。
//   - conn 的 id/name/room 字段只由该连接自己的 readPump goroutine 读写，无需加锁。
type Server struct {
	mu    sync.Mutex
	rooms map[string]*room
}

func NewServer() *Server {
	return &Server{rooms: make(map[string]*room)}
}

// conn 一个活跃的信令连接。
type conn struct {
	id   string
	name string
	room *room
	ws   *websocket.Conn
	send chan []byte
	done chan struct{}
}

// room 一个组网房间，聚合房间内所有成员。
type room struct {
	id      string
	peersMu sync.RWMutex
	peers   map[string]*conn
}

var idSeq uint64

func newID() string {
	idSeq++
	return fmt.Sprintf("n%d", idSeq)
}

// Handler 返回 WebSocket 信令的 http.Handler。
func (s *Server) Handler() http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ws, err := upgrader.Upgrade(w, r, nil)
		if err != nil {
			log.Printf("[signal] upgrade: %v", err)
			return
		}
		c := &conn{ws: ws, send: make(chan []byte, sendBuf), done: make(chan struct{})}
		go s.writePump(c)
		s.readPump(c)
	}
}

// readPump 读取客户端消息并分发；断开时清理并广播离开。
func (s *Server) readPump(c *conn) {
	defer func() {
		s.drop(c)
		close(c.done)
		_ = c.ws.Close()
	}()
	c.ws.SetReadLimit(1 << 20)
	_ = c.ws.SetReadDeadline(time.Now().Add(pongWait))
	c.ws.SetPongHandler(func(string) error {
		_ = c.ws.SetReadDeadline(time.Now().Add(pongWait))
		return nil
	})
	for {
		var msg Message
		if err := c.ws.ReadJSON(&msg); err != nil {
			return
		}
		s.dispatch(c, &msg)
	}
}

// writePump 把出站队列消息写回客户端，并定时 ping 保活。
func (s *Server) writePump(c *conn) {
	ticker := time.NewTicker(pingPeriod)
	defer ticker.Stop()
	for {
		select {
		case msg, ok := <-c.send:
			_ = c.ws.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				return
			}
			if err := c.ws.WriteMessage(websocket.TextMessage, msg); err != nil {
				return
			}
		case <-ticker.C:
			_ = c.ws.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.ws.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		case <-c.done:
			return
		}
	}
}

// sendMsg 把消息序列化后投递到出站队列（非阻塞，队列满则丢弃慢消费者）。
func (c *conn) sendMsg(v interface{}) {
	b, err := json.Marshal(v)
	if err != nil {
		return
	}
	select {
	case c.send <- b:
	default:
	}
}

func (s *Server) dispatch(c *conn, msg *Message) {
	switch msg.Type {
	case TypeJoin:
		s.handleJoin(c, msg)
	case TypeCandidates:
		s.handleCandidates(c, msg)
	default:
		c.sendMsg(Message{Type: TypeError, Error: "unknown type: " + msg.Type})
	}
}

// handleJoin 把连接加入房间，回 joined（含现有成员），并广播 peer-joined。
func (s *Server) handleJoin(c *conn, msg *Message) {
	if msg.Room == "" {
		c.sendMsg(Message{Type: TypeError, Error: "room is required"})
		return
	}

	// 1) 取/建房间（只锁 rooms 表）
	s.mu.Lock()
	r, ok := s.rooms[msg.Room]
	if !ok {
		r = &room{id: msg.Room, peers: make(map[string]*conn)}
		s.rooms[msg.Room] = r
	}
	s.mu.Unlock()

	// 2) 设置连接身份（仅本连接 goroutine 触碰）
	c.id = newID()
	c.name = msg.Name
	c.room = r

	// 3) 加入房间成员表并快照现有成员（只锁本房间的 peers）
	r.peersMu.Lock()
	existing := make([]PeerInfo, 0, len(r.peers))
	for _, p := range r.peers {
		existing = append(existing, PeerInfo{ID: p.id, Name: p.name})
	}
	r.peers[c.id] = c
	members := len(r.peers)
	r.peersMu.Unlock()

	// 4) 回给新成员 + 广播给老成员
	c.sendMsg(Message{Type: TypeJoined, SelfID: c.id, Peers: existing})
	r.broadcastExcept(c.id, Message{Type: TypePeerJoined, Peer: &PeerInfo{ID: c.id, Name: c.name}})
	log.Printf("[signal] join room=%s id=%s name=%s members=%d", r.id, c.id, c.name, members)
}

// handleCandidates 把打洞候选地址定向转发给目标成员。
func (s *Server) handleCandidates(c *conn, msg *Message) {
	if c.room == nil || msg.To == "" {
		return
	}
	target := c.room.get(msg.To)
	if target == nil {
		return
	}
	target.sendMsg(Message{Type: TypeCandidates, From: c.id, Candidates: msg.Candidates})
}

// drop 把连接从房间移除并广播 peer-left。
func (s *Server) drop(c *conn) {
	r := c.room
	if r == nil {
		return
	}
	r.peersMu.Lock()
	delete(r.peers, c.id)
	empty := len(r.peers) == 0
	r.peersMu.Unlock()
	c.room = nil

	if empty {
		s.mu.Lock()
		// 二次确认仍为空（避免与新建竞争）
		if cur, ok := s.rooms[r.id]; ok && cur == r && len(r.peers) == 0 {
			delete(s.rooms, r.id)
		}
		s.mu.Unlock()
	}
	r.broadcastExcept(c.id, Message{Type: TypePeerLeft, Peer: &PeerInfo{ID: c.id, Name: c.name}})
	log.Printf("[signal] leave room=%s id=%s", r.id, c.id)
}

// broadcastExcept 向房间内除 excludeID 外的成员广播。
func (r *room) broadcastExcept(excludeID string, msg Message) {
	r.peersMu.RLock()
	defer r.peersMu.RUnlock()
	for _, p := range r.peers {
		if p.id == excludeID {
			continue
		}
		p.sendMsg(msg)
	}
}

// get 取房间内成员。
func (r *room) get(id string) *conn {
	r.peersMu.RLock()
	defer r.peersMu.RUnlock()
	return r.peers[id]
}

// MemberInfo 面板用的成员快照。
type MemberInfo struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// RoomInfo 面板用的房间快照。
type RoomInfo struct {
	ID      string       `json:"id"`
	Members []MemberInfo `json:"members"`
}

// Snapshot 返回当前所有房间及成员快照（供 Web 管理面板）。
func (s *Server) Snapshot() []RoomInfo {
	s.mu.Lock()
	rooms := make([]*room, 0, len(s.rooms))
	for _, r := range s.rooms {
		rooms = append(rooms, r)
	}
	s.mu.Unlock()

	out := make([]RoomInfo, 0, len(rooms))
	for _, r := range rooms {
		r.peersMu.RLock()
		ri := RoomInfo{ID: r.id, Members: make([]MemberInfo, 0, len(r.peers))}
		for _, p := range r.peers {
			ri.Members = append(ri.Members, MemberInfo{ID: p.id, Name: p.name})
		}
		r.peersMu.RUnlock()
		out = append(out, ri)
	}
	return out
}

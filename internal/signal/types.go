package signal

import "fmt"

// 信令消息类型常量。
const (
	TypeJoin        = "join"        // 客户端 -> Hub：加入房间
	TypeJoined      = "joined"      // Hub -> 客户端：加入成功，返回自身 ID 与当前成员
	TypeCandidates  = "candidates"  // 双向：交换打洞候选地址（经 Hub 转发）
	TypePeerJoined  = "peer-joined" // Hub -> 客户端：有新成员加入
	TypePeerLeft    = "peer-left"   // Hub -> 客户端：有成员离开
	TypeError       = "error"       // Hub -> 客户端：错误
)

// Message 是信令 WebSocket 上传输的统一信封。
// 字段按需填充，omitempty 保证序列化干净。
type Message struct {
	Type       string      `json:"type"`
	From       string      `json:"from,omitempty"`
	To         string      `json:"to,omitempty"`
	Room       string      `json:"room,omitempty"`
	Token      string      `json:"token,omitempty"`
	Name       string      `json:"name,omitempty"`
	SelfID     string      `json:"selfId,omitempty"`
	Peers      []PeerInfo  `json:"peers,omitempty"`
	Peer       *PeerInfo   `json:"peer,omitempty"`
	Candidates []Candidate `json:"candidates,omitempty"`
	Error      string      `json:"error,omitempty"`
}

// PeerInfo 描述一个组网成员的公开信息。
type PeerInfo struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// Candidate 是一个打洞候选地址。
type Candidate struct {
	IP    string `json:"ip"`
	Port  int    `json:"port"`
	Proto string `json:"proto"` // "udp" 或 "tcp"
}

// String 返回 "ip:port/proto" 形式。
func (c Candidate) String() string {
	return fmt.Sprintf("%s:%d/%s", c.IP, c.Port, c.Proto)
}

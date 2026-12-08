package p2p

import (
	"fmt"
	"net"
	"time"

	"github.com/pion/stun"
)

// Endpoint 是一个可被对端连达的 UDP 端点。
type Endpoint struct {
	IP    string `json:"ip"`
	Port  int    `json:"port"`
	Proto string `json:"proto"` // 固定 "udp"
}

func (e Endpoint) String() string {
	return fmt.Sprintf("%s:%d/%s", e.IP, e.Port, e.Proto)
}

// LocalUDP 创建一个绑定在所有接口的 UDP socket（用于打洞与隧道）。
func LocalUDP(port int) (*net.UDPConn, error) {
	addr := &net.UDPAddr{IP: net.IPv6zero, Port: port}
	conn, err := net.ListenUDP("udp", addr)
	if err != nil {
		return nil, fmt.Errorf("listen udp: %w", err)
	}
	return conn, nil
}

// DiscoverEndpoint 通过 STUN 服务器探测给定 UDP socket 的公网端点。
// 返回公网 IP:Port（NAT 映射后的地址）。
func DiscoverEndpoint(conn *net.UDPConn, stunServer string, timeout time.Duration) (Endpoint, error) {
	if timeout <= 0 {
		timeout = 5 * time.Second
	}
	_ = conn.SetDeadline(time.Now().Add(timeout))
	defer func() { _ = conn.SetDeadline(time.Time{}) }()

	serverAddr, err := net.ResolveUDPAddr("udp", stunServer)
	if err != nil {
		return Endpoint{}, fmt.Errorf("resolve stun %s: %w", stunServer, err)
	}

	req, err := stun.Build(stun.TransactionID, stun.BindingRequest)
	if err != nil {
		return Endpoint{}, fmt.Errorf("build stun request: %w", err)
	}

	// 发送 Binding Request
	if _, err := conn.WriteTo(req.Raw, serverAddr); err != nil {
		return Endpoint{}, fmt.Errorf("send stun: %w", err)
	}

	// 读取响应
	buf := make([]byte, 1500)
	_ = conn.SetReadDeadline(time.Now().Add(timeout))
	n, _, err := conn.ReadFromUDP(buf)
	if err != nil {
		return Endpoint{}, fmt.Errorf("read stun response: %w", err)
	}

	res := &stun.Message{Raw: buf[:n]}
	if err := res.Decode(); err != nil {
		return Endpoint{}, fmt.Errorf("decode stun: %w", err)
	}

	var xorMapped stun.XORMappedAddress
	if err := xorMapped.GetFrom(res); err == nil {
		return Endpoint{IP: xorMapped.IP.String(), Port: xorMapped.Port, Proto: "udp"}, nil
	}
	var mapped stun.MappedAddress
	if err := mapped.GetFrom(res); err != nil {
		return Endpoint{}, fmt.Errorf("no mapped address in stun response")
	}
	return Endpoint{IP: mapped.IP.String(), Port: mapped.Port, Proto: "udp"}, nil
}

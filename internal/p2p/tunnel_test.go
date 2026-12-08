package p2p

import (
	"bytes"
	"net"
	"testing"
	"time"
)

// TestTunnelHandshakeAndExchange 验证两条隧道能打洞握手并双向交换加密帧。
func TestTunnelHandshakeAndExchange(t *testing.T) {
	token := "room-secret-token"

	// 两个独立 UDP socket
	connA, err := LocalUDP(0)
	if err != nil {
		t.Fatalf("connA: %v", err)
	}
	defer connA.Close()
	connB, err := LocalUDP(0)
	if err != nil {
		t.Fatalf("connB: %v", err)
	}
	defer connB.Close()

	addrA := loopback(connA)
	addrB := loopback(connB)

	// 各自指向对方
	tunA, err := NewTunnel(connA, addrB, token)
	if err != nil {
		t.Fatalf("tunA: %v", err)
	}
	defer tunA.Close()
	tunB, err := NewTunnel(connB, addrA, token)
	if err != nil {
		t.Fatalf("tunB: %v", err)
	}
	defer tunB.Close()

	// 并发握手
	done := make(chan error, 2)
	go func() { done <- tunA.Handshake(5 * time.Second) }()
	go func() { done <- tunB.Handshake(5 * time.Second) }()
	for i := 0; i < 2; i++ {
		select {
		case err := <-done:
			if err != nil {
				t.Fatalf("handshake: %v", err)
			}
		case <-time.After(6 * time.Second):
			t.Fatal("handshake 整体超时")
		}
	}
	if !tunA.Established() || !tunB.Established() {
		t.Fatal("隧道未建立")
	}
	t.Log("握手成功，隧道已建立")

	// A -> B
	payloadA := []byte("frame-from-A-192.168.1.50")
	if err := tunA.Send(payloadA); err != nil {
		t.Fatalf("A send: %v", err)
	}
	select {
	case got := <-tunB.RecvChan():
		if !bytes.Equal(got, payloadA) {
			t.Fatalf("B 收到内容不符: %q", got)
		}
	case <-time.After(3 * time.Second):
		t.Fatal("B 接收超时")
	}

	// B -> A
	payloadB := []byte("frame-from-B")
	if err := tunB.Send(payloadB); err != nil {
		t.Fatalf("B send: %v", err)
	}
	select {
	case got := <-tunA.RecvChan():
		if !bytes.Equal(got, payloadB) {
			t.Fatalf("A 收到内容不符: %q", got)
		}
	case <-time.After(3 * time.Second):
		t.Fatal("A 接收超时")
	}

	t.Log("双向加密帧交换成功")
}

// loopback 用 socket 的实际端口构造一个回环目标地址（绑定 :: 时 LocalAddr 的 IP 是 ::，不可作目标）。
func loopback(conn *net.UDPConn) *net.UDPAddr {
	port := conn.LocalAddr().(*net.UDPAddr).Port
	return &net.UDPAddr{IP: net.ParseIP("127.0.0.1"), Port: port}
}

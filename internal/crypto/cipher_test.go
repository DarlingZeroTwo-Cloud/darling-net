package crypto

import (
	"bytes"
	"errors"
	"sync"
	"testing"
)

func TestRoundTrip(t *testing.T) {
	key := make([]byte, KeySize)
	for i := range key {
		key[i] = byte(i)
	}
	c, err := NewSessionCipher(key)
	if err != nil {
		t.Fatalf("NewSessionCipher: %v", err)
	}
	if c.Algo() == "" {
		t.Fatal("algo 未设置")
	}
	t.Logf("使用算法: %s", c.Algo())

	msgs := [][]byte{
		[]byte("hello"),
		[]byte(""),
		bytes.Repeat([]byte("x"), 1500), // 典型 MTU 大小
		bytes.Repeat([]byte{0}, 60000), // 超大帧
	}
	for i, m := range msgs {
		ct, err := c.Encrypt(m)
		if err != nil {
			t.Fatalf("msg %d encrypt: %v", i, err)
		}
		if len(ct) != len(m)+Overhead {
			t.Fatalf("msg %d 长度不符: got %d want %d", i, len(ct), len(m)+Overhead)
		}
		pt, err := c.Decrypt(ct)
		if err != nil {
			t.Fatalf("msg %d decrypt: %v", i, err)
		}
		if !bytes.Equal(pt, m) {
			t.Fatalf("msg %d round-trip 不符", i)
		}
	}
}

func TestWrongKeyFails(t *testing.T) {
	k1 := bytes.Repeat([]byte{1}, KeySize)
	k2 := bytes.Repeat([]byte{2}, KeySize)
	c1, _ := NewSessionCipher(k1)
	c2, _ := NewSessionCipher(k2)

	ct, _ := c1.Encrypt([]byte("secret"))
	if _, err := c2.Decrypt(ct); !errors.Is(err, ErrAuthFailed) {
		t.Fatalf("错误密钥应返回 ErrAuthFailed，实得 %v", err)
	}
}

func TestTamperFails(t *testing.T) {
	c, _ := NewSessionCipher(bytes.Repeat([]byte{7}, KeySize))
	ct, _ := c.Encrypt([]byte("data"))
	ct[len(ct)-1] ^= 0xFF // 篡改最后一字节
	if _, err := c.Decrypt(ct); !errors.Is(err, ErrAuthFailed) {
		t.Fatalf("篡改应返回 ErrAuthFailed，实得 %v", err)
	}
}

func TestShortCiphertext(t *testing.T) {
	c, _ := NewSessionCipher(bytes.Repeat([]byte{9}, KeySize))
	if _, err := c.Decrypt([]byte{1, 2, 3}); !errors.Is(err, ErrShortCiphertext) {
		t.Fatalf("短密文应返回 ErrShortCiphertext，实得 %v", err)
	}
}

// TestConcurrent 验证多 goroutine 并发加解密无竞态（配合 -race 使用）。
func TestConcurrent(t *testing.T) {
	c, _ := NewSessionCipher(bytes.Repeat([]byte{3}, KeySize))
	var wg sync.WaitGroup
	for i := 0; i < 32; i++ {
		wg.Add(1)
		go func(n int) {
			defer wg.Done()
			msg := []byte("concurrent-packet")
			for j := 0; j < 100; j++ {
				ct, err := c.Encrypt(msg)
				if err != nil {
					t.Errorf("encrypt: %v", err)
					return
				}
				pt, err := c.Decrypt(ct)
				if err != nil {
					t.Errorf("decrypt: %v", err)
					return
				}
				if !bytes.Equal(pt, msg) {
					t.Error("round-trip 不符")
					return
				}
			}
		}(i)
	}
	wg.Wait()
}

func TestBadKeySize(t *testing.T) {
	if _, err := NewSessionCipher([]byte("short")); err == nil {
		t.Fatal("错误长度密钥应报错")
	}
}

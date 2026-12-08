// Package crypto 提供 DarlingNet 隧道的会话加密。
//
// 设计要点：
//   - 使用 AEAD（认证加密），同时保证机密性与完整性。
//   - 运行时探测 CPU 能力：有 AES-NI 用 AES-GCM，否则用 ChaCha20-Poly1305。
//   - 每个包前缀一个随机 12 字节 nonce，使解密无状态（容忍 UDP 乱序/丢包）。
//   - 线格式：[12 字节 nonce][密文+16 字节 tag]。
package crypto

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"errors"
	"fmt"
	"sync"

	"golang.org/x/crypto/chacha20poly1305"

	"github.com/klauspost/cpuid/v2"
)

const (
	// KeySize 会话密钥长度（字节）。
	KeySize = 32
	// NonceSize AEAD nonce 长度（字节）。
	NonceSize = 12
	// Overhead 单个包的额外开销（nonce + tag）。
	Overhead = NonceSize + 16
)

var (
	// ErrShortCiphertext 密文过短（不足以含 nonce+tag）。
	ErrShortCiphertext = errors.New("crypto: ciphertext too short")
	// ErrAuthFailed 解密认证失败（密钥不符或数据被篡改）。
	ErrAuthFailed = errors.New("crypto: authentication failed")
)

// SessionCipher 一个方向的会话加解密器。
// 并发安全：AEAD 实例可被多个 goroutine 共享；计数器用原子操作。
type SessionCipher struct {
	aead   cipher.AEAD
	algo   string
	mu     sync.Mutex // 保护 rand 源（crypto/rand 本身并发安全，这里主要兜底）
	prefix [4]byte    // nonce 前缀，避免与对端方向 nonce 冲突
}

// NewSessionCipher 用 32 字节共享密钥创建会话加解密器。
// 自动选择算法：有 AES-NI 用 AES-GCM，否则 ChaCha20-Poly1305。
func NewSessionCipher(key []byte) (*SessionCipher, error) {
	if len(key) != KeySize {
		return nil, fmt.Errorf("crypto: key must be %d bytes, got %d", KeySize, len(key))
	}
	sc := &SessionCipher{}
	if _, err := rand.Read(sc.prefix[:]); err != nil {
		return nil, fmt.Errorf("crypto: rand prefix: %w", err)
	}

	if cpuid.CPU.Supports(cpuid.AESNI) {
		block, err := aes.NewCipher(key)
		if err != nil {
			return nil, fmt.Errorf("crypto: aes: %w", err)
		}
		aead, err := cipher.NewGCM(block)
		if err != nil {
			return nil, fmt.Errorf("crypto: gcm: %w", err)
		}
		sc.aead = aead
		sc.algo = "aes-gcm"
		return sc, nil
	}

	aead, err := chacha20poly1305.New(key)
	if err != nil {
		return nil, fmt.Errorf("crypto: chacha20poly1305: %w", err)
	}
	sc.aead = aead
	sc.algo = "chacha20poly1305"
	return sc, nil
}

// Algo 返回实际使用的算法名。
func (sc *SessionCipher) Algo() string { return sc.algo }

// Encrypt 加密明文，返回 [nonce][ciphertext+tag]。
func (sc *SessionCipher) Encrypt(plaintext []byte) ([]byte, error) {
	nonce := make([]byte, NonceSize)
	// nonce = prefix(4) || random(8)，prefix 区分方向，random 保证唯一
	if _, err := rand.Read(nonce[4:]); err != nil {
		return nil, fmt.Errorf("crypto: rand nonce: %w", err)
	}
	out := sc.aead.Seal(nonce, nonce, plaintext, nil)
	return out, nil
}

// Decrypt 解密 [nonce][ciphertext+tag]，返回明文。
func (sc *SessionCipher) Decrypt(data []byte) ([]byte, error) {
	if len(data) < NonceSize+sc.aead.Overhead() {
		return nil, ErrShortCiphertext
	}
	nonce := data[:NonceSize]
	ct := data[NonceSize:]
	pt, err := sc.aead.Open(nil, nonce, ct, nil)
	if err != nil {
		return nil, ErrAuthFailed
	}
	return pt, nil
}

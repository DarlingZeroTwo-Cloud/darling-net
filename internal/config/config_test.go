package config

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestSaveLoadRoundTrip(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "darling.json")

	c := Default()
	c.Name = "test-node"
	c.Token = "secret-token"
	c.Subnets = []string{"192.168.1.0/24", "10.0.0.0/8"}

	if err := Save(path, c); err != nil {
		t.Fatalf("Save: %v", err)
	}
	got, err := Load(path)
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	if got.Name != "test-node" || got.Token != "secret-token" {
		t.Fatalf("round-trip 不符: %+v", got)
	}
	if len(got.Subnets) != 2 {
		t.Fatalf("子网数不符: %v", got.Subnets)
	}
}

// TestAtomicSaveNoTempLeft 原子写不应在目录留下临时文件。
func TestAtomicSaveNoTempLeft(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "darling.json")
	if err := Save(path, Default()); err != nil {
		t.Fatalf("Save: %v", err)
	}
	entries, _ := os.ReadDir(dir)
	for _, e := range entries {
		if strings.HasPrefix(e.Name(), ".darling-") {
			t.Fatalf("残留临时文件: %s", e.Name())
		}
	}
	if _, err := os.Stat(path); err != nil {
		t.Fatalf("配置文件应存在: %v", err)
	}
}

// TestDefaultAutoDetect 默认配置应自动探测设备名与子网。
func TestDefaultAutoDetect(t *testing.T) {
	c := Default()
	if c.Name == "" {
		t.Fatal("默认设备名应自动探测（hostname），不应为空")
	}
	if len(c.Subnets) == 0 {
		t.Fatal("默认应自动枚举本地子网")
	}
	if strings.Contains(c.Name, ".") {
		t.Fatalf("设备名不应含域名: %q", c.Name)
	}
}

func TestLoadMissingHub(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "bad.json")
	if err := os.WriteFile(path, []byte(`{"room":"r"}`), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := Load(path); err == nil {
		t.Fatal("缺少 hub 应报错")
	}
}

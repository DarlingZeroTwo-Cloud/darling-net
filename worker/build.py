#!/usr/bin/env python3
"""Bundle src/*.js into a single Cloudflare Worker module (dist.js)."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / 'src'
ORDER = ['crypto.js', 'theme.js', 'admin.js', 'invite.js', 'login.js',
         'mobile.js', 'site.js', 'static.js', 'files.js', 'index.js']

parts = []
for name in ORDER:
    text = (SRC / name).read_text(encoding='utf-8')
    text = re.sub(r"^\s*import\s+.*?;\s*$", '', text, flags=re.M)
    text = re.sub(r"^export\s+default\s+\{", 'const worker = {', text, flags=re.M)
    text = re.sub(r"^export\s+", '', text, flags=re.M)
    parts.append(f"// === {name} ===\n{text.strip()}")

out = ROOT / 'dist.js'
out.write_text('\n\n'.join(parts) + '\n', encoding='utf-8')
print('built', out, out.stat().st_size, 'bytes')

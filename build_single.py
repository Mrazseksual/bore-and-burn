#!/usr/bin/env python3
"""Bundles /home/antigravity/bur-titan modular JS + PNG/JPG assets into a single standalone HTML file."""
import base64
import os
import re
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
JS_FILES = ['js/i18n.js', 'js/assets.js', 'js/rig.js', 'js/meta.js', 'js/perks.js', 'js/mine.js', 'js/app.js']


def to_data_uri(rel_path):
    full = os.path.join(ROOT, rel_path)
    if not os.path.isfile(full):
        return None
    ext = os.path.splitext(full)[1].lower()
    mime = 'image/webp' if ext == '.webp' else ('image/png' if ext == '.png' else 'image/jpeg')
    with open(full, 'rb') as f:
        b64 = base64.b64encode(f.read()).decode('ascii')
    return f'data:{mime};base64,{b64}'


def build(out_path):
    html = open(os.path.join(ROOT, 'index.html'), 'r', encoding='utf-8').read()
    chunks = []
    for jf in JS_FILES:
        code = open(os.path.join(ROOT, jf), 'r', encoding='utf-8').read()
        if jf == 'js/assets.js':
            def repl(m):
                rel = m.group(1)
                uri = to_data_uri(rel)
                return f"'{uri}'" if uri else m.group(0)
            code = re.sub(r"'(assets/[^']+\.(?:png|jpg|jpeg|webp))'", repl, code)
        chunks.append(f'// --- {jf} ---\n' + code)

    bundled_js = '\n\n'.join(chunks)
    script_block = f'<script>\n{bundled_js}\n</script>'
    # Replace the external <script src="js/..."></script> tags with inline bundle
    out_html = re.sub(
        r'(\s*<script src="js/[^"]+"></script>\s*)+',
        lambda _: '\n' + script_block + '\n',
        html,
        count=1
    )
    with open(out_path, 'w', encoding='utf-8') as f:
        f.write(out_html)
    print(f'Built {out_path} ({len(out_html)} bytes)')


if __name__ == '__main__':
    target = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'dist_single.html')
    build(target)

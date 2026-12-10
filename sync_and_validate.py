#!/usr/bin/env python3
"""
sync_and_validate.py — Espelhamento automático (raiz -> public/) e blindagem técnica do EDM Professor.

Uso:
    python sync_and_validate.py
    python sync_and_validate.py --update-footer
"""

import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).parent.resolve()
PUBLIC = ROOT / "public"

ROOT_FILES = [
    "index.html",
    "avaliacao.html",
    "respostas_avaliacao.html",
    "batatais-theme.css",
    "batatais-a11y.js",
]

ASSET_DIRS = ["css", "js"]

SCRIPT_TAG_RE = re.compile(r"<script\b([^>]*)>([\s\S]*?)</script>", re.IGNORECASE)
FORBIDDEN_IN_SCRIPT_RE = re.compile(r"</(body|html|head|style)>", re.IGNORECASE)


def sync_to_public():
    synced = []
    PUBLIC.mkdir(exist_ok=True)

    for rel in ROOT_FILES:
        src = ROOT / rel
        if src.exists():
            dst = PUBLIC / rel
            shutil.copy2(src, dst)
            synced.append(rel)

    for folder in ASSET_DIRS:
        src_dir = ROOT / folder
        if not src_dir.exists():
            continue
        dst_dir = PUBLIC / folder
        dst_dir.mkdir(parents=True, exist_ok=True)
        for src in sorted(src_dir.glob("*")):
            if src.is_file():
                dst = dst_dir / src.name
                shutil.copy2(src, dst)
                synced.append(f"{folder}/{src.name}")

    return synced


def run_node_check(code: str, is_module: bool, label: str):
    suffix = ".mjs" if is_module else ".js"
    fd, tmp_path = tempfile.mkstemp(prefix="edm_chk_", suffix=suffix)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(code)
        res = subprocess.run(
            ["node", "--check", tmp_path],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        if res.returncode != 0:
            print(f"[ERRO DE SINTAXE] {label}:\n{res.stderr or res.stdout}", file=sys.stderr)
            return False
        return True
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


def validate_js_files():
    ok = True
    checked = 0
    candidates = [ROOT / "batatais-a11y.js"] + sorted((ROOT / "js").glob("*.js")) if (ROOT / "js").exists() else [ROOT / "batatais-a11y.js"]
    for js_file in candidates:
        if not js_file.exists():
            continue
        content = js_file.read_text(encoding="utf-8")
        is_mod = bool(re.search(r"^\s*(export|import)\b", content, re.MULTILINE))
        label = str(js_file.relative_to(ROOT))
        if not run_node_check(content, is_mod, label):
            ok = False
        else:
            checked += 1
            print(f"  [OK] {label} ({'ESM' if is_mod else 'JS'}, {len(content):,} chars)")
    return ok, checked


def validate_html_scripts():
    ok = True
    checked = 0
    for html_name in ["index.html", "avaliacao.html", "respostas_avaliacao.html"]:
        html_path = ROOT / html_name
        if not html_path.exists():
            continue
        html = html_path.read_text(encoding="utf-8")
        for idx, match in enumerate(SCRIPT_TAG_RE.finditer(html), start=1):
            attrs, body = match.group(1), match.group(2)
            if not body.strip():
                continue
            forbidden = FORBIDDEN_IN_SCRIPT_RE.findall(body)
            if forbidden:
                print(
                    f"[ERRO] {html_name} script#{idx} contém tag literal de fechamento proibida: {forbidden}",
                    file=sys.stderr,
                )
                ok = False
                continue
            is_mod = "module" in attrs.lower()
            label = f"{html_name} script#{idx}"
            if not run_node_check(body, is_mod, label):
                ok = False
            else:
                checked += 1
                print(f"  [OK] {label} ({'ESM' if is_mod else 'JS'}, {len(body):,} chars)")
    return ok, checked


def verify_parity(synced_rel_paths):
    ok = True
    for rel in synced_rel_paths:
        src = ROOT / rel
        dst = PUBLIC / rel
        if not dst.exists() or src.read_bytes() != dst.read_bytes():
            print(f"[ERRO DE SINCRONIA] {rel} difere de public/{rel}", file=sys.stderr)
            ok = False
    return ok


def main():
    print("1. Espelhando arquivos da raiz para public/...")
    synced = sync_to_public()
    print(f"   {len(synced)} arquivo(s) sincronizado(s): {', '.join(synced)}")

    print("2. Validando arquivos .js externos (node --check)...")
    js_ok, js_count = validate_js_files()

    print("3. Validando blocos <script> em HTML + checando tags proibidas...")
    html_ok, html_count = validate_html_scripts()

    print("4. Verificando paridade 1:1 com public/...")
    parity_ok = verify_parity(synced)

    if not (js_ok and html_ok and parity_ok):
        print("\nFALHA NA VALIDAÇÃO! Corrija os erros acima antes de fazer commit.", file=sys.stderr)
        sys.exit(1)

    if "--update-footer" in sys.argv:
        print("5. Atualizando rodapé oficial (update_footer_info.py)...")
        subprocess.run([sys.executable, str(ROOT / "update_footer_info.py")], check=True)
        sync_to_public()

    print(f"\nSUCESSO TOTAL: {js_count} arquivo(s) JS + {html_count} bloco(s) <script> validados e {len(synced)} arquivo(s) em sincronia 1:1 com public/.")


if __name__ == "__main__":
    main()

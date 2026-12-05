#!/usr/bin/env python3
"""
Antigravity Custom Loading Screen — Pure-Python ASAR Patcher.

Replaces `dist/loadingOverlay.js` inside Antigravity's `app.asar` while
preserving all other packed files, unpacked native modules, executable flags,
and updating SHA-256 ASAR integrity metadata.

Zero external dependencies (Python 3.8+ standard library only).
"""

import argparse
import hashlib
import json
import os
import platform
import shutil
import struct
import sys

BLOCK_SIZE = 4 * 1024 * 1024  # 4 MiB standard Electron ASAR integrity block size
TARGET_REL = "dist/loadingOverlay.js"


def default_asar_path() -> str:
    system = platform.system()
    if system == "Windows":
        return os.path.expandvars(r"%LOCALAPPDATA%\Programs\antigravity\resources\app.asar")
    if system == "Darwin":
        return "/Applications/Antigravity.app/Contents/Resources/app.asar"
    return "/opt/Antigravity/resources/app.asar"


def compute_integrity(data: bytes) -> dict:
    full_hash = hashlib.sha256(data).hexdigest()
    blocks = []
    if len(data) == 0:
        blocks.append(hashlib.sha256(b"").hexdigest())
    else:
        for i in range(0, len(data), BLOCK_SIZE):
            blocks.append(hashlib.sha256(data[i : i + BLOCK_SIZE]).hexdigest())
    return {
        "algorithm": "SHA256",
        "hash": full_hash,
        "blockSize": BLOCK_SIZE,
        "blocks": blocks,
    }


def read_asar(path: str):
    with open(path, "rb") as f:
        u0, u1, u2, u3 = struct.unpack("<IIII", f.read(16))
        if u0 != 4:
            raise ValueError(f"Invalid ASAR header (expected u0=4, got {u0})")
        header = json.loads(f.read(u3).decode("utf-8"))
        data_offset = 8 + u1
        f.seek(data_offset)
        data = f.read()
    return header, data


def patch_asar(
    src_asar: str,
    overlay_js: str,
    out_asar: str,
    target_rel: str = TARGET_REL,
    preset: str = "xiaokun",
) -> None:
    if not os.path.isfile(src_asar):
        raise FileNotFoundError(f"Source app.asar not found: {src_asar}")
    if not os.path.isfile(overlay_js):
        raise FileNotFoundError(f"Overlay JS not found: {overlay_js}")

    header, orig_data = read_asar(src_asar)
    with open(overlay_js, "r", encoding="utf-8") as f:
        js_text = f.read()

    if preset in ("xiaokun", "amara", "antigravity"):
        marker = "const ACTIVE_GREETING_PRESET = 'xiaokun';"
        if marker in js_text:
            js_text = js_text.replace(marker, f"const ACTIVE_GREETING_PRESET = '{preset}';", 1)
    new_bytes = js_text.encode("utf-8")

    chunks = []
    cur_offset = 0
    replaced = False

    def rebuild(node: dict, prefix: str = "") -> None:
        nonlocal cur_offset, replaced
        if "files" in node:
            for k, v in node["files"].items():
                rebuild(v, f"{prefix}/{k}" if prefix else k)
            return

        if node.get("unpacked"):
            return

        if prefix == target_rel:
            blob = new_bytes
            node["offset"] = str(cur_offset)
            node["size"] = len(blob)
            if "integrity" in node:
                node["integrity"] = compute_integrity(blob)
            chunks.append(blob)
            cur_offset += len(blob)
            replaced = True
        else:
            old_off = int(node["offset"])
            old_size = int(node["size"])
            blob = orig_data[old_off : old_off + old_size]
            if len(blob) != old_size:
                raise ValueError(f"Truncated ASAR entry {prefix}: expected {old_size}, got {len(blob)}")
            node["offset"] = str(cur_offset)
            chunks.append(blob)
            cur_offset += old_size

    rebuild(header)
    if not replaced:
        raise KeyError(f"Entry '{target_rel}' not found inside {src_asar}")

    json_bytes = json.dumps(header, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    str_len = len(json_bytes)
    pad_len = (4 - (str_len % 4)) % 4
    u2 = 4 + str_len + pad_len
    u1 = 4 + u2
    u0 = 4

    tmp_out = out_asar + ".tmp"
    with open(tmp_out, "wb") as f:
        f.write(struct.pack("<IIII", u0, u1, u2, str_len))
        f.write(json_bytes)
        if pad_len:
            f.write(b"\x00" * pad_len)
        for chunk in chunks:
            f.write(chunk)
    os.replace(tmp_out, out_asar)

    # Full SHA-256 verification pass
    v_header, v_data = read_asar(out_asar)
    checked = 0
    unpacked_cnt = 0

    def verify(node: dict, prefix: str = "") -> None:
        nonlocal checked, unpacked_cnt
        if "files" in node:
            for k, v in node["files"].items():
                verify(v, f"{prefix}/{k}" if prefix else k)
            return
        if node.get("unpacked"):
            unpacked_cnt += 1
            return
        off = int(node["offset"])
        sz = int(node["size"])
        blob = v_data[off : off + sz]
        assert len(blob) == sz, f"Size mismatch on {prefix}"
        if "integrity" in node:
            actual = hashlib.sha256(blob).hexdigest()
            assert actual == node["integrity"]["hash"], f"SHA-256 mismatch on {prefix}"
        checked += 1

    verify(v_header)
    print(f"[OK] Patched ASAR written to: {out_asar}")
    print(f"[OK] Verified {checked} packed files (SHA-256 match) + {unpacked_cnt} unpacked entries preserved.")


def main() -> int:
    repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    parser = argparse.ArgumentParser(description="Patch Antigravity app.asar with a custom loading screen.")
    parser.add_argument("--asar", default=default_asar_path(), help="Path to source Antigravity app.asar")
    parser.add_argument("--overlay", default=os.path.join(repo_root, "src", "loadingOverlay.js"), help="Path to custom loadingOverlay.js")
    parser.add_argument("--out", default=os.path.join(repo_root, "app.asar.patched"), help="Output path for patched ASAR")
    parser.add_argument(
        "--preset",
        choices=["xiaokun", "amara", "antigravity"],
        default="xiaokun",
        help="Greeting preset: 'xiaokun' (default: Welcome Xiaokun), 'amara' (Welcome Amara), or 'antigravity' (Welcome Antigravity)",
    )
    parser.add_argument("--restore", action="store_true", help="Restore app.asar from app.asar.bak")
    args = parser.parse_args()

    if args.restore:
        bak = args.asar + ".bak"
        if not os.path.isfile(bak):
            print(f"[ERROR] Backup file not found: {bak}", file=sys.stderr)
            return 1
        shutil.copy2(bak, args.asar)
        print(f"[OK] Restored {args.asar} from {bak}")
        return 0

    patch_asar(args.asar, args.overlay, args.out, preset=args.preset)
    print(f"[OK] Active greeting preset: {args.preset}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

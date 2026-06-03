#!/usr/bin/env python3
"""
build.py — Şiir Kitabı statik site oluşturucusu
Çalıştırma: python3 build.py
"""

import os
import json
import shutil
import re
from pathlib import Path
import docx

BASE_DIR = Path(__file__).parent
POEMS_DIR = BASE_DIR / "şiirler"
PUBLIC_DIR = BASE_DIR / "public"
IMAGES_DIR = PUBLIC_DIR / "images"
MANIFEST_PATH = PUBLIC_DIR / "manifest.json"

TR_MAP = str.maketrans("çÇğĞıİöÖşŞüÜ", "cCgGiIoOsSuU")


def slugify(text: str) -> str:
    t = text.translate(TR_MAP).lower()
    t = re.sub(r"[^a-z0-9]+", "-", t)
    return t.strip("-")


def folder_number(name: str) -> int:
    m = re.match(r"^(\d+)", name)
    return int(m.group(1)) if m else 999


def find_image(folder: Path) -> Path | None:
    imgs = sorted(
        f for f in folder.iterdir()
        if f.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp")
    )
    return imgs[0] if imgs else None


def read_poem(docx_path: Path) -> tuple[str, list[str]]:
    doc = docx.Document(str(docx_path))
    raw = [p.text.strip() for p in doc.paragraphs]

    # remove trailing empties
    while raw and not raw[-1]:
        raw.pop()

    if not raw:
        return "", []

    # first non-empty paragraph = title (may have first stanza merged via \n)
    title_idx = next((i for i, t in enumerate(raw) if t), 0)
    first_para = raw[title_idx]

    if "\n" in first_para:
        # e.g. "GECE\nŞehir ışıkları\nsusmayı öğreniyor."
        nl = first_para.index("\n")
        title = first_para[:nl].strip()
        first_stanza = first_para[nl + 1:]
        body = [first_stanza] + raw[title_idx + 1:]
    else:
        title = first_para
        body = raw[title_idx + 1:]

    return title, body


def main() -> None:
    IMAGES_DIR.mkdir(parents=True, exist_ok=True)
    poems = []

    folders = sorted(
        (f for f in POEMS_DIR.iterdir() if f.is_dir()),
        key=lambda f: folder_number(f.name),
    )

    for folder in folders:
        docx_files = list(folder.glob("*.docx"))
        if not docx_files:
            print(f"  UYARI: docx bulunamadı — {folder.name}")
            continue

        img_src = find_image(folder)
        if not img_src:
            print(f"  UYARI: görsel bulunamadı — {folder.name}")
            continue

        title, body = read_poem(docx_files[0])

        if not title:
            m = re.match(r"^\d+\)\s*(.+)$", folder.name)
            title = m.group(1) if m else folder.name

        num = folder_number(folder.name)
        dest_name = f"{num:02d}-{slugify(title)}{img_src.suffix.lower()}"
        shutil.copy2(img_src, IMAGES_DIR / dest_name)

        poems.append({
            "id": num,
            "title": title,
            "image": f"images/{dest_name}",
            "body": body,
        })
        print(f"  {num:2d}. {title}")

    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump({"poems": poems}, f, ensure_ascii=False, indent=2)

    print(f"\nTamamlandı! {len(poems)} şiir → public/manifest.json")
    print("Önizleme: cd public && python3 -m http.server 8080")


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""
Stock Studio — PC Batch AI Photo Studio (Google Gemini API)
===========================================================
Snap just 1 photo per product on your phone (using stock-studio.apk offline),
export the ZIP, and run this script on your PC to batch-generate all missing
studio views and rebuild inventory.csv, woocommerce.csv, and backup.json.

Zero third-party pip packages required (Python 3.9+ stdlib only).

Usage:
  set GEMINI_API_KEY=AIza...
  python ai_studio.py stock-studio-2026-12-01.zip

Options:
  --model MODEL        Gemini image model (default: gemini-nano-banana-2.1)
                       Alternatives: gemini-3.1-flash-image, gemini-2.5-flash-image
  --style STYLE        white | boutique | match (default: white)
  --clean-hero         Also generate a clean studio hero shot ("studio") from photo #1
  --autofill           Also fill missing descriptions/materials/genders via gemini-2.5-flash
  --skip-slots LIST    Comma-separated slot IDs to skip (e.g. sole,label,stamp)
  --woo-base-url URL   Optional WordPress media base URL for woocommerce.csv
  --extract-photos     Also extract all photos to a preview folder next to the output ZIP
  --delay SEC          Seconds between API calls (default: 1.0)
"""

import argparse
import base64
import csv
import getpass
import io
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

BUILTIN_TYPES = {
    "shoes": {
        "label": "Shoes", "folder": "Shoes", "unit": "pair", "units": "pairs",
        "slots": [("side", "Side"), ("top", "Top"), ("sole", "Sole"), ("pair", "Pair")],
    },
    "ties": {
        "label": "Ties", "folder": "Ties", "unit": "pc", "units": "pcs",
        "slots": [("full", "Full View"), ("pattern", "Pattern / Knot"), ("label", "Back / Label"), ("box", "Box / Set")],
    },
    "belts": {
        "label": "Belts", "folder": "Belts", "unit": "pc", "units": "pcs",
        "slots": [("buckle", "Buckle"), ("full", "Full Belt"), ("strap", "Strap Detail"), ("stamp", "Size Stamp")],
    },
    "jewelry": {
        "label": "Bracelets", "folder": "Bracelets-Jewelry", "unit": "pc", "units": "pcs",
        "slots": [("front", "Front"), ("clasp", "Clasp / Back"), ("detail", "Close-up"), ("box", "Box / Worn")],
    },
    "bags": {
        "label": "Bags", "folder": "Bags-Wallets", "unit": "pc", "units": "pcs",
        "slots": [("front", "Front"), ("inside", "Inside"), ("back", "Side / Back"), ("logo", "Logo / Tag")],
    },
    "accessories": {
        "label": "Other", "folder": "Accessories", "unit": "pc", "units": "pcs",
        "slots": [("front", "Front"), ("back", "Back"), ("detail", "Detail"), ("tag", "Tag / Box")],
    },
}

SLOT_PROMPTS = {
    "side": "clean lateral side profile view of the exact same shoe, facing right, showing the full silhouette, sole height, and upper stitching",
    "top": "top-down overhead view looking straight down at the exact same shoe, showing toe box shape, laces/vamp, and collar",
    "sole": "angled bottom outsole view of the exact same shoe showing a realistic matching outsole",
    "pair": "three-quarter studio hero view showing the matching left and right pair of this exact shoe positioned neatly side-by-side",
    "full": "full-length neatly styled front view of the exact same tie/item laid flat and straight",
    "pattern": "macro close-up detail shot highlighting the exact fabric weave, pattern, texture, and craftsmanship",
    "label": "clean reverse/back view of the exact same item showing neat tailoring and construction",
    "box": "elevated luxury boutique presentation shot of the exact same item neatly folded/displayed as a gift set",
    "buckle": "crisp close-up front angle focused on the exact belt buckle, hardware finish, and leather keeper loop",
    "full_belt": "full coiled or neatly arranged studio shot showing the entire length of the exact same belt and its buckle",
    "strap": "macro close-up detail view of the exact leather grain, edge stitching, and holes along the belt strap",
    "stamp": "clean inner-side view of the exact same belt showing the smooth interior lining",
    "front": "clean straight-on front e-commerce studio hero view of the exact same product",
    "clasp": "close-up view focused on the clasp, closure, and back hardware of the exact same piece",
    "detail": "macro close-up detail shot highlighting the exact material finish, texture, and craftsmanship",
    "inside": "open interior view showing neat compartments and lining matching the exact same bag/wallet",
    "back": "clean rear/back studio view of the exact same product matching its exact material and colour",
    "logo": "close-up craftsmanship detail view showing stitching, trim, and hardware of the exact same product",
    "tag": "styled boutique packaging presentation shot featuring the exact same product",
}


def clean_code(s: str) -> str:
    return re.sub(r"[^A-Za-z0-9._-]+", "-", (s or "").strip()).strip("-")


def load_api_key(cli_key: str | None) -> str:
    if cli_key:
        return cli_key.strip()
    if os.environ.get("GEMINI_API_KEY"):
        return os.environ["GEMINI_API_KEY"].strip()
    env_file = Path(__file__).resolve().parent / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = line.strip()
            if line.startswith("GEMINI_API_KEY="):
                return line.split("=", 1)[1].strip().strip('"').strip("'")
    print("No GEMINI_API_KEY found in environment or .env.")
    key = getpass.getpass("Paste your Gemini API key (from aistudio.google.com): ").strip()
    if not key:
        sys.exit("Cancelled: API key is required.")
    return key


def bg_prompt(style: str) -> str:
    if style == "boutique":
        return "on a warm minimalist soft light-gray boutique studio surface with gentle natural shadow"
    if style == "match":
        return "matching the same surface, lighting, and natural environment as the reference photo"
    return "on a clean pure white (#FFFFFF) seamless e-commerce photography studio background with soft natural contact shadow"


def guess_mime(filename: str) -> str:
    fn = filename.lower()
    if fn.endswith(".png"):
        return "image/png"
    if fn.endswith(".webp"):
        return "image/webp"
    return "image/jpeg"


def gemini_request(model: str, api_key: str, payload: dict, retries: int = 4) -> dict:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{urllib.parse.quote(model, safe='')}:generateContent"
    body = json.dumps(payload).encode("utf-8")
    for attempt in range(retries):
        req = urllib.request.Request(
            url,
            data=body,
            headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8", errors="ignore")
            if e.code in (429, 500, 503) and attempt + 1 < retries:
                wait = (2 ** attempt) * 3
                print(f"    [rate limit / transient HTTP {e.code}] retrying in {wait}s...")
                time.sleep(wait)
                continue
            raise RuntimeError(f"HTTP {e.code}: {err_body[:300]}") from e
    raise RuntimeError("Exceeded retry limit")


def generate_image(api_key: str, model: str, ref_bytes: bytes, ref_mime: str, prompt: str) -> tuple[bytes, str]:
    payload = {
        "contents": [{
            "parts": [
                {"inlineData": {"mimeType": ref_mime, "data": base64.b64encode(ref_bytes).decode("ascii")}},
                {"text": prompt},
            ]
        }],
        "generationConfig": {"responseModalities": ["TEXT", "IMAGE"]},
    }
    data = gemini_request(model, api_key, payload)
    parts = data.get("candidates", [{}])[0].get("content", {}).get("parts", [])
    for part in parts:
        inline = part.get("inlineData")
        if inline and inline.get("data"):
            return base64.b64decode(inline["data"]), inline.get("mimeType", "image/jpeg")
    raise RuntimeError("Gemini returned no image in response")


def autofill_product(api_key: str, ref_bytes: bytes, ref_mime: str, product: dict, type_label: str) -> dict:
    prompt = (
        f"Inspect this retail product photo ({type_label}) and return ONLY a JSON object with keys: "
        '{"material": "", "gender": "Men|Women|Unisex|Kids", "notes": "1-2 sentence e-commerce description"}.'
    )
    payload = {
        "contents": [{
            "parts": [
                {"inlineData": {"mimeType": ref_mime, "data": base64.b64encode(ref_bytes).decode("ascii")}},
                {"text": prompt},
            ]
        }],
        "generationConfig": {"responseMimeType": "application/json"},
    }
    data = gemini_request("gemini-2.5-flash", api_key, payload)
    txt = data.get("candidates", [{}])[0].get("content", {}).get("parts", [{}])[0].get("text", "{}")
    txt = re.sub(r"^```json\s*|\s*```$", "", txt.strip())
    return json.loads(txt)


def build_types_map(backup: dict) -> dict:
    types = {k: dict(v) for k, v in BUILTIN_TYPES.items()}
    tax = backup.get("customTaxonomy") or {}
    for ct in tax.get("types") or []:
        tid = ct.get("id")
        if not tid:
            continue
        slots = [(s["id"], s["label"]) for s in (ct.get("slots") or []) if s.get("id")]
        if not slots:
            slots = [("front", "Front"), ("back", "Back"), ("detail", "Detail"), ("tag", "Tag / Box")]
        types[tid] = {
            "label": ct.get("label") or tid,
            "folder": ct.get("folder") or clean_code(ct.get("label") or tid) or "Custom",
            "unit": "pair" if ct.get("unit") == "pair" else "pc",
            "units": "pairs" if ct.get("unit") == "pair" else "pcs",
            "slots": slots,
        }
    return types


def make_photo_path(p: dict, v: dict, slot_id: str, tinfo: dict, flat: bool) -> str:
    color_part = f"_{clean_code(v.get('color', ''))}" if v.get("color") else ""
    fname = f"{clean_code(p.get('sku', 'item'))}{color_part}_{clean_code(slot_id)}.jpg"
    return f"photos/{fname}" if flat else f"photos/{tinfo['folder']}/{fname}"


def rebuild_inventory_csv(products: list[dict], types: dict) -> str:
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\r\n")
    w.writerow([
        "SKU", "Name", "Type", "Category", "Brand", "Gender", "Material", "Condition",
        "Cost Price", "Selling Price", "Margin %", "Location", "Barcode", "Notes",
        "Variant / Colour", "Sizing Mode", "Size", "Qty", "Unit", "Photo Files",
    ])
    for p in products:
        t = types.get(p.get("type"), types["accessories"])
        margin = ""
        try:
            pr, co = float(p.get("price") or ""), float(p.get("costPrice") or "")
            if pr > 0:
                margin = f"{round(((pr - co) / pr) * 100)}%"
        except ValueError:
            pass
        for v in p.get("variants") or []:
            photos = " | ".join((v.get("photoFiles") or {}).values())
            vloc = (v.get("location") or p.get("location") or "").strip()
            if p.get("sizeMode") == "onesize":
                w.writerow([
                    p.get("sku", ""), p.get("name", ""), t["label"], p.get("category", ""), p.get("brand", ""),
                    p.get("gender", ""), p.get("material", ""), p.get("condition", ""),
                    p.get("costPrice", ""), p.get("price", ""), margin, vloc,
                    p.get("barcode", ""), p.get("notes", ""), v.get("color", ""), "One Size", "One Size",
                    v.get("qty", 0), t["units"], photos,
                ])
            else:
                sizes = v.get("sizes") or [{"size": "", "qty": 0}]
                for s in sizes:
                    sloc = (s.get("location") or vloc or "").strip()
                    w.writerow([
                        p.get("sku", ""), p.get("name", ""), t["label"], p.get("category", ""), p.get("brand", ""),
                        p.get("gender", ""), p.get("material", ""), p.get("condition", ""),
                        p.get("costPrice", ""), p.get("price", ""), margin, sloc,
                        p.get("barcode", ""), p.get("notes", ""), v.get("color", ""), "Sized", s.get("size", ""),
                        s.get("qty", 0), t["units"], photos,
                    ])
    return "\ufeff" + buf.getvalue()


def rebuild_woo_csv(products: list[dict], types: dict, base_url: str) -> str:
    base_url = (base_url or "").strip().rstrip("/")
    def img_ref(rel: str) -> str:
        fn = rel.split("/")[-1]
        return f"{base_url}/{fn}" if base_url else fn

    buf = io.StringIO()
    w = csv.writer(buf, lineterminator="\r\n")
    w.writerow([
        "Type", "SKU", "Name", "Published", "Is featured?", "Visibility in catalog",
        "Short description", "Description", "In stock?", "Stock", "Regular price",
        "Categories", "Images", "Parent",
        "Attribute 1 name", "Attribute 1 value(s)", "Attribute 1 visible", "Attribute 1 global",
        "Attribute 2 name", "Attribute 2 value(s)", "Attribute 2 visible", "Attribute 2 global",
        "Meta: _cost_price", "Meta: _shelf_location", "Meta: _barcode", "Meta: _brand",
        "Meta: _material", "Meta: _gender", "Meta: _condition",
    ])
    for p in products:
        t = types.get(p.get("type"), types["accessories"])
        cat_str = f"{t['label']} > {p['category']}" if p.get("category") else t["label"]
        short_desc = " · ".join(x for x in [p.get("brand"), p.get("material"), p.get("gender"), p.get("condition")] if x)
        variants = p.get("variants") or []
        all_imgs = [img_ref(rel) for v in variants for rel in (v.get("photoFiles") or {}).values()]
        has_sizes = p.get("sizeMode") == "sized" and any(v.get("sizes") for v in variants)
        is_variable = len(variants) > 1 or has_sizes

        if not is_variable:
            qty = sum(int(v.get("qty") or 0) for v in variants)
            col = variants[0].get("color", "") if variants else ""
            w.writerow([
                "simple", p.get("sku", ""), p.get("name", ""), 1, 0, "visible",
                short_desc, p.get("notes", ""), 1 if qty > 0 else 0, qty, p.get("price", ""),
                cat_str, ", ".join(all_imgs), "",
                "Colour" if col else "", col, 1 if col else "", 1 if col else "",
                "", "", "", "",
                p.get("costPrice", ""), p.get("location", ""), p.get("barcode", ""),
                p.get("brand", ""), p.get("material", ""), p.get("gender", ""), p.get("condition", ""),
            ])
            continue

        colors = list(dict.fromkeys((v.get("color") or "Default") for v in variants))
        sizes = list(dict.fromkeys(s.get("size", "") for v in variants for s in (v.get("sizes") or []) if s.get("size"))) if has_sizes else []
        use_color = len(variants) > 1 or any(c != "Default" for c in colors)
        total_qty = sum(
            sum(int(s.get("qty") or 0) for s in (v.get("sizes") or [])) if has_sizes else int(v.get("qty") or 0)
            for v in variants
        )
        w.writerow([
            "variable", p.get("sku", ""), p.get("name", ""), 1, 0, "visible",
            short_desc, p.get("notes", ""), 1 if total_qty > 0 else 0, "", "",
            cat_str, ", ".join(all_imgs), "",
            "Colour" if use_color else "", ", ".join(colors) if use_color else "", 1 if use_color else "", 1 if use_color else "",
            "Size" if has_sizes else "", ", ".join(sizes) if has_sizes else "", 1 if has_sizes else "", 1 if has_sizes else "",
            p.get("costPrice", ""), p.get("location", ""), p.get("barcode", ""),
            p.get("brand", ""), p.get("material", ""), p.get("gender", ""), p.get("condition", ""),
        ])
        for v in variants:
            vc = v.get("color") or "Default"
            vimgs = ", ".join(img_ref(rel) for rel in (v.get("photoFiles") or {}).values())
            entries = (v.get("sizes") or [{"size": "One Size", "qty": 0}]) if has_sizes else [{"size": "", "qty": int(v.get("qty") or 0)}]
            for e in entries:
                parts = [p.get("sku", ""), clean_code(vc) if use_color else "", clean_code(e["size"]) if e["size"] else ""]
                vsku = "-".join(x for x in parts if x)
                vtitle = " - ".join(x for x in [p.get("name", ""), vc if use_color else "", e["size"]] if x)
                w.writerow([
                    "variation", vsku, vtitle, 1, 0, "visible",
                    "", "", 1 if int(e["qty"]) > 0 else 0, int(e["qty"]), p.get("price", ""),
                    "", vimgs, p.get("sku", ""),
                    "Colour" if use_color else "", vc if use_color else "", "", 1 if use_color else "",
                    "Size" if has_sizes else "", e["size"] if has_sizes else "", "", 1 if has_sizes else "",
                    p.get("costPrice", ""), (v.get("location") or p.get("location") or "").strip(), "", "", "", "", "",
                ])
    return "\ufeff" + buf.getvalue()


def main():
    ap = argparse.ArgumentParser(description="Batch-generate missing product views from a Stock Studio ZIP using Google Gemini.")
    ap.add_argument("zip_file", help="Path to exported stock-studio-YYYY-MM-DD.zip")
    ap.add_argument("--api-key", help="Gemini API key (or set GEMINI_API_KEY env var)")
    ap.add_argument("--model", default="gemini-nano-banana-2.1", help="Gemini image model (default: gemini-nano-banana-2.1)")
    ap.add_argument("--style", choices=["white", "boutique", "match"], default="white", help="Studio background style")
    ap.add_argument("--clean-hero", action="store_true", help="Also generate a clean studio hero shot from the first photo")
    ap.add_argument("--autofill", action="store_true", help="Also auto-fill missing material/gender/description")
    ap.add_argument("--skip-slots", default="", help="Comma-separated slot IDs to skip (e.g. sole,label,stamp)")
    ap.add_argument("--woo-base-url", default="", help="Optional WordPress media base URL for woocommerce.csv")
    ap.add_argument("--extract-photos", action="store_true", help="Extract all photos into a preview folder next to output ZIP")
    ap.add_argument("--delay", type=float, default=1.0, help="Delay in seconds between API calls (default: 1.0)")
    ap.add_argument("--out", help="Output ZIP path (default: <input>_ai.zip)")
    args = ap.parse_args()

    in_path = Path(args.zip_file).resolve()
    if not in_path.exists():
        sys.exit(f"File not found: {in_path}")

    api_key = load_api_key(args.api_key)
    skip_slots = {s.strip().lower() for s in args.skip_slots.split(",") if s.strip()}
    out_path = Path(args.out).resolve() if args.out else in_path.with_name(in_path.stem + "_ai.zip")

    photos_bytes: dict[str, bytes] = {}
    with zipfile.ZipFile(in_path, "r") as zf:
        if "backup.json" not in zf.namelist():
            sys.exit("This ZIP does not contain backup.json. Export a Full ZIP from Stock Studio first.")
        backup = json.loads(zf.read("backup.json").decode("utf-8"))
        for name in zf.namelist():
            if name.startswith("photos/") and not name.endswith("/"):
                photos_bytes[name] = zf.read(name)

    types = build_types_map(backup)
    products = backup.get("products") or []
    flat = all(len(k.split("/")) == 2 for k in photos_bytes.keys()) if photos_bytes else False

    total_generated = 0
    total_filled = 0
    print(f"Loaded {len(products)} products from {in_path.name} (model={args.model}, style={args.style})")

    for idx, p in enumerate(products, 1):
        tinfo = types.get(p.get("type"), types["accessories"])
        for v in p.get("variants") or []:
            pfiles = v.setdefault("photoFiles", {})
            ai_slots = set(v.get("aiSlots") or [])

            # Pick an original real photo as reference
            ref_slot = next((k for k in pfiles if k not in ai_slots and pfiles[k] in photos_bytes), None)
            if not ref_slot:
                ref_slot = next((k for k in pfiles if pfiles[k] in photos_bytes), None)
            if not ref_slot:
                print(f"[{idx}/{len(products)}] {p.get('name')} ({v.get('color') or 'Default'}) — skipped (no reference photo)")
                continue

            ref_rel = pfiles[ref_slot]
            ref_data = photos_bytes[ref_rel]
            ref_mime = guess_mime(ref_rel)

            # Optional autofill
            if args.autofill and (not p.get("notes") or not p.get("material") or not p.get("gender")):
                print(f"[{idx}/{len(products)}] {p.get('name')} — auto-filling details...")
                try:
                    info = autofill_product(api_key, ref_data, ref_mime, p, tinfo["label"])
                    if not p.get("material") and info.get("material"):
                        p["material"] = str(info["material"]).strip()
                    if not p.get("gender") and info.get("gender") in ("Men", "Women", "Unisex", "Kids"):
                        p["gender"] = info["gender"]
                    if not p.get("notes") and info.get("notes"):
                        p["notes"] = str(info["notes"]).strip()
                    total_filled += 1
                except Exception as exc:
                    print(f"    ! autofill failed: {exc}")

            # Build list of slots to generate
            to_gen = []
            if args.clean_hero and "studio" not in pfiles:
                to_gen.append(("studio", "Studio Hero"))
            for sid, slbl in tinfo["slots"]:
                if sid not in pfiles and sid.lower() not in skip_slots:
                    to_gen.append((sid, slbl))

            if not to_gen:
                print(f"[{idx}/{len(products)}] {p.get('name')} ({v.get('color') or 'Default'}) — already complete")
                continue

            print(f"[{idx}/{len(products)}] {p.get('name')} ({v.get('color') or 'Default'}) — generating {len(to_gen)} view(s): {', '.join(lbl for _, lbl in to_gen)}")
            desc = ", ".join(x for x in [p.get("brand"), p.get("name"), p.get("category") or tinfo["label"], v.get("color"), p.get("material")] if x)

            for sid, slbl in to_gen:
                if sid == "studio":
                    prompt = (
                        "Transform this reference photo into a crisp, professional e-commerce hero photograph of the exact same product from the same angle. "
                        f"Remove all background clutter, hands, or counter and place it {bg_prompt(args.style)}. "
                        "Preserve every exact detail, colour, texture, stitching, and proportion. No text or watermarks."
                    )
                else:
                    skey = "full_belt" if (p.get("type") == "belts" and sid == "full") else sid
                    angle = SLOT_PROMPTS.get(skey, f"clean {slbl.lower()} angle studio product photograph of the exact same item")
                    prompt = (
                        f"Using the reference photo, generate a photorealistic commercial e-commerce product photograph showing a {angle}. "
                        f"Product context: {desc}. "
                        "Keep the exact same product design, colours, patterns, material texture, hardware, and proportions — do not invent new logos or change colours. "
                        f"Place it {bg_prompt(args.style)}. Sharp focus, softbox lighting, centered 4:3 composition, no text, no watermarks, no hands."
                    )
                try:
                    img_bytes, _ = generate_image(api_key, args.model, ref_data, ref_mime, prompt)
                    rel = make_photo_path(p, v, sid, tinfo, flat)
                    photos_bytes[rel] = img_bytes
                    pfiles[sid] = rel
                    ai_slots.add(sid)
                    total_generated += 1
                    print(f"    ✓ {slbl} -> {rel} ({len(img_bytes):,} bytes)")
                except Exception as exc:
                    print(f"    ✗ {slbl} failed: {exc}")
                if args.delay > 0:
                    time.sleep(args.delay)

            v["aiSlots"] = sorted(ai_slots)

    # Write upgraded ZIP
    with zipfile.ZipFile(out_path, "w", compression=zipfile.ZIP_DEFLATED) as out_z:
        out_z.writestr("inventory.csv", rebuild_inventory_csv(products, types).encode("utf-8"))
        out_z.writestr("woocommerce.csv", rebuild_woo_csv(products, types, args.woo_base_url).encode("utf-8"))
        out_z.writestr("backup.json", json.dumps(backup, indent=2).encode("utf-8"))
        for rel, data in photos_bytes.items():
            out_z.writestr(rel, data, compress_type=zipfile.ZIP_STORED)

    if args.extract_photos:
        preview_dir = out_path.with_name(out_path.stem + "_photos")
        for rel, data in photos_bytes.items():
            dest = preview_dir / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)
        print(f"Extracted preview photos to: {preview_dir}")

    print(f"\nDone! Generated {total_generated} AI photo(s), auto-filled {total_filled} product(s).")
    print(f"Saved upgraded archive: {out_path}")


if __name__ == "__main__":
    main()

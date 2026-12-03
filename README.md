# Stock Studio — Product & Photo Inventory Suite

Offline-first inventory capture for **shoes and accessories** (ties, belts, bracelets/jewelry, bags/wallets, plus any custom product types & categories you add), with Excel + WooCommerce exports and Google Gemini AI studio photo generation.

## Files in This Folder

- `stock-studio.apk` — Offline Android app (install directly on your Android phone; launcher name **Stock Desk**).
- `app/` — Mobile web app & PWA (`index.html`, `app.css`, `app.js`, `manifest.webmanifest`, `sw.js`, `jszip.min.js`, `zxing.min.js`).
- `ai_studio.py` — Zero-dependency PC batch script that takes your exported ZIP (with just 1 photo per product) and uses Google Gemini to generate all missing studio views + rebuild `inventory.csv`, `woocommerce.csv`, and `backup.json`.
- `local_studio_cleaner.py` — 100% free (`$0`, unlimited, offline) local PC studio background cleaner (`rembg` + `Pillow`) that strips messy shelf/hand backgrounds from every photo in a Stock Studio ZIP (or folder) and centers each product on a crisp pure-white `#FFFFFF` studio background with soft shadow.
- `build_apk.py` — Rebuilds and signs `stock-studio.apk` (JAR v1 + APK Signature Scheme v2) using the persistent signing key in `signing/`.

## Fastest Shop-Floor Workflow (1 Photo Per Product + AI)

1. **Capture on phone (`stock-studio.apk` or PWA)**:
   - Pick the product type (or tap **＋ Add Type** / **＋ Add category** for anything missing).
   - Enter name, price, stock, and snap **just 1 clear photo**.
   - Export **Full ZIP** from the Inventory tab.
2. **Generate all other studio views in bulk on PC**:
   - Get a Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).
   - Run in PowerShell:
     ```powershell
     $env:GEMINI_API_KEY="AIza..."
     python ai_studio.py stock-studio-2026-12-01.zip --extract-photos
     ```
   - Useful options:
     - `--clean-hero` — also create a clean pure-white studio hero shot from your first photo
     - `--autofill` — fill missing material, gender, and WooCommerce descriptions
     - `--skip-slots sole,label,stamp` — skip generating views where you prefer real photos only
     - `--style boutique` — warm light-gray studio background instead of pure white
     - `--model gemini-3.1-flash-image` — switch model (`gemini-nano-banana-2.1` default, or `gemini-3.1-flash-image`, `gemini-2.5-flash-image`)
3. **Or use Live AI directly in Chrome / PWA**:
   - Open `app/` via HTTPS (or localhost) in Chrome, tap **Settings (`⚙`) → Gemini AI Studio**, paste your API key, snap 1 photo, and tap **✨ Generate Missing Views**, **🪄 Clean Studio Shot**, or **📝 Auto-Fill Details**.

# MotionFrame — Android App & Google Play Store Guide

Ab MotionFrame **Google Play Store publishing** ke liye poori tarah ready hai:
- **GitHub Actions AAB & APK Workflow:** `.github/workflows/android-build.yml` (1 click me `.aab` + `.apk` build karta hai!)
- **GitHub Pages Web Workflow:** `.github/workflows/deploy.yml`
- **PWA Manifest + Service Worker:** `vite-plugin-pwa` (offline ready, standalone app)
- **App Icons & Play Store Feature Graphic:**
  - `public/pwa-192x192.png`, `public/pwa-512x512.png`, `public/pwa-maskable-512x512.png`
  - `public/feature-graphic.png` (**1024×500 PNG** — Play Console banner ready!)
  - `public/apple-touch-icon.png`, `public/icon.svg`, `public/favicon.ico`
- **Play Store Mandatory Policy Pages:**
  - `public/privacy-policy.html`
  - `public/delete-data.html`
- **Store Listing Copy-Paste Pack:** `play-store/STORE_LISTING.md`
- **Google Play TWA & Capacitor Config:** `twa-manifest.json`, `public/.well-known/assetlinks.json`, `capacitor.config.ts`
- **Release Keystore Helper:** `scripts/generate-keystore.sh`

---

## Method 1: GitHub Actions se `.aab` (Play Store) & `.apk` (Phone Install) Banana
1. Code ko GitHub par push karein.
2. **Unsigned APK + AAB (Turant Test karne ke liye):**
   - GitHub repo → **Actions** tab → **Build Android AAB & APK (Play Store)** → **Run workflow** click karein.
   - Complete hone par niche **Artifacts** se `MotionFrame-APK` (seedha phone me install karein) aur `MotionFrame-AAB` download kar lein.
3. **Signed Release `.aab` (Google Play Store upload ke liye):**
   - Apne computer par `bash scripts/generate-keystore.sh` chalayein → `motionframe-release.jks` banega.
   - GitHub repo → **Settings → Secrets and variables → Actions** me ye 4 secrets add karein:
     - `ANDROID_KEYSTORE_BASE64` (script ke output se Base64 string)
     - `ANDROID_KEYSTORE_PASSWORD`
     - `ANDROID_KEY_ALIAS` (`motionframe`)
     - `ANDROID_KEY_PASSWORD`
   - Ab dobara **Run workflow** chalayein → `version_name` (`1.0.0`) aur `version_code` (`1`) daalein.
   - Signed **`MotionFrame-release.aab`** download karke seedha **Google Play Console** par upload kar dein!

> Har naye Play Store update par `version_code` badhana zaroori hai (`1` → `2` → `3`...).
> `motionframe-release.jks` ko kabhi Git me commit na karein aur safe backup rakhein.

---

## Method 2: PWABuilder se Quick `.aab` (Zero Setup)
1. App ko **Publish** karein taaki public HTTPS URL live ho jaye.
2. [pwabuilder.com](https://www.pwabuilder.com) par live URL daalein → **Package for stores → Android → Generate Package**.
3. Package ID: `app.motionframe.studio`.
4. Play Console ke **App Integrity → App Signing** se SHA-256 copy karke `public/.well-known/assetlinks.json` me paste karein aur dobara publish karein.

---

## Google Play Console Checklist
- **Title, Short/Full Description, Data Safety & Content Rating:** `play-store/STORE_LISTING.md` se copy-paste karein.
- **Privacy Policy URL:** `https://<YOUR-LIVE-DOMAIN>/privacy-policy.html`
- **Data Deletion URL:** `https://<YOUR-LIVE-DOMAIN>/delete-data.html`
- **High-Res Icon (512×512):** `public/pwa-512x512.png`
- **Feature Graphic (1024×500):** `public/feature-graphic.png`
- **Screenshots:** App ke kam se kam 2 phone screenshots (16:9 ya 9:16) upload karein.

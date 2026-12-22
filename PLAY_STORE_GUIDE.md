# MotionFrame — Android App & Google Play Store Guide

Ab MotionFrame me Android + Play Store ke liye saari zaroori files add ho chuki hain:
- **PWA Manifest + Service Worker** (`vite-plugin-pwa`, offline ready, standalone app)
- **App Icons** (`public/pwa-192x192.png`, `public/pwa-512x512.png`, `public/pwa-maskable-512x512.png`, `public/apple-touch-icon.png`, `public/icon.svg`, `public/favicon.ico`)
- **In-App Install Button** (`Install App`) aur **Offline Mode Indicator**
- **Google Play TWA files**: `twa-manifest.json` aur `public/.well-known/assetlinks.json`
- **Android Studio / Capacitor config**: `capacitor.config.ts`

---

## Option 1: Sabse Aasan — PWABuilder se `.aab` (Play Store Ready)
1. Pehle app ko **Publish** karein taaki aapka public HTTPS URL live ho jaye.
2. [pwabuilder.com](https://www.pwabuilder.com) kholein aur apna live HTTPS URL dalein.
3. **Package for stores → Android → Generate Package** click karein (Package ID: `app.motionframe.studio`).
4. Download zip se **`.aab` (Android App Bundle)** aur **`signing.keystore`** mil jayega.
5. **Google Play Console** me upload karein → **Setup → App Integrity → App Signing** se **SHA-256 certificate fingerprint** copy karein.
6. Wo SHA-256 `public/.well-known/assetlinks.json` me `REPLACE_WITH_PLAY_CONSOLE_APP_SIGNING_SHA256_FINGERPRINT` ki jagah daal kar app dobara publish kar dein — isse browser address bar bilkul hat jayegi aur app 100% native dikhegi.

---

## Option 2: Bubblewrap CLI (Official Google TWA Tool)
```bash
npm install -g @bubblewrap/cli
bubblewrap update
bubblewrap build
```
Output me `app-release-bundle.aab` ban jayega, jise seedha Google Play Console par upload kar sakte hain.

---

## Option 3: Capacitor + Android Studio (Native APK/AAB)
Agar aap fully bundled Android Studio project chahte hain:
```bash
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```
Android Studio me **Build → Generate Signed Bundle / APK → Android App Bundle (.aab)** select karein.

---

## Play Store Submission Checklist
- **High-res Icon**: `public/pwa-512x512.png` (512×512 PNG — ready!)
- **Package ID**: `app.motionframe.studio` (chahein to `twa-manifest.json` & `capacitor.config.ts` me badal sakte hain)
- **Feature Graphic**: 1024×500 banner image upload karein
- **Screenshots**: kam se kam 2 phone screenshots (16:9 ya 9:16)
- **Privacy Policy URL**: Google Play Console me simple privacy policy page link add karein (local projects device ke browser storage me rehte hain)
- **Content Rating & Data Safety**: Play Console questionnaire complete karein

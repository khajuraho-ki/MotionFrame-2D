# Chuha AI — Android release setup

The Android application uses Capacitor. The stable Android application ID is `app.motionframe.studio`; do not change it for a display-name-only rebrand because that would make Google Play treat it as a different app.

## Display name
The display name is `Chuha AI`. It is configured in:
- `capacitor.config.json`
- `android/app/src/main/res/values/strings.xml`
- `index.html`
- `vite.config.ts`
- `play-store/STORE_LISTING.md`

## Build workflow
The GitHub Actions workflow installs Android SDK platform 35, build-tools 35.0.0 and platform-tools. It runs the knowledge, lexicon, scene-generation and TypeScript checks, then builds the web app and syncs Capacitor.

A debug APK can be built without signing secrets for device testing. An unsigned AAB is not accepted by Google Play.

## Required GitHub Actions secrets for a Play Store release
Create a private upload keystore on a trusted computer and back it up securely. Never commit the keystore or passwords to this repository.

Example command (run in a terminal with Java keytool installed; choose and safely store your own strong passwords):

```bash
keytool -genkeypair -v -keystore chuha-ai-upload.jks -alias chuha-ai-upload -keyalg RSA -keysize 2048 -validity 10000
```

Convert the keystore to Base64:
- macOS/Linux: `base64 -w 0 chuha-ai-upload.jks`
- Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("chuha-ai-upload.jks"))`

In GitHub, open Settings → Secrets and variables → Actions → New repository secret and add:
1. `ANDROID_KEYSTORE_BASE64` — the Base64 output, without line breaks.
2. `ANDROID_KEYSTORE_PASSWORD` — the keystore password.
3. `ANDROID_KEY_ALIAS` — `chuha-ai-upload` (or the alias you actually used).
4. `ANDROID_KEY_PASSWORD` — the key password.

Then run Actions → Build Android AAB & APK (Play Store) → Run workflow. Use a new, higher version code for every Play Store update. Download the `Chuha-AI-AAB` artifact and confirm the output is the signed `Chuha-AI-release.aab`.

If secrets are absent, the workflow deliberately creates a debug APK and an unsigned AAB for testing only. Do not upload that AAB to Play Console.

## Digital Asset Links
This Capacitor app does not currently declare Android App Links intent filters, so a signing fingerprint is not required for the present build. `public/.well-known/assetlinks.json` is an empty valid JSON list rather than a fake certificate fingerprint. If verified App Links are added later, publish the exact SHA-256 fingerprint from Play Console → App integrity at the domain root and add the matching Android intent filter.

## Privacy and Play Console
- Privacy policy: https://khajuraho-ki.github.io/MotionFrame-2D/privacy-policy.html
- Data deletion instructions: https://khajuraho-ki.github.io/MotionFrame-2D/delete-data.html
- Contact: shivprasadkushwaha870@gmail.com

Complete the Play Console Data safety form from the final production app's actual network behavior and included SDKs. The store listing draft is not a substitute for the Play Console declaration.

## Repository visibility
To keep source code private, open repository Settings → General → Danger Zone → Change repository visibility → Make private. The connected GitHub tool can edit files but does not expose a repository-visibility setting.

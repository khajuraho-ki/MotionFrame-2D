# Chuha AI — Mobile-only Hindi voice cloning plan

## Product target
- Android app and mobile browser website are both first-class targets.
- No Windows desktop setup, no Python companion server, no localhost HTTP service.
- No paid inference API and no English TTS checkpoint.
- Reference recordings and generated speech stay on the phone.

## Shared inference design
The UI must call a platform-neutral `HindiVoiceRuntime` interface. The interface accepts a reference audio clip, its exact Devanagari transcript, and new Devanagari text, then returns WAV/PCM audio.

### Mobile website
- Run inference inside the browser with ONNX Runtime Web.
- Prefer WebGPU when available; use WASM CPU fallback only when the model is supported and device memory permits.
- Cache model assets locally with browser storage/service-worker support after explicit user download.
- Explain model size, storage and compatibility before downloading.

### Android app
- Use the same exported model assets with ONNX Runtime Android.
- Prefer NNAPI/XNNPACK where compatible, with CPU fallback.
- Keep inference local; do not call a remote speech-generation endpoint.
- Package only the runtime and app code; download large model assets on demand to avoid oversized APK/AAB.

## Critical model-export gate
The current SPRINGLab/F5-Hindi-24KHz checkpoint is a PyTorch/Safetensors research checkpoint, not a ready-to-run ONNX bundle. F5-TTS also needs its inference pipeline and Vocos decoder. The project must not claim mobile voice cloning works until all of these are exported, validated and benchmarked:
1. Hindi F5 model ONNX export with dynamic text/audio inputs as required.
2. Vocos decoder export or a compatible mobile decoder.
3. Exact tokenizer/vocabulary and text normalization parity.
4. Reference-audio preprocessing and speaker-conditioning parity.
5. Numerical/audio quality checks against the original Hindi checkpoint.
6. Android-device memory, speed and thermal tests.
7. Mobile Chrome WebGPU/WASM tests on real phones.

If the F5 pipeline cannot be exported reliably, evaluate a different permissively licensed Hindi voice-cloning model that already supports ONNX/mobile. Do not silently substitute ordinary Hindi TTS or acoustic pitch matching and call it voice cloning.

## Current state
- No Python companion server or localhost inference endpoint is part of the current repository architecture. Do not reintroduce either for mobile use.
- The current Voice Cloner UI only checks device RAM and reports readiness; it does not record reference audio, load a model, run inference, or generate cloned speech.
- Existing Voice Match feature is not true voice cloning.
- No mobile ONNX model has been exported or validated yet. Until then, mobile voice cloning is not implemented.
- Do not create APK/AAB builds or large CI artifacts unless explicitly requested.

## Acceptance criteria
- Same reference recording and Hindi transcript work in Android app and mobile Chrome.
- Airplane-mode generation works after model download.
- No request sends voice audio or transcript to a server.
- UI reports unsupported device/runtime clearly instead of showing a generic "Failed to fetch".
- Only Hindi voice model assets are downloaded.


## RAM eligibility policy
- Voice Clone is eligible only when the device reports at least 4.0 decimal GB RAM.
- Android app reads physical total RAM through a small Capacitor native plugin using Android `ActivityManager.MemoryInfo.totalMem`.
- Mobile browsers use the privacy-rounded `navigator.deviceMemory` value. If the browser does not expose it, fail closed: do not offer/download the clone model.
- Below 4 GB, or when RAM cannot be measured, hide/disable the clone model download and retain the existing normal browser Hindi Text-to-Speech path.
- Model assets are never bundled into the APK/AAB. On eligible devices they will be downloaded on demand only after the mobile model is exported and validated.
- 4 GB is an eligibility floor, not a performance guarantee. Before model download, also check free storage and run a short device capability/memory check; stop safely if memory pressure is high.
- Current code has a RAM eligibility gate, but no on-device F5/ONNX runtime or model bundle. Do not enable generation or claim successful cloning until device tests pass.

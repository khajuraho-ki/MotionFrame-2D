# Chuha AI — Mobile-only Hindi voice cloning plan

## Product target
- Android app and mobile browser website are both first-class targets.
- No Windows desktop setup, no Python companion server, no localhost HTTP service.
- No paid inference API and no English TTS checkpoint.
- Reference recordings and generated speech stay on the phone.

## Shared inference design
The UI must call a platform-neutral `HindiVoiceRuntime` interface. It accepts a reference audio clip, its exact Devanagari transcript, and new Devanagari text, then returns WAV/PCM audio.

### Mobile website
- Run inference inside the browser with ONNX Runtime Web.
- Prefer WebGPU when available; use WASM CPU fallback only when the model is supported and device memory permits.
- Cache model assets locally after explicit user download.
- Explain model size, storage and compatibility before downloading.

### Android app
- Use the same exported model assets with ONNX Runtime Android.
- Prefer NNAPI/XNNPACK where compatible, with CPU fallback.
- Keep inference local; do not call a remote speech-generation endpoint.
- Package only runtime and app code; download large model assets on demand to avoid oversized APK/AAB.

## Critical model-export gate
The SPRINGLab/F5-Hindi-24KHz checkpoint is a PyTorch/Safetensors research checkpoint, not a ready-to-run ONNX bundle. F5-TTS also needs its inference pipeline and Vocos decoder. Do not claim mobile voice cloning works until all of these are exported, validated and benchmarked:
1. Hindi F5 model ONNX export with required dynamic inputs.
2. Vocos decoder export or a compatible mobile decoder.
3. Exact tokenizer/vocabulary and text-normalization parity.
4. Reference-audio preprocessing and speaker-conditioning parity.
5. Numerical/audio quality checks against the original Hindi checkpoint.
6. Android-device memory, speed and thermal tests.
7. Mobile Chrome WebGPU/WASM tests on real phones.

If the F5 pipeline cannot be exported reliably, evaluate another permissively licensed Hindi model with mobile support. Do not silently substitute ordinary Hindi TTS or acoustic pitch matching and call it voice cloning.

## Current state — important
- No Python companion server or localhost inference endpoint is part of this architecture.
- The current Voice Cloner UI only checks device RAM and reports readiness. It does not record reference audio, load a model, run inference, or generate cloned speech.
- Acoustic fingerprint / Voice Match analysis is not true voice cloning.
- No Hindi mobile ONNX runtime and model bundle have been integrated or validated. Real mobile voice cloning is not yet implemented.
- Do not create APK/AAB builds or large CI artifacts unless explicitly requested.

## RAM eligibility policy
- Voice Clone is eligible only when the device reports at least 4.0 decimal GB RAM. This is an eligibility floor, not a performance guarantee.
- Android reads physical total RAM through a Capacitor plugin using `ActivityManager.MemoryInfo.totalMem`.
- Mobile browsers use the privacy-rounded `navigator.deviceMemory`. If unavailable, fail closed: do not offer/download the clone model.
- Below 4 GB, or when RAM cannot be measured, do not offer/download clone assets; retain normal Text to Voice.
- Before any future model download, also check free storage and available memory, then stop safely under memory pressure.
- Model assets are never bundled into APK/AAB; download on demand only after export and validation.

## Acceptance criteria
- Same reference recording and Hindi transcript work in Android app and mobile Chrome.
- Airplane-mode generation works after model download.
- No request sends voice audio or transcript to a server.
- Unsupported devices/runtimes receive a clear explanation, not a generic network error.
- Only Hindi model assets are downloaded.

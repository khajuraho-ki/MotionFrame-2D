# Chuha AI — Voice Tools (Mobile)

Chuha AI has two separate voice tools in the Text to Voice section:

1. **Text to Voice** — the existing dialogue-to-speech workflow, with emotion, character, pitch, speed, preview, WAV download and video sync controls.
2. **Voice Cloner** — a separate Hindi-only on-device voice cloning area. It is restricted to phones reporting at least 4 GB RAM.

## Mobile-only requirements
- Android app and mobile Chrome website are the supported targets.
- No Windows setup, Python companion server, localhost service or paid inference API.
- Voice recordings and generated clone audio must stay on the phone.
- No English TTS checkpoint is to be downloaded for the Hindi clone feature.
- The Android app reads total RAM using a small Capacitor native plugin. Mobile browsers use the privacy-rounded `navigator.deviceMemory` value; if unavailable, the clone model is not offered.
- Phones below 4 GB, and browsers that do not disclose RAM, keep normal Text to Voice and do not download the clone model.

## Voice Cloner readiness
The current SPRINGLab Hindi F5 checkpoint is a PyTorch/Safetensors research checkpoint, not a ready-to-run mobile ONNX package. The mobile ONNX model, Vocos decoder, tokenizer parity and reference-audio pipeline still need export and real-device validation. The current tab is only an eligibility/readiness screen: it does not yet record a reference voice or generate cloned audio.

For that reason the Voice Cloner tab currently reports RAM eligibility and model readiness; it does not pretend to generate audio yet. The model must be downloaded on demand after the ONNX bundle is exported, size-checked and tested. It must not be bundled in the APK/AAB.

## Required release tests
- Verify Hindi model and decoder output quality against the original checkpoint.
- Test generation in airplane mode after model download.
- Test mobile Chrome WebGPU and WASM fallback.
- Test Android ONNX Runtime with NNAPI/XNNPACK/CPU fallback.
- Measure memory use, free storage, latency and thermal behavior on multiple 4 GB+ Android phones.
- Verify 4 GB- RAM devices never download the clone model and can still use normal Text to Voice.
- Verify no voice recording or transcript is sent to any remote service.

See [MOBILE-ONLY-ARCHITECTURE.md](./MOBILE-ONLY-ARCHITECTURE.md) for the full architecture and acceptance criteria.

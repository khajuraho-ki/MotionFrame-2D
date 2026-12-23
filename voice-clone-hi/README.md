# Chuha AI — Voice Tools (Mobile)

Chuha AI keeps two separate tools in the Text to Voice section:

1. **Text to Voice** — the existing speech workflow. Keep this feature independent and working while the clone model is unfinished.
2. **Voice Cloner** — intended to create new Hindi speech conditioned on a reference recording and its exact transcript. This is **not implemented yet**; the current screen only checks device eligibility and readiness.

## Mobile-only requirements
- Android app and mobile Chrome website are the supported targets.
- No Windows setup, Python companion server, localhost service or paid inference API.
- Voice recordings and generated clone audio must stay on the phone.
- Do not download English voice models for the Hindi clone feature.
- Android reads total RAM through the Capacitor native plugin. Mobile browsers may expose only a privacy-rounded `navigator.deviceMemory` value; if unavailable, fail closed.
- Phones below 4 GB, and browsers that do not disclose RAM, must not download the clone model. Normal Text to Voice remains separate.

## Actual cloning status
The current SPRINGLab Hindi F5 checkpoint is a PyTorch/Safetensors research checkpoint, not a ready-to-run mobile ONNX package. The complete model, Vocos decoder, tokenizer parity, reference-audio conditioning and runtime still require export and real-device validation. The current tab does not record reference audio, load a model, run inference or generate cloned audio.

Do not describe acoustic fingerprint analysis, pitch shifting, or ordinary TTS as voice cloning. Do not add a Generate button until the full Hindi reference-conditioned pipeline is connected and tested. The model must be downloaded on demand only after the export is validated; never bundle large model weights in the APK/AAB.

## Required release tests
- Compare Hindi output quality with the original checkpoint and verify reference-speaker similarity.
- Test generation in airplane mode after model download.
- Test mobile Chrome WebGPU and WASM fallback.
- Test Android ONNX Runtime with supported accelerators and CPU fallback.
- Measure memory use, free storage, latency and thermal behavior on multiple 4 GB+ Android phones.
- Verify devices below 4 GB never download clone assets and can still use normal Text to Voice.
- Verify no reference recording or transcript is sent to a remote service.

See [MOBILE-ONLY-ARCHITECTURE.md](./MOBILE-ONLY-ARCHITECTURE.md) for the full architecture and acceptance criteria.

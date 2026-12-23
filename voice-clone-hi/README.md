# Chuha AI — Hindi Voice Clone

## Product target: Android app + mobile website
The intended product must run on Android phones and mobile Chrome. It must not require Windows, Python, a localhost server, or a paid inference API. Hindi reference audio and generated speech should remain on the phone.

Read [MOBILE-ONLY-ARCHITECTURE.md](./MOBILE-ONLY-ARCHITECTURE.md) for the implementation plan and validation requirements.

## Current status
The current `server.py` and `127.0.0.1:8765` integration are a desktop-only prototype. They do not provide mobile voice cloning and must not be treated as the final implementation. The current F5 Hindi checkpoint is not yet exported as a validated mobile ONNX model. The mobile website and Android app do not yet have a working on-device Hindi voice-cloning runtime.

The F5 Hindi checkpoint from SPRING Lab, IIT Madras is the candidate model. Its model license and attribution requirements must be preserved. No English TTS checkpoint should be downloaded.

## Required next engineering work
1. Export and validate the Hindi model, vocoder, tokenizer and reference-audio pipeline for ONNX.
2. Build one shared TypeScript runtime interface for the mobile website and Android app.
3. Implement ONNX Runtime Web (WebGPU/WASM) for mobile Chrome.
4. Implement ONNX Runtime Android (NNAPI/XNNPACK/CPU fallback) for the native app.
5. Test on real Android devices for RAM, storage, speed, audio quality and offline generation.

Do not describe the feature as working until both mobile targets pass real-device audio generation tests. Do not create APK/AAB builds or large CI artifacts unless explicitly requested.

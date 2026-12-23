# Chuha AI — Mobile-only Hindi voice cloning

## Product target
- Android app and mobile browser website.
- No Windows desktop setup, Python companion server, localhost inference service, or paid speech API.
- Reference audio and generated speech stay on the phone.
- Keep normal Text to Voice separate from reference-conditioned Voice Cloner.

## Selected Hindi model
- Base: SPRINGLab/F5-Hindi-24KHz (151M parameters, Hindi, CC-BY-4.0).
- ONNX graphs: king46/F5-Hindi-onnx-fp16.
- Required graphs: F5_Preprocess, F5_Transformer, F5_Decode; tokenizer: vocab.txt.
- Published pack size: approximately 382 MiB. It is downloaded on demand and is not bundled into APK/AAB.
- The upstream ONNX author's published benchmark is CUDA on a desktop GTX 1650 with 15 GB system RAM. It is not evidence of 4 GB Android compatibility.

## Implemented application path
- `src/engine/hindiF5Runtime.ts`: local file decode, mono conversion, 24 kHz resampling, worker lifecycle and WAV encoding.
- `src/engine/hindiF5Worker.ts`: Cache Storage model download, FP16 WebGPU session creation, character vocabulary validation, F5 preprocess → 16-step transformer → decoder.
- `src/components/HindiVoiceClonePanel.tsx`: local reference audio, manually supplied Hindi transcript, generation text, speaker permission confirmation, progress, playback and WAV download.
- No ASR model is downloaded. No English voice model is downloaded.
- No network request contains reference audio, transcript or generated audio. Network access is only for the model graph files and vocabulary.
- Existing Text to Voice is kept separate. Legacy pitch/EQ matching is no longer described or used as actual voice cloning.

## Device gates
- Require at least 4.0 GB reported physical RAM (Android native plugin) or browser-reported deviceMemory. If RAM is unavailable, fail closed.
- Require WebGPU with `shader-f16`. The current published graphs are FP16; there is no validated WASM CPU fallback.
- Require at least 500 MB estimated free browser storage before attempting generation.
- A 4 GB RAM value is only an eligibility floor, not a guarantee of available memory. The actual ONNX package is large and inference creates large intermediate tensors.
- If WebGPU/FP16 is absent, do not download the model. Keep Text to Voice available.
- Android System WebView may not expose the same WebGPU capabilities as Chrome; verify on target devices.

## Required release validation (not yet completed)
1. Confirm ONNX graph input/output signatures match the JS runtime and compare output against the upstream Python implementation.
2. Run `npm run lint` and `npm run build`.
3. Test on physical 4 GB, 6 GB and 8 GB Android phones; record RAM/GPU memory, latency, thermal behavior and failure rate.
4. Verify current Android Chrome and Capacitor Android WebView support WebGPU FP16.
5. Verify offline generation after model download and inspect network traffic to prove reference audio/transcript never leave device.
6. Validate Hindi characters, conjuncts, nukta, numbers, punctuation, reference transcript accuracy and audio continuity.
7. Test interrupted downloads, storage quota errors, worker crashes and out-of-memory recovery.

## Non-negotiable
Do not call a pitch/EQ filter or ordinary TTS output a voice clone. Do not claim production readiness until the mobile acceptance tests above pass. Do not create APK/AAB artifacts unless explicitly requested.

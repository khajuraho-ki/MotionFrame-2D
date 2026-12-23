# Chuha AI — Hindi Voice Tools (Mobile)

Chuha AI keeps two independent tools in the Text to Voice area:

1. **Text to Voice** — the existing speech workflow. It remains separate and does not depend on the clone model.
2. **Voice Cloner** — local, reference-conditioned Hindi speech generation. The current implementation uses the F5-Hindi ONNX graphs and an ONNX Runtime Web worker.

## Hindi model package
- Base checkpoint: [SPRINGLab/F5-Hindi-24KHz](https://huggingface.co/SPRINGLab/F5-Hindi-24KHz), IIT Madras SPRING Lab, Hindi, CC-BY-4.0.
- Mobile ONNX package: [king46/F5-Hindi-onnx-fp16](https://huggingface.co/king46/F5-Hindi-onnx-fp16).
- Graphs: `F5_Preprocess.onnx`, `F5_Transformer.onnx`, `F5_Decode.onnx`; tokenizer: `vocab.txt`.
- The published ONNX package is approximately 382 MiB and is downloaded only after the user starts cloning on an eligible device. It is not bundled in the APK/AAB.
- The ONNX package was reported working with CUDA on a GTX 1650 and a 15 GB system. That is **not** a mobile-phone benchmark and does not prove Android/WebGPU compatibility.

## Current mobile implementation
- `src/engine/hindiF5Runtime.ts` decodes a user-selected local reference audio file, converts it to mono 24 kHz PCM, and calls a worker.
- `src/engine/hindiF5Worker.ts` downloads/caches the Hindi graphs, initializes ONNX Runtime Web with WebGPU FP16, tokenizes the supplied transcript, runs preprocess → 16 transformer flow steps → decoder, and returns a WAV.
- The user manually enters the exact Hindi transcript. No Whisper/ASR or English voice model is downloaded.
- Reference audio and text are processed locally; no speech-generation endpoint is called.
- The model is cached in browser Cache Storage after download for later offline use.
- A minimum 4 GB reported RAM check and WebGPU `shader-f16` capability check run before the UI offers the model. Devices that fail either check do not download the graphs.
- The current FP16 build is WebGPU-only. There is no claim that a WASM CPU fallback or every Android WebView is supported.

## Important validation status
The application code now has a real ONNX inference path, but it has **not yet been validated end-to-end on physical Android phones**. The upstream ONNX author's published test used CUDA on a desktop GPU and a 15 GB host; it reports roughly 3.5× real-time generation on that hardware. Do not treat that benchmark as phone performance.

Before declaring the feature production-ready:
1. Run the project CI build and TypeScript checks.
2. Verify ONNX input/output names and numerical parity against the upstream Python driver for the exact Hindi graph package.
3. Test short Hindi references and known transcripts on multiple Android phones with 4 GB, 6 GB and 8 GB RAM.
4. Test current Android Chrome and the Android System WebView used by the Capacitor app, including WebGPU FP16 support.
5. Measure peak RAM, GPU memory, storage use, latency, thermal throttling and long-session stability.
6. Verify the cached graphs work in airplane mode and no reference audio/transcript leaves the device.
7. Test Hindi vocabulary, conjuncts, nukta, numbers, punctuation and silence/output quality.

If any of these tests fail, show an explicit unsupported/error state and keep Text to Voice available. Do not substitute pitch shifting or EQ matching and call it voice cloning.

## Privacy and consent
- Users must confirm they have permission to clone the reference speaker.
- Only local audio file selection is used; no recording is uploaded.
- Model files are downloaded from Hugging Face. No audio, transcript or generated speech is sent to the model host.
- Use only voices the user owns or is authorized to clone.

## License and attribution
The Hindi checkpoint is identified by SPRING Lab as CC-BY-4.0. Attribute the model to SPRING Lab, Indian Institute of Technology Madras, and preserve the model card/license notice when redistributing model-derived assets. The ONNX packaging is hosted by a third party; review its current files and provenance before redistribution.

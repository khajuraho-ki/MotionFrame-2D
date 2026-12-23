# Chuha AI — Hindi-only local voice cloning

This local companion engine uses SPRINGLab/F5-Hindi-24KHz (151M parameter Hindi checkpoint, CC-BY-4.0) and Vocos 24 kHz decoder. It does not download an English TTS checkpoint or call a hosted inference API.

## Requirements
- Windows 10/11 or Linux; Python 3.10 recommended.
- Internet for first dependency/model download; several GB free disk for PyTorch, model cache and vocoder.
- FFmpeg installed and available on PATH (needed to decode browser WebM/MP4 recordings). On Windows, install FFmpeg and reopen PowerShell; on Ubuntu/Debian run `sudo apt install ffmpeg`.
- CUDA GPU recommended; CPU mode is supported but can be slow.

## Install (PowerShell)
```powershell
py -3.10 -m venv .venv-hindi
.\.venv-hindi\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r voice-clone-hi/requirements.txt
python voice-clone-hi/server.py
```

First run fetches the Hindi checkpoint and vocabulary plus the language-independent Vocos decoder. No Whisper/ASR model is loaded; type the exact Hindi transcript yourself.

Open Chuha AI on the same computer after starting the server. Use a clean 5–15 second voice sample with a matching Devanagari Hindi transcript, then enter the new Hindi text. The UI calls the local service at 127.0.0.1:8765 and plays/downloads the generated WAV.

Important: this is a local companion service for Windows/Linux computers, not Android Chrome. On a phone, `127.0.0.1` points to the phone itself, so the current web UI cannot reach a server running on a separate computer. GitHub Pages cannot run Python on its hosting server. Android support requires a separate Android-compatible local inference app/service or an HTTPS-hosted inference server. The UI and server code are connected, but real audio generation still needs a local installation and end-to-end test. The current UI does not yet insert generated audio into the video timeline.

Attribution: Hindi checkpoint by SPRING Lab, IIT Madras (CC-BY-4.0); F5-TTS inference implementation (MIT).
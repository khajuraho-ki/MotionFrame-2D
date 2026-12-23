# Chuha AI — Hindi-only local voice cloning

This local companion engine uses SPRINGLab/F5-Hindi-24KHz (151M parameter Hindi checkpoint, CC-BY-4.0) and Vocos 24 kHz decoder. It does not download an English TTS checkpoint or call a hosted inference API.

## Requirements
- Windows 10/11 or Linux; Python 3.10 recommended.
- Internet for first dependency/model download; several GB free disk for PyTorch, model cache and vocoder.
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

Use a clean 5–15 second voice sample. Both the transcript and new text must be Devanagari Hindi. Service binds only to 127.0.0.1:8765. Check /health; POST multipart fields reference_audio, reference_text, and text to /clone for a WAV response.

Important: this is a local companion service on the user's computer. GitHub Pages cannot run Python on its hosting server. Browser UI integration and end-to-end audio testing remain outstanding.

Attribution: Hindi checkpoint by SPRING Lab, IIT Madras (CC-BY-4.0); F5-TTS inference implementation (MIT).
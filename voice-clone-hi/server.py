"""Local Hindi-only F5-TTS voice cloning service for Chuha AI."""
from __future__ import annotations
import io, re, tempfile
from pathlib import Path
import numpy as np
import soundfile as sf
import torch
from flask import Flask, jsonify, request, send_file
from f5_tts.infer.utils_infer import infer_process, load_model, load_vocoder, preprocess_ref_audio_text
from f5_tts.model import DiT
from huggingface_hub import hf_hub_download

APP_HOST, APP_PORT = "127.0.0.1", 8765
MODEL_REPO = "SPRINGLab/F5-Hindi-24KHz"
MODEL_CONFIG = dict(dim=768, depth=18, heads=12, ff_mult=2, text_dim=512, text_mask_padding=False, conv_layers=4, pe_attn_head=1)
DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
HINDI_ONLY = re.compile(r"^[\u0900-\u097F\u200c\u200d\s।॥,!?;:'’()०-९0-9]+$")
app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 20 * 1024 * 1024

print("Loading Hindi F5 checkpoint only...", flush=True)
checkpoint = hf_hub_download(MODEL_REPO, filename="model_2500000.safetensors")
vocab = hf_hub_download(MODEL_REPO, filename="vocab.txt")
vocoder = load_vocoder(vocoder_name="vocos", device=DEVICE)
model = load_model(DiT, MODEL_CONFIG, checkpoint, mel_spec_type="vocos", vocab_file=vocab, device=DEVICE)
print("Hindi F5 ready on " + DEVICE, flush=True)

def require_hindi(value: str, label: str) -> str:
    value = re.sub(r"\s+", " ", (value or "").strip())
    if not value or not HINDI_ONLY.fullmatch(value) or not re.search(r"[\u0900-\u097F]", value):
        raise ValueError(label + " केवल देवनागरी हिंदी में लिखें।")
    return value

@app.after_request
def cors(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Private-Network"] = "true"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    return response

@app.get("/health")
def health():
    return jsonify({"ready": True, "language": "hi", "model": MODEL_REPO, "device": DEVICE})

@app.route("/clone", methods=["POST", "OPTIONS"])
def clone():
    if request.method == "OPTIONS":
        return ("", 204)
    upload = request.files.get("reference_audio")
    if upload is None:
        return jsonify({"error": "अपनी हिंदी आवाज़ की रिकॉर्डिंग अपलोड करें।"}), 400
    try:
        ref_text = require_hindi(request.form.get("reference_text", ""), "रिकॉर्डिंग में बोले गए शब्द")
        gen_text = require_hindi(request.form.get("text", ""), "बुलवाने वाला टेक्स्ट")
        suffix = Path(upload.filename or "reference.wav").suffix or ".wav"
        with tempfile.TemporaryDirectory(prefix="chuha-hi-") as tmp:
            raw_path = Path(tmp) / ("reference" + suffix)
            upload.save(raw_path)
            clean_ref, clean_text = preprocess_ref_audio_text(str(raw_path), ref_text)
            audio, sample_rate, _ = infer_process(
                clean_ref, clean_text, gen_text, model, vocoder,
                mel_spec_type="vocos", nfe_step=32, device=DEVICE
            )
            output = io.BytesIO()
            sf.write(output, np.asarray(audio, dtype=np.float32), sample_rate, format="WAV")
            output.seek(0)
            return send_file(output, mimetype="audio/wav", as_attachment=True, download_name="chuha-hindi-clone.wav")
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception:
        app.logger.exception("Hindi generation failed")
        return jsonify({"error": "हिंदी आवाज़ नहीं बन पाई। रिकॉर्डिंग WAV/MP3 में दें, सही हिंदी transcript लिखें और सर्वर लॉग जाँचें।"}), 500

if __name__ == "__main__":
    app.run(host=APP_HOST, port=APP_PORT, threaded=False, debug=False)

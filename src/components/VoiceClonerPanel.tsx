import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Mic,
  Play,
  Square,
  Trash2,
  Upload,
  Volume2,
  Cloud,
  FileDown,
} from 'lucide-react';
import { cloneHindiVoice, type HindiCloneProgress } from '../engine/voiceCloneEngine';
import { LiveMicVisualizer } from './voice-clone/LiveMicVisualizer';
import { WaveformView } from './voice-clone/WaveformView';
import {
  analyzeVoiceAudio,
  triggerDownload,
} from '../engine/svaraVoice/audioEngine';
import {
  buildColabNotebookBlob,
} from '../engine/svaraVoice/cloudCloner';
import {
  deleteVoiceProfile,
  getVoiceProfiles,
  saveClonedVoice,
  saveVoiceProfile,
  type HindiVoiceProfile,
} from '../engine/voiceCloneStore';

interface Props {
  sceneId: string;
  onApply: (durationSec: number, text: string) => void;
}

const SERVER_URL_KEY = 'chuha_hindi_voice_clone_server_url';

export function VoiceClonerPanel({ sceneId, onApply }: Props) {
  const [profiles, setProfiles] = useState<HindiVoiceProfile[]>([]);
  const [selected, setSelected] = useState('');
  const [name, setName] = useState('मेरी आवाज़');
  const [text, setText] = useState('');
  const [serverUrl, setServerUrl] = useState(() => {
    try { return localStorage.getItem(SERVER_URL_KEY) || ''; } catch { return ''; }
  });
  const [recording, setRecording] = useState(false);
  const [activeStream, setActiveStream] = useState<MediaStream | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<HindiCloneProgress | null>(null);
  const [error, setError] = useState('');
  const [output, setOutput] = useState<Blob | null>(null);
  const [outputDuration, setOutputDuration] = useState(0);
  const [outputPeaks, setOutputPeaks] = useState<number[]>([]);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const stream = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrl = useRef<string | null>(null);

  const refresh = async () => {
    const list = await getVoiceProfiles();
    setProfiles(list);
    setSelected((current) => current && list.some((p) => p.id === current) ? current : (list[0]?.id || ''));
  };

  useEffect(() => {
    refresh().catch((e) => setError(e instanceof Error ? e.message : String(e)));
    return () => {
      stream.current?.getTracks().forEach((track) => track.stop());
      audioRef.current?.pause();
      if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
    };
  }, []);

  useEffect(() => {
    try { localStorage.setItem(SERVER_URL_KEY, serverUrl.trim()); } catch { /* storage may be unavailable */ }
  }, [serverUrl]);

  const saveSample = async (blob: Blob, label = name) => {
    if (!blob.type.startsWith('audio/') && blob.size < 1000) {
      throw new Error('रिकॉर्डिंग खाली है। दोबारा रिकॉर्ड करें।');
    }
    const analysis = await analyzeVoiceAudio(blob);
    if (analysis.durationSec < 2) {
      throw new Error('आवाज़ का नमूना बहुत छोटा है। कम-से-कम 3–5 सेकंड रिकॉर्ड करें।');
    }
    const profile: HindiVoiceProfile = {
      id: crypto.randomUUID(),
      name: label.trim() || 'मेरी आवाज़',
      audioBlob: blob,
      mimeType: blob.type || 'audio/webm',
      createdAt: Date.now(),
    };
    await saveVoiceProfile(profile);
    setSelected(profile.id);
    await refresh();
  };

  const start = async () => {
    setError('');
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        throw new Error('इस ब्राउज़र में माइक्रोफ़ोन रिकॉर्डिंग उपलब्ध नहीं है।');
      }
      const audioStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: false },
      });
      stream.current = audioStream;
      setActiveStream(audioStream);
      chunks.current = [];
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4') ? 'audio/mp4' : '';
      const mediaRecorder = mime
        ? new MediaRecorder(audioStream, { mimeType: mime })
        : new MediaRecorder(audioStream);
      recorder.current = mediaRecorder;
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.current.push(event.data);
      };
      mediaRecorder.onerror = () => setError('रिकॉर्डिंग में समस्या आई। फिर से कोशिश करें।');
      mediaRecorder.onstop = async () => {
        const blob = new Blob(chunks.current, { type: mediaRecorder.mimeType || 'audio/webm' });
        audioStream.getTracks().forEach((track) => track.stop());
        stream.current = null;
        setActiveStream(null);
        setRecording(false);
        try {
          await saveSample(blob);
          setError('');
        } catch (e) {
          setError(e instanceof Error ? e.message : 'रिकॉर्डिंग सेव नहीं हुई।');
        }
      };
      mediaRecorder.start(250);
      setRecording(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'माइक्रोफ़ोन शुरू नहीं हुआ।');
    }
  };

  const stop = () => {
    if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop();
    else setRecording(false);
  };

  const importFile = async (file?: File) => {
    if (!file) return;
    setError('');
    if (!file.type.startsWith('audio/')) {
      setError('कृपया WAV, MP3, M4A या दूसरी ऑडियो फ़ाइल चुनें।');
      return;
    }
    try {
      await saveSample(file, file.name.replace(/\.[^.]+$/, '') || 'मेरी आवाज़');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ऑडियो फ़ाइल पढ़ी नहीं जा सकी।');
    }
  };

  const generate = async () => {
    const profile = profiles.find((item) => item.id === selected);
    if (!profile || !text.trim() || !consent) return;
    setBusy(true);
    setError('');
    setOutput(null);
    setProgress({ message: 'हिंदी आवाज़ क्लोन करने की तैयारी…' });
    try {
      const result = await cloneHindiVoice({
        text: text.trim(),
        profile,
        serverUrl: serverUrl.trim() || undefined,
        onProgress: setProgress,
      });
      setOutput(result.blob);
      setOutputDuration(result.durationSec);
      setOutputPeaks(result.waveformPeaks);
      setProgress({ message: 'हिंदी क्लोन आवाज़ तैयार है।' });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Voice cloning विफल हुआ।');
    } finally {
      setBusy(false);
    }
  };

  const play = () => {
    if (!output) return;
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
    audioUrl.current = URL.createObjectURL(output);
    const audio = new Audio(audioUrl.current);
    audioRef.current = audio;
    audio.play().catch(() => setError('ऑडियो चल नहीं पाया।'));
  };

  const download = () => {
    if (output) triggerDownload(output, 'chuha-ai-hindi-cloned-voice.wav');
  };

  const downloadNotebook = () => {
    triggerDownload(buildColabNotebookBlob(), 'Chuha_AI_Hindi_Voice_Clone_Server.ipynb');
  };

  const applyToVideo = async () => {
    if (!output) return;
    await saveClonedVoice(sceneId, output, outputDuration);
    onApply(outputDuration, text.trim());
  };

  const removeSelected = async () => {
    if (!selected) return;
    await deleteVoiceProfile(selected);
    setSelected('');
    await refresh();
  };

  return (
    <div className="max-h-[66vh] space-y-3 overflow-y-auto pr-0.5">
      <div className="rounded-lg border border-white/10 bg-[#0B0D12] p-3">
        <div className="mb-2 text-sm font-semibold text-white">Hindi Voice Cloner</div>
        <p className="text-[11px] leading-relaxed text-slate-400">
          अपनी आवाज़ रिकॉर्ड करें या ऑडियो चुनें। साफ़ और बिना संगीत वाला 10–20 सेकंड का हिंदी नमूना बेहतर रहता है।
        </p>
        <input value={name} onChange={(e) => setName(e.target.value)}
          className="mt-3 w-full rounded-md border border-white/10 bg-[#13161F] px-3 py-2 text-xs text-white"
          placeholder="आवाज़ का नाम" />
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button type="button" disabled={recording || busy} onClick={start}
            className="flex items-center justify-center gap-1 rounded-md bg-[#FF5A36] px-2 py-2 text-xs font-semibold text-white disabled:opacity-50">
            <Mic className="h-3.5 w-3.5" /> रिकॉर्ड करें
          </button>
          <button type="button" disabled={recording || busy}
            onClick={() => document.getElementById('mf-clone-audio-file')?.click()}
            className="flex items-center justify-center gap-1 rounded-md border border-white/10 px-2 py-2 text-xs text-slate-200">
            <Upload className="h-3.5 w-3.5" /> ऑडियो चुनें
          </button>
          <input id="mf-clone-audio-file" hidden type="file" accept="audio/*"
            onChange={(e) => { void importFile(e.target.files?.[0]); e.currentTarget.value = ''; }} />
        </div>
        {recording && <div className="mt-3 rounded-md bg-[#13161F] p-2"><LiveMicVisualizer stream={activeStream} active dark height={56} /></div>}
        {recording && (
          <button type="button" onClick={stop}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-md border border-rose-500/40 bg-rose-500/10 py-2 text-xs text-rose-300">
            <Square className="h-3.5 w-3.5" /> रिकॉर्डिंग रोकें और सेव करें
          </button>
        )}
      </div>

      {profiles.length > 0 && (
        <div className="flex items-center gap-2">
          <select value={selected} onChange={(e) => setSelected(e.target.value)}
            className="min-w-0 flex-1 rounded-md border border-white/10 bg-[#0B0D12] px-2 py-2 text-xs text-white">
            {profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name}</option>)}
          </select>
          <button type="button" title="प्रोफ़ाइल हटाएँ" onClick={() => void removeSelected()}
            className="rounded-md border border-white/10 p-2 text-slate-400">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="space-y-2 rounded-lg border border-white/10 bg-[#0B0D12] p-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
          <Cloud className="h-3.5 w-3.5" /> Cloud GPU server (वैकल्पिक)
        </div>
        <input type="url" value={serverUrl} onChange={(e) => setServerUrl(e.target.value)}
          placeholder="अपना https://....gradio.live लिंक (वैकल्पिक)"
          className="w-full rounded-md border border-white/10 bg-[#13161F] px-3 py-2 text-xs text-white placeholder:text-slate-500" />
        <button type="button" onClick={downloadNotebook}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-white/10 py-2 text-xs text-slate-200">
          <FileDown className="h-3.5 w-3.5" /> Free Colab/Kaggle server notebook डाउनलोड करें
        </button>
        <p className="text-[10px] leading-relaxed text-slate-500">
          लिंक खाली छोड़ने पर सार्वजनिक Chatterbox डेमो इस्तेमाल होगा। अपना सर्वर चलाने पर उसका लिंक यहाँ डालें। मुफ़्त GPU की उपलब्धता और समय-सीमा प्रदाता पर निर्भर है।
        </p>
      </div>

      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4}
        placeholder="यहाँ हिंदी में वह संवाद लिखें जिसे अपनी आवाज़ में सुनना चाहते हैं…"
        className="w-full resize-y rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-[#FF5A36] focus:outline-none" />

      <label className="flex items-start gap-2 rounded-lg border border-amber-400/20 bg-amber-400/5 p-2.5 text-[11px] leading-relaxed text-amber-100">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 accent-[#FF5A36]" />
        <span>मैं सहमत हूँ कि चुना हुआ voice sample और लिखा हुआ टेक्स्ट क्लोनिंग के लिए चुने गए बाहरी सर्वर पर भेजा जाएगा। केवल अपनी या स्पष्ट अनुमति वाली आवाज़ इस्तेमाल करें।</span>
      </label>

      <button type="button" disabled={busy || !selected || !text.trim() || !consent}
        onClick={() => void generate()}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#FF5A36] px-3 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">
        {busy ? 'क्लोनिंग चल रही है…' : 'मेरी हिंदी आवाज़ क्लोन करें'}
      </button>

      {progress && <p className="text-[11px] text-slate-400">
        {progress.message}{progress.total ? ` (${progress.current}/${progress.total})` : ''}
      </p>}
      {error && <p role="alert" className="text-xs text-rose-400">{error}</p>}

      {output && (
        <div className="space-y-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
          <WaveformView peaks={outputPeaks} dark height={46} accentColor="#FF5A36" />
          <p className="text-xs font-medium text-emerald-300">
            <Check className="mr-1 inline h-3.5 w-3.5" /> क्लोन आवाज़ तैयार है · {outputDuration.toFixed(1)} सेकंड
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={play}
              className="flex items-center justify-center gap-1 rounded-md border border-white/10 py-2 text-xs text-white">
              <Play className="h-3.5 w-3.5" /> सुनें
            </button>
            <button type="button" onClick={download}
              className="flex items-center justify-center gap-1 rounded-md border border-white/10 py-2 text-xs text-white">
              <Download className="h-3.5 w-3.5" /> WAV
            </button>
            <button type="button" onClick={() => void applyToVideo()}
              className="flex items-center justify-center gap-1 rounded-md bg-emerald-600 py-2 text-xs font-semibold text-white">
              <Volume2 className="h-3.5 w-3.5" /> वीडियो में
            </button>
          </div>
        </div>
      )}

      <p className="text-[10px] leading-relaxed text-slate-500">
        यह इंटरनेट आधारित हिंदी cloning है। सार्वजनिक Space व्यस्त या अनुपलब्ध हो सकता है; ऐसे में अपना मुफ़्त cloud GPU endpoint इस्तेमाल करें। फोन पर voice model डाउनलोड नहीं होता।
      </p>
    </div>
  );
}

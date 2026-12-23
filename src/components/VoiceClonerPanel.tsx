import { useEffect, useRef, useState } from 'react';
import { HindiVoiceClonePanel } from './HindiVoiceClonePanel';
import { Check, Loader2, Mic, Square, Trash2, Upload, UserCheck } from 'lucide-react';
import {
  createClonedVoiceFromBlob,
  deleteClonedVoice,
  loadClonedVoices,
  upsertClonedVoice,
  type ClonedVoiceProfile,
} from '../engine/voiceCloner';

interface VoiceClonerPanelProps {
  selectedVoiceId?: string;
  cloneStrength: number;
  onSelectVoice: (voiceId: string | undefined) => void;
  onChangeStrength: (strength: number) => void;
}

export function VoiceClonerPanel({
  selectedVoiceId,
  cloneStrength,
  onSelectVoice,
  onChangeStrength,
}: VoiceClonerPanelProps) {
  const [voices, setVoices] = useState<ClonedVoiceProfile[]>(() => loadClonedVoices());
  const [voiceName, setVoiceName] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const selectedVoice = voices.find((v) => v.id === selectedVoiceId) || null;

  const processVoiceBlob = async (blob: Blob, fallbackName: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsAnalyzing(true);
    try {
      const profile = await createClonedVoiceFromBlob(
        blob,
        voiceName.trim() || fallbackName || `My Voice ${voices.length + 1}`
      );
      const next = upsertClonedVoice(profile);
      setVoices(next);
      onSelectVoice(profile.id);
      setVoiceName('');
      setSuccessMsg(`Voice profile saved: "${profile.name}" (${profile.pitchHz} Hz · ${profile.toneLabel})`);
      window.setTimeout(() => setSuccessMsg(null), 3200);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Audio analyse nahi ho saka. Clear MP3/WAV file upload karein.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setErrorMsg('File 15 MB se chhoti rakhein (3–20 second sample best hai).');
      return;
    }
    await processVoiceBlob(file, file.name);
  };

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleToggleRecord = async () => {
    if (isRecording) {
      stopRecording();
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg('Is browser me mic recording support nahi hai — audio file upload karein.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const supportedMime = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find((mime) => MediaRecorder.isTypeSupported(mime));
      const recorder = supportedMime ? new MediaRecorder(stream, { mimeType: supportedMime }) : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        const mime = recorder.mimeType || chunksRef.current[0]?.type || 'application/octet-stream';
        const blob = new Blob(chunksRef.current, { type: mime });
        if (blob.size > 0) {
          void processVoiceBlob(blob, `My Voice ${voices.length + 1}`);
        }
      };

      recorder.start();
      setIsRecording(true);
      setRecordSec(0);
      timerRef.current = window.setInterval(() => {
        setRecordSec((s) => {
          if (s >= 19) {
            stopRecording();
            return 20;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setErrorMsg('Mic permission denied — browser allow karein ya audio file upload karein.');
    }
  };

  const handleDelete = (id: string) => {
    const next = deleteClonedVoice(id);
    setVoices(next);
    if (selectedVoiceId === id) {
      onSelectVoice(undefined);
    }
  };

  return (
    <div className="space-y-2 rounded-lg border border-white/10 bg-[#0B0D12] p-2.5">\n      <HindiVoiceClonePanel />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-200">
          <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
          <span>Voice Match (Free)</span>
        </div>
        {selectedVoice && (
          <button
            type="button"
            onClick={() => onSelectVoice(undefined)}
            className="text-[10px] text-slate-400 hover:text-white"
          >
            Use Default
          </button>
        )}
      </div>

      <input
        type="text"
        value={voiceName}
        onChange={(e) => setVoiceName(e.target.value)}
        placeholder="Voice name (e.g. Meri Awaaz)"
        maxLength={32}
        className="w-full rounded border border-white/10 bg-[#13161F] px-2 py-1 text-[11px] text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm,.aac"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          disabled={isAnalyzing || isRecording}
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center justify-center gap-1 rounded border border-white/12 bg-[#13161F] px-2 py-1.5 text-[11px] font-medium text-slate-200 transition-colors hover:border-emerald-400/50 hover:text-white disabled:opacity-50"
        >
          {isAnalyzing ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Upload className="h-3 w-3" />
          )}
          Upload Audio
        </button>

        <button
          type="button"
          disabled={isAnalyzing}
          onClick={handleToggleRecord}
          className={`flex items-center justify-center gap-1 rounded border px-2 py-1.5 text-[11px] font-medium transition-colors disabled:opacity-50 ${
            isRecording
              ? 'border-rose-500 bg-rose-500/20 text-rose-200'
              : 'border-white/12 bg-[#13161F] text-slate-200 hover:border-emerald-400/50 hover:text-white'
          }`}
        >
          {isRecording ? (
            <>
              <Square className="h-3 w-3 fill-current" />
              Stop ({recordSec}s)
            </>
          ) : (
            <>
              <Mic className="h-3 w-3" />
              Record Mic
            </>
          )}
        </button>
      </div>

      {errorMsg && (
        <div className="rounded bg-rose-500/10 px-2 py-1 text-[10px] text-rose-300">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-1 rounded bg-emerald-500/10 px-2 py-1 text-[10px] text-emerald-300">
          <Check className="h-3 w-3 shrink-0" />
          <span className="truncate">{successMsg}</span>
        </div>
      )}

      {voices.length > 0 && (
        <div className="space-y-1">
          {voices.map((v) => {
            const active = v.id === selectedVoiceId;
            return (
              <div
                key={v.id}
                onClick={() => onSelectVoice(active ? undefined : v.id)}
                className={`flex cursor-pointer items-center justify-between gap-2 rounded border px-2 py-1 text-[11px] transition-colors ${
                  active
                    ? 'border-emerald-400/60 bg-emerald-500/12 text-white'
                    : 'border-white/8 bg-[#13161F] text-slate-300 hover:border-white/20'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{v.name}</div>
                  <div className="truncate text-[10px] text-slate-400">
                    {v.pitchHz} Hz · {v.toneLabel} · {v.sampleDurationSec}s
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Delete cloned voice ${v.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(v.id);
                  }}
                  className="rounded p-1 text-slate-500 hover:text-rose-400"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {selectedVoice && (
        <div className="pt-0.5">
          <div className="mb-1 flex justify-between text-[10px] text-slate-400">
            <span>Clone Match</span>
            <span className="font-mono-tabular text-emerald-300">
              {Math.round(cloneStrength * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.25}
            max={1}
            step={0.05}
            value={cloneStrength}
            onChange={(e) => onChangeStrength(Number(e.target.value))}
            className="w-full accent-emerald-400"
          />
        </div>
      )}

      <p className="text-[10px] leading-snug text-slate-500">
        Free acoustic voice match: sample se pitch, tone aur speaking pace estimate hota hai. Yeh exact identity cloning nahi hai; video export ke liye server TTS zaroori hai.
      </p>
    </div>
  );
}

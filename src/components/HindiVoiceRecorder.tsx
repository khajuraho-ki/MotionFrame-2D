import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';

interface HindiVoiceRecorderProps {
  onRecordingReady: (file: File) => void;
}

export function HindiVoiceRecorder({ onRecordingReady }: HindiVoiceRecorderProps) {
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>(());

  useEffect(() => () => {
    recorderRef.current?.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const start = async () => {
    setError(null);
    setSeconds(0);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('इस ब्राउज़र में माइक्रोफोन रिकॉर्डिंग समर्थित नहीं है।');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
        .find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const extension = blob.type.includes('mp4') ? 'm4a' : 'webm';
        if (blob.size > 0) {
          onRecordingReady(new File([blob], `hindi-reference-${Date.now()}.${extension}`, { type: blob.type }));
        } else {
          setError('रिकॉर्डिंग खाली मिली। दोबारा कोशिश करें।');
        }
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        setRecording(false);
      };
      recorder.start();
      setRecording(true);
    } catch (cause) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setError(cause instanceof Error && cause.name === 'NotAllowedError'
        ? 'माइक्रोफोन की अनुमति दें, फिर रिकॉर्ड करें।'
        : 'माइक्रोफोन शुरू नहीं हो सका। HTTPS पर खोलकर दोबारा कोशिश करें।');
    }
  };

  const stop = () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  };

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  return (
    <div className="space-y-2 rounded-md border border-white/10 bg-[#13161F] p-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-slate-300">या माइक्रोफोन से सीधे रिकॉर्ड करें</span>
        <span className="text-xs font-mono text-slate-300">{String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}</span>
      </div>
      <button type="button" onClick={recording ? stop : start}
        className={`flex w-full items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-semibold text-white ${recording ? 'bg-red-600' : 'bg-slate-700 hover:bg-slate-600'}`}>
        {recording ? <><Square className="h-3.5 w-3.5" /> रिकॉर्डिंग रोकें</> : <><Mic className="h-3.5 w-3.5" /> रिकॉर्ड शुरू करें</>}
      </button>
      {error && <p role="alert" className="text-[11px] text-red-300">{error}</p>}
      <p className="text-[10px] text-slate-500">3–12 सेकंड का साफ हिंदी नमूना बोलें। रिकॉर्डिंग इसी डिवाइस पर रहेगी।</p>
    </div>
  );
}

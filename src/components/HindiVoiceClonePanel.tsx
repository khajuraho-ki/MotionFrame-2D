import { useEffect, useRef, useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Download, Mic, Square, Volume2 } from 'lucide-react';

interface DeviceMemoryPlugin {
  getTotalRamGb(): Promise<{ totalRamGb: number }>;
}
const DeviceMemory = registerPlugin<DeviceMemoryPlugin>('DeviceMemory');

export function HindiVoiceClonePanel() {
  const [ramGb, setRamGb] = useState<number | null>(null);
  const [ramChecked, setRamChecked] = useState(false);
  const [sample, setSample] = useState<File | Blob | null>(null);
  const [sampleName, setSampleName] = useState('');
  const [referenceText, setReferenceText] = useState('');
  const [text, setText] = useState('');
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('मोबाइल हिंदी Voice Clone मॉडल तैयार किया जा रहा है।');
  const [audioUrl, setAudioUrl] = useState('');
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);

  useEffect(() => {
    let active = true;
    const detectRam = async () => {
      try {
        let total: number;
        if (Capacitor.isNativePlatform()) {
          const result = await DeviceMemory.getTotalRamGb();
          total = result.totalRamGb;
        } else {
          // Chromium reports a privacy-rounded deviceMemory value in GiB.
          const browserRam = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
          if (typeof browserRam !== 'number') {
            if (active) { setRamGb(0); setRamChecked(true); }
            return;
          }
          total = browserRam;
        }
        if (active) setRamGb(total);
      } catch {
        if (active) setRamGb(0);
      } finally {
        if (active) setRamChecked(true);
      }
    };
    void detectRam();
    return () => { active = false; };
  }, []);

  useEffect(() => () => {
    stream.current?.getTracks().forEach(track => track.stop());
    if (audioUrl) URL.revokeObjectURL(audioUrl);
  }, [audioUrl]);

  const startRecording = async () => {
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = media;
      chunks.current = [];
      const mime = ['audio/webm;codecs=opus', 'audio/mp4'].find(type => MediaRecorder.isTypeSupported(type));
      const rec = mime ? new MediaRecorder(media, { mimeType: mime }) : new MediaRecorder(media);
      recorder.current = rec;
      rec.ondataavailable = event => { if (event.data.size) chunks.current.push(event.data); };
      rec.onstop = () => {
        const blob = new Blob(chunks.current, { type: rec.mimeType || 'audio/webm' });
        setSample(blob);
        setSampleName(rec.mimeType.includes('mp4') ? 'reference.m4a' : 'reference.webm');
        media.getTracks().forEach(track => track.stop());
        stream.current = null;
        setStatus('रिकॉर्डिंग तैयार है। अब बोले गए शब्द लिखें।');
      };
      rec.start();
      setRecording(true);
      setStatus('रिकॉर्डिंग चालू है…');
    } catch {
      setStatus('माइक की अनुमति नहीं मिली। ऑडियो फ़ाइल चुनें।');
    }
  };

  const stopRecording = () => {
    if (recorder.current?.state === 'recording') recorder.current.stop();
    setRecording(false);
  };

  const generate = async () => {
    setStatus('मोबाइल के लिए ऑन-डिवाइस हिंदी मॉडल अभी तैयार किया जा रहा है। मॉडल तैयार होने से पहले कोई लोकल/कंप्यूटर सर्वर इस्तेमाल नहीं होगा।');
    return;
    if (!sample) { setStatus('पहले अपनी आवाज़ की रिकॉर्डिंग चुनें।'); return; }
    if (!referenceText.trim() || !text.trim()) { setStatus('रिकॉर्डिंग का सही हिंदी पाठ और नया हिंदी वाक्य दोनों भरें।'); return; }
    setBusy(true);
    setStatus('हिंदी मॉडल से आवाज़ बनाई जा रही है…');
    try {
      const health = await fetch('http://127.0.0.1:8765/health');
      if (!health.ok) throw new Error('स्थानीय हिंदी इंजन चालू नहीं है। कंप्यूटर पर server.py चलाएँ। मोबाइल ब्राउज़र में यह कंप्यूटर वाला लोकल इंजन उपलब्ध नहीं है।');
      const form = new FormData();
      form.append('reference_audio', sample, sampleName || 'reference.webm');
      form.append('reference_text', referenceText);
      form.append('text', text);
      const response = await fetch('http://127.0.0.1:8765/clone', { method: 'POST', body: form });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || 'हिंदी आवाज़ नहीं बन पाई।');
      }
      const blob = await response.blob();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setAudioUrl(URL.createObjectURL(blob));
      setStatus('हिंदी वॉइस क्लोन तैयार है।');
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      setStatus(message.includes('Failed to fetch') || message.includes('NetworkError')
        ? 'कनेक्शन नहीं हुआ: यह लोकल इंजन कंप्यूटर पर चलता है, मोबाइल Chrome में 127.0.0.1 मोबाइल को दर्शाता है। मोबाइल पर चलाने के लिए Android-compatible local engine या HTTPS server चाहिए।'
        : (message || 'स्थानीय इंजन से संपर्क नहीं हुआ।'));
    } finally {
      setBusy(false);
    }
  };

  if (!ramChecked) {
    return <section className="mb-3 rounded-lg border border-white/10 bg-[#0B0D12] p-3 text-xs text-slate-300">फोन की RAM जाँची जा रही है…</section>;
  }
  if (!ramGb || ramGb < 4) {
    return <section className="mb-3 rounded-lg border border-amber-400/30 bg-amber-950/10 p-3 text-xs text-amber-100">
      <div className="font-semibold">Voice Clone इस फोन पर उपलब्ध नहीं</div>
      <p className="mt-1 text-slate-300">फोन की उपलब्ध RAM जानकारी {ramGb ? `${ramGb} GB` : 'नहीं मिली'}। Voice Clone मॉडल केवल 4 GB या अधिक RAM वाले फोन के लिए रखा जाएगा। इस फोन में सामान्य Hindi Text-to-Voice चलता रहेगा; बड़ा Clone मॉडल डाउनलोड नहीं होगा।</p>
    </section>;
  }

  return (
    <section className="mb-3 space-y-2 rounded-lg border border-emerald-400/30 bg-emerald-950/10 p-3">
      <div className="flex items-center gap-2 text-xs font-semibold text-emerald-200">
        <Volume2 className="h-4 w-4" /> असली हिंदी Voice Cloning (स्थानीय मॉडल)
      </div>
      <p className="text-[10px] leading-relaxed text-slate-400">
        केवल हिंदी मॉडल। 4 GB या अधिक RAM वाले फोन के लिए। मॉडल मोबाइल संस्करण तैयार होने पर ही डाउनलोड होगा।
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={recording ? stopRecording : startRecording}
          className="rounded border border-white/15 bg-[#13161F] px-2 py-2 text-[11px] text-white">
          {recording ? <><Square className="mr-1 inline h-3 w-3" /> रिकॉर्डिंग रोकें</> : <><Mic className="mr-1 inline h-3 w-3" /> आवाज़ रिकॉर्ड करें</>}
        </button>
        <label className="cursor-pointer rounded border border-white/15 bg-[#13161F] px-2 py-2 text-center text-[11px] text-white">
          ऑडियो चुनें
          <input className="hidden" type="file" accept="audio/*" onChange={event => {
            const file = event.target.files?.[0];
            if (file) { setSample(file); setSampleName(file.name); setStatus('ऑडियो फ़ाइल चुनी गई।'); }
          }} />
        </label>
      </div>
      {sample && <p className="truncate text-[10px] text-emerald-300">आवाज़: {sampleName}</p>}
      <textarea value={referenceText} onChange={event => setReferenceText(event.target.value)}
        placeholder="रिकॉर्डिंग में जो हिंदी बोली है, वही यहाँ लिखें…" rows={2}
        className="w-full rounded border border-white/10 bg-[#13161F] p-2 text-xs text-white placeholder-slate-500" />
      <textarea value={text} onChange={event => setText(event.target.value)}
        placeholder="अपनी आवाज़ में यह हिंदी वाक्य बुलवाएँ…" rows={2}
        className="w-full rounded border border-white/10 bg-[#13161F] p-2 text-xs text-white placeholder-slate-500" />
      <button type="button" disabled={true} onClick={generate}
        className="w-full rounded bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
        {busy ? 'हिंदी आवाज़ बन रही है…' : 'मोबाइल मॉडल तैयार होने की प्रतीक्षा'}
      </button>
      <p className="text-[10px] text-slate-400">{status}</p>
      {audioUrl && <div className="space-y-2">
        <audio controls src={audioUrl} className="w-full" />
        <a href={audioUrl} download="chuha-hindi-voice.wav"
          className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
          <Download className="h-3 w-3" /> WAV डाउनलोड करें
        </a>
      </div>}
    </section>
  );
}

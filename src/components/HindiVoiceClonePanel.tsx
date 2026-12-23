import { useEffect, useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Cpu, Download, Mic, ShieldCheck, Volume2 } from 'lucide-react';
import { generateHindiVoiceClone, type HindiCloneProgress } from '../engine/hindiF5Runtime';
import { HindiVoiceRecorder } from './HindiVoiceRecorder';

interface DeviceMemoryPlugin {
  getTotalRamGb(): Promise<{ totalRamGb: number }>;
}
const DeviceMemory = registerPlugin<DeviceMemoryPlugin>('DeviceMemory');

type BrowserGpu = {
  requestAdapter: (options?: { powerPreference?: 'low-power' | 'high-performance' }) => Promise<{
    features: { has: (feature: string) => boolean };
  } | null>;
};

export function HindiVoiceClonePanel() {
  const [ramGb, setRamGb] = useState<number | null>(null);
  const [ramChecked, setRamChecked] = useState(false);
  const [gpuReady, setGpuReady] = useState(false);
  const [gpuChecked, setGpuChecked] = useState(false);
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [referenceText, setReferenceText] = useState('');
  const [text, setText] = useState('');
  const [consent, setConsent] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState<HindiCloneProgress | null>(null);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const detectDevice = async () => {
      try {
        let total: number;
        if (Capacitor.isNativePlatform()) {
          const result = await DeviceMemory.getTotalRamGb();
          total = result.totalRamGb;
        } else {
          const reported = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
          if (typeof reported !== 'number' || !Number.isFinite(reported) || reported <= 0) {
            if (active) setRamGb(null);
            return;
          }
          total = reported;
        }
        if (active) setRamGb(total);
      } catch {
        if (active) setRamGb(null);
      } finally {
        if (active) setRamChecked(true);
      }
    };
    const detectGpu = async () => {
      try {
        const gpu = (navigator as Navigator & { gpu?: BrowserGpu }).gpu;
        const adapter = await gpu?.requestAdapter({ powerPreference: 'high-performance' });
        if (active) setGpuReady(Boolean(adapter?.features.has('shader-f16')));
      } catch {
        if (active) setGpuReady(false);
      } finally {
        if (active) setGpuChecked(true);
      }
    };
    void detectDevice();
    void detectGpu();
    return () => { active = false; };
  }, []);

  useEffect(() => () => {
    if (outputUrl) URL.revokeObjectURL(outputUrl);
  }, [outputUrl]);

  const chooseReference = (file: File | null) => {
    setReferenceFile(file);
    setOutputUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return null;
    });
    setError(null);
  };

  const handleGenerate = async () => {
    if (!referenceFile || !referenceText.trim() || !text.trim() || !consent || generating) return;
    setError(null);
    setProgress(null);
    setGenerating(true);
    try {
      const storage = await navigator.storage?.estimate?.();
      const freeBytes = (storage?.quota ?? 0) - (storage?.usage ?? 0);
      if (!storage || freeBytes < 500 * 1024 * 1024) {
        throw new Error('इस फोन में मॉडल के लिए कम-से-कम 500 MB खाली browser storage चाहिए। जगह खाली करके फिर कोशिश करें।');
      }
      const blob = await generateHindiVoiceClone({
        referenceFile,
        referenceText,
        text,
        onProgress: setProgress,
      });
      const nextUrl = URL.createObjectURL(blob);
      setOutputUrl((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return nextUrl;
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'हिंदी voice cloning पूरी नहीं हो सकी।');
    } finally {
      setGenerating(false);
    }
  };

  if (!ramChecked || !gpuChecked) {
    return <div className="rounded-lg border border-white/10 bg-[#13161F] p-3 text-xs text-slate-300">फोन की RAM और GPU की जाँच हो रही है…</div>;
  }

  if (ramGb === null || ramGb < 4) {
    return (
      <div className="space-y-2 rounded-lg border border-amber-400/25 bg-amber-950/10 p-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-amber-200"><Cpu className="h-4 w-4" /> इस डिवाइस पर Voice Cloner उपलब्ध नहीं है</div>
        <p className="text-xs leading-relaxed text-slate-300">
          {ramGb !== null ? `डिवाइस की रिपोर्ट की गई RAM: लगभग ${ramGb} GB।` : 'इस ब्राउज़र/डिवाइस ने RAM की जानकारी उपलब्ध नहीं कराई।'}
          {' '}क्लोन मॉडल के लिए कम-से-कम 4 GB RAM चाहिए। इस डिवाइस पर मॉडल डाउनलोड नहीं होगा।
        </p>
        <p className="text-xs text-emerald-300">सामान्य Text to Voice अलग विकल्प में उपलब्ध रहेगा।</p>
      </div>
    );
  }

  if (!gpuReady) {
    return (
      <div className="space-y-2 rounded-lg border border-amber-400/25 bg-amber-950/10 p-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-amber-200"><Cpu className="h-4 w-4" /> इस फोन का GPU अभी समर्थित नहीं है</div>
        <p className="text-xs leading-relaxed text-slate-300">हिंदी FP16 मॉडल को WebGPU और shader-f16 सपोर्ट चाहिए। इस डिवाइस पर मॉडल डाउनलोड नहीं किया गया। सामान्य Text to Voice चलता रहेगा।</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-emerald-400/20 bg-[#0B0D12] p-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-emerald-200"><ShieldCheck className="h-4 w-4" /> हिंदी Voice Cloner — फोन पर ही प्रोसेसिंग</div>
      <p className="text-xs leading-relaxed text-slate-300">3–12 सेकंड की साफ reference आवाज़ रिकॉर्ड करें या फाइल चुनें। रिकॉर्डिंग में बोले गए शब्द ज्यों-के-त्यों लिखें। नया हिंदी text उसी आवाज़ में बनाया जाएगा। पहली बार लगभग 382 MiB के हिंदी मॉडल डाउनलोड होंगे; उसके बाद मॉडल फोन में cache रहेगा।</p>

      <div className="space-y-2">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-slate-200">1. आवाज़ की रिकॉर्डिंग चुनें</span>
          <input type="file" accept="audio/*" onChange={(event) => chooseReference(event.target.files?.[0] ?? null)}
            className="block w-full text-xs text-slate-300 file:mr-2 file:rounded-md file:border-0 file:bg-slate-700 file:px-3 file:py-2 file:text-xs file:text-white" />
        </label>
        <HindiVoiceRecorder onRecordingReady={chooseReference} />
        {referenceFile && <p className="text-[11px] text-emerald-300">चुना गया नमूना: {referenceFile.name}</p>}
      </div>

      <label className="block space-y-1">
        <span className="text-xs font-medium text-slate-200">2. रिकॉर्डिंग में बोले गए शब्द (हिंदी में)</span>
        <textarea value={referenceText} onChange={(event) => setReferenceText(event.target.value)} rows={2}
          placeholder="उदाहरण: नमस्कार, मेरा नाम..." className="w-full rounded-md border border-white/10 bg-[#13161F] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none" />
      </label>

      <label className="block space-y-1">
        <span className="text-xs font-medium text-slate-200">3. इस आवाज़ में क्या बुलवाना है?</span>
        <textarea value={text} onChange={(event) => setText(event.target.value)} rows={3}
          placeholder="अपना नया हिंदी संवाद लिखें…" className="w-full rounded-md border border-white/10 bg-[#13161F] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none" />
      </label>

      <label className="flex items-start gap-2 text-[11px] leading-relaxed text-slate-300">
        <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-0.5" />
        मेरे पास इस आवाज़ को clone करने की अनुमति है। रिकॉर्डिंग और text इस फोन से बाहर नहीं भेजे जाएँगे।
      </label>

      <button type="button" disabled={!referenceFile || !referenceText.trim() || !text.trim() || !consent || generating} onClick={handleGenerate}
        className="flex w-full items-center justify-center gap-2 rounded-md bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">
        {generating ? <Download className="h-4 w-4 animate-pulse" /> : <Mic className="h-4 w-4" />}
        {generating ? 'हिंदी आवाज़ तैयार हो रही है…' : 'इस आवाज़ में हिंदी बोलें'}
      </button>

      {generating && progress && (
        <div className="space-y-1">
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${Math.max(0, Math.min(100, progress.percent))}%` }} /></div>
          <p className="text-[11px] text-slate-400">{progress.message}</p>
        </div>
      )}
      {error && <p role="alert" className="rounded-md border border-red-400/20 bg-red-950/20 p-2 text-xs text-red-200">{error}</p>}
      {outputUrl && (
        <div className="space-y-2 rounded-md border border-emerald-400/20 bg-emerald-950/10 p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-200"><Volume2 className="h-4 w-4" /> हिंदी audio तैयार</div>
          <audio controls src={outputUrl} className="w-full" />
          <a href={outputUrl} download="chuha-ai-hindi-voice.wav" className="inline-flex rounded-md bg-emerald-700 px-3 py-2 text-xs font-semibold text-white">WAV डाउनलोड करें</a>
        </div>
      )}
      <p className="text-[10px] leading-relaxed text-slate-500">मॉडल: SPRINGLab Hindi F5-TTS, CC-BY-4.0। यह FP16 WebGPU build है। यदि इस फोन पर GPU memory कम हुई या ONNX operator समर्थित नहीं हुआ, generation error दिखेगा; Text to Voice अलग रहेगा।</p>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Cpu, Download, ShieldCheck } from 'lucide-react';

interface DeviceMemoryPlugin {
  getTotalRamGb(): Promise<{ totalRamGb: number }>;
}
const DeviceMemory = registerPlugin<DeviceMemoryPlugin>('DeviceMemory');

export function HindiVoiceClonePanel() {
  const [ramGb, setRamGb] = useState<number | null>(null);
  const [ramChecked, setRamChecked] = useState(false);

  useEffect(() => {
    let active = true;
    const detectRam = async () => {
      try {
        let total: number;
        if (Capacitor.isNativePlatform()) {
          const result = await DeviceMemory.getTotalRamGb();
          total = result.totalRamGb;
        } else {
          // Browser API is privacy-rounded; if unavailable, fail closed.
          const reported = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
          if (typeof reported !== 'number') {
            if (active) setRamGb(0);
            return;
          }
          total = reported;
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

  if (!ramChecked) {
    return (
      <div className="rounded-lg border border-white/10 bg-[#13161F] p-3 text-xs text-slate-300">
        फोन की RAM जाँची जा रही है…
      </div>
    );
  }

  if (!ramGb || ramGb < 4) {
    return (
      <div className="space-y-2 rounded-lg border border-amber-400/25 bg-amber-950/10 p-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
          <Cpu className="h-4 w-4" /> इस फोन में Voice Cloner उपलब्ध नहीं
        </div>
        <p className="text-xs leading-relaxed text-slate-300">
          {ramGb ? `डिवाइस की रिपोर्ट की गई RAM: लगभग ${ramGb} GB।` : 'ब्राउज़र RAM की जानकारी नहीं दे रहा है।'}
          {' '}Voice Cloner केवल कम-से-कम 4 GB RAM वाले फोन के लिए होगा। बड़ा मॉडल डाउनलोड नहीं होगा।
        </p>
        <p className="text-xs text-emerald-300">सामान्य Text to Voice दूसरे विकल्प में चलता रहेगा।</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-emerald-400/25 bg-emerald-950/10 p-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-emerald-200">
        <ShieldCheck className="h-4 w-4" /> आपका फोन Voice Cloner के लिए योग्य है
      </div>
      <p className="text-xs text-slate-300">रिपोर्ट की गई RAM: लगभग {ramGb} GB। 4 GB की न्यूनतम शर्त पूरी है।</p>
      <div className="rounded-md border border-amber-400/20 bg-amber-950/10 p-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
          <Download className="h-4 w-4" /> हिंदी मोबाइल मॉडल तैयार किया जा रहा है
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-300">
          अभी मोबाइल ONNX मॉडल और उसका ऑडियो डिकोडर तैयार व जाँचा नहीं गया है। इसलिए अभी रिकॉर्डिंग या Generate बटन नहीं दिखाया जा रहा। मॉडल तैयार होने पर यहीं अलग से डाउनलोड होगा; APK में शामिल नहीं होगा।
        </p>
      </div>
      <p className="text-[11px] text-slate-400">Voice data फोन पर ही रहेगा। कोई Paid API या English TTS मॉडल इस्तेमाल नहीं होगा।</p>
    </div>
  );
}

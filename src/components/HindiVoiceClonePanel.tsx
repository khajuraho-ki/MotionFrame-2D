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
          // Browser API is privacy-rounded, so an unavailable value must fail closed.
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

  if (ramGb === null || ramGb < 4) {
    return (
      <div className="space-y-2 rounded-lg border border-amber-400/25 bg-amber-950/10 p-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
          <Cpu className="h-4 w-4" /> इस डिवाइस पर Voice Cloner मॉडल डाउनलोड नहीं होगा
        </div>
        <p className="text-xs leading-relaxed text-slate-300">
          {ramGb !== null ? `डिवाइस की रिपोर्ट की गई RAM: लगभग ${ramGb} GB।` : 'इस ब्राउज़र/डिवाइस ने RAM की जानकारी उपलब्ध नहीं कराई।'}
          {' '}क्लोन मॉडल के लिए कम-से-कम 4 GB RAM की शर्त है। कम RAM या अज्ञात RAM पर मॉडल डाउनलोड बंद रहेगा।
        </p>
        <p className="text-xs text-emerald-300">सामान्य Text to Voice अलग विकल्प में उपलब्ध रहेगा।</p>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-lg border border-amber-400/25 bg-amber-950/10 p-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
        <ShieldCheck className="h-4 w-4" /> RAM की न्यूनतम शर्त पूरी है — क्लोनिंग अभी चालू नहीं
      </div>
      <p className="text-xs text-slate-300">रिपोर्ट की गई RAM: लगभग {ramGb} GB। यह केवल शुरुआती पात्रता जाँच है, सफल प्रदर्शन की गारंटी नहीं।</p>
      <div className="rounded-md border border-white/10 bg-[#13161F] p-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
          <Download className="h-4 w-4" /> हिंदी मोबाइल मॉडल अभी तैयार नहीं है
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-300">
          असली cloning के लिए Hindi model, reference-audio conditioning, tokenizer और audio decoder को मोबाइल पर चलने वाले रूप में जोड़कर जाँचना बाकी है। अभी इस स्क्रीन से recording, model download या cloned audio generation नहीं होती।
        </p>
      </div>
      <p className="text-[11px] text-slate-400">इसलिए अभी कोई voice recording नहीं माँगी जाती और कोई clone model डाउनलोड नहीं होता। APK/AAB का आकार भी नहीं बढ़ेगा।</p>
    </div>
  );
}

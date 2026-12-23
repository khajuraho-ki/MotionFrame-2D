import { HindiVoiceClonePanel } from './HindiVoiceClonePanel';

interface VoiceClonerPanelProps {
  selectedVoiceId?: string;
  cloneStrength: number;
  onSelectVoice: (voiceId: string | undefined) => void;
  onChangeStrength: (strength: number) => void;
}

/**
 * True Hindi voice-cloning area.
 * Kept separate from Text-to-Voice so the existing speech synthesis controls
 * cannot be mistaken for a cloned voice. The mobile ONNX model is not yet
 * available; HindiVoiceClonePanel reports device eligibility and readiness.
 */
export function VoiceClonerPanel(_props: VoiceClonerPanelProps) {
  return (
    <div className="space-y-3 rounded-lg border border-emerald-400/20 bg-[#0B0D12] p-3">
      <div>
        <h3 className="text-sm font-semibold text-emerald-200">Hindi Voice Cloner</h3>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
          अपनी रिकॉर्डिंग से नई हिंदी आवाज़ बनाएँ। यह सुविधा फोन पर ही चलेगी; कोई आवाज़ सर्वर पर नहीं भेजी जाएगी।
        </p>
      </div>
      <HindiVoiceClonePanel />
    </div>
  );
}

import { HindiVoiceClonePanel } from './HindiVoiceClonePanel';

interface VoiceClonerPanelProps {
  selectedVoiceId?: string;
  cloneStrength: number;
  onSelectVoice: (voiceId: string | undefined) => void;
  onChangeStrength: (strength: number) => void;
}

/**
 * Separate Hindi voice-cloning area. This deliberately does not reuse the
 * acoustic fingerprint / voice-match feature as a substitute for generation.
 * Until a complete mobile model and decoder are validated, this panel must
 * clearly report that real reference-conditioned cloning is unavailable.
 */
export function VoiceClonerPanel(_props: VoiceClonerPanelProps) {
  return (
    <div className="space-y-3 rounded-lg border border-amber-400/20 bg-[#0B0D12] p-3">
      <div>
        <h3 className="text-sm font-semibold text-amber-200">हिंदी Voice Cloner</h3>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
          यह विकल्प Text to Voice से अलग है। असली cloning में आपकी अनुमति वाली reference recording और उसका सही transcript लेकर उसी आवाज़ में नया हिंदी audio बनना चाहिए।
        </p>
      </div>
      <HindiVoiceClonePanel />
    </div>
  );
}

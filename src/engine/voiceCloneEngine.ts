import {
  analyzeVoiceAudio,
  computeRecommendedPitch,
} from './svaraVoice/audioEngine';
import {
  generateVoiceOnCloud,
  type CloudMode,
  type CloudProgressEvent,
} from './svaraVoice/cloudCloner';
import type { MasteringSettings, VoiceProfile } from './svaraVoice/studio';
import type { HindiVoiceProfile } from './voiceCloneStore';

export interface HindiCloneProgress {
  message: string;
  current?: number;
  total?: number;
}

const DEFAULT_MASTERING: MasteringSettings = {
  pitchSemitones: 0,
  speedRate: 1,
  eqPreset: 'natural',
  warmthGainDb: 0,
  presenceGainDb: 0,
  highPassHz: 80,
  pauseBetweenLinesMs: 280,
  normalizeAudio: true,
  trimSilence: false,
  compressVoice: true,
};

function toPanelProgress(event: CloudProgressEvent): HindiCloneProgress {
  return {
    message: event.message,
    current: event.chunkIndex,
    total: event.totalChunks,
  };
}

async function buildSvaraProfile(profile: HindiVoiceProfile): Promise<VoiceProfile> {
  const analysis = await analyzeVoiceAudio(profile.audioBlob);
  const now = profile.createdAt || Date.now();
  return {
    id: profile.id,
    name: profile.name,
    language: 'hi-IN',
    createdAt: now,
    updatedAt: now,
    audioBlob: profile.audioBlob,
    mimeType: profile.mimeType || profile.audioBlob.type || 'audio/webm',
    analysis,
    recommendedPitch: computeRecommendedPitch(analysis.pitchHz),
    recommendedRate: 1,
  };
}

/**
 * Uses the complete Svara Studio cloud-cloning pipeline, but pins the
 * generation language to Hindi. No voice model is downloaded to the phone.
 */
export async function cloneHindiVoice(options: {
  text: string;
  profile: HindiVoiceProfile;
  serverUrl?: string;
  onProgress: (progress: HindiCloneProgress) => void;
}): Promise<{ blob: Blob; durationSec: number; waveformPeaks: number[] }> {
  const profile = await buildSvaraProfile(options.profile);
  const mode: CloudMode = options.serverUrl?.trim() ? 'custom' : 'public-chatterbox';
  const result = await generateVoiceOnCloud({
    script: options.text.trim(),
    profile,
    mode,
    customUrl: options.serverUrl?.trim(),
    languageOverride: 'hi',
    expressiveness: 0.5,
    mastering: DEFAULT_MASTERING,
    onProgress: (event) => options.onProgress(toPanelProgress(event)),
  });
  return { blob: result.wavBlob, durationSec: result.durationSec, waveformPeaks: result.waveformPeaks };
}

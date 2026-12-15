import { useState } from 'react';
import {
  ArrowRight,
  Check,
  Download,
  Eye,
  EyeOff,
  FlipHorizontal,
  Layers,
  Loader2,
  Mic,
  Move,
  Plus,
  RotateCw,
  Square,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import type {
  AnimationScene,
  IdleActionType,
  SceneLayer,
  TrailEffectType,
  VoiceCharacter,
  VoiceEmotion,
  VoiceTrackConfig,
} from '../types/animation';
import { DEFAULT_VOICE_CONFIG, resolveVoiceEmotion } from '../engine/voiceEngine';

interface PromptSidebarProps {
  scene: AnimationScene;
  selectedLayerId: string | null;
  isGenerating: boolean;
  errorMessage: string | null;
  isVoiceSynthesizing: boolean;
  isVoicePlaying: boolean;
  onSelectLayer: (layerId: string | null) => void;
  onGenerateScene: (prompt: string) => Promise<boolean>;
  onMovePrompt: (prompt: string) => Promise<void>;
  onRetryLast: () => void;
  onUpdateLayer: (layerId: string, updater: (layer: SceneLayer) => SceneLayer) => void;
  onDeleteLayer: (layerId: string) => void;
  onAddLayer: (presetKey: string) => void;
  onUpdateVoiceConfig: (voiceover: VoiceTrackConfig) => void;
  onPreviewVoice: (voiceover: VoiceTrackConfig) => Promise<void>;
  onStopVoice: () => void;
  onApplyVoiceToVideo: (voiceover: VoiceTrackConfig) => Promise<void>;
  onDownloadVoiceAudio: (voiceover: VoiceTrackConfig) => Promise<void>;
}

const CREATE_EXAMPLES = [
  'Ek orange billi park me uchhal rahi hai aur titli ud rahi hai',
  'Ek red car night city me fast chal rahi hai with rain',
  'Ek ladka ro raha hai aur aansuon se balti bhar gayi',
];

const MOVE_EXAMPLES = [
  'Jump high in the air and do a 360 spin',
  'Move fast from left to right with sparkles',
  'Fly up into the sky and wave happily',
  'Zoom camera in slowly and add falling rain',
];

const VOICE_EXAMPLES: { label: string; text: string; emotion: VoiceEmotion }[] = [
  {
    label: 'Crying / Rona',
    text: 'Mera dil toot gaya hai... please mujhe chhod kar mat jao!',
    emotion: 'crying',
  },
  {
    label: 'Angry / Gussa',
    text: 'Chup ho jao! Tumne yeh kya kar diya, main chhodunga nahi!',
    emotion: 'angry',
  },
  {
    label: 'Happy / Khush',
    text: 'Wah! Aaj main bahut khush hoon, hum jeet gaye!',
    emotion: 'happy',
  },
  {
    label: 'Scared / Darr',
    text: 'Bachao! Wahan andhere mein koi hai... mujhe darr lag raha hai!',
    emotion: 'scared',
  },
];

const VOICE_EMOTIONS: { value: VoiceEmotion; label: string }[] = [
  { value: 'auto', label: 'Auto Detect Emotion' },
  { value: 'crying', label: 'Crying / Rona (Sobbing)' },
  { value: 'sad', label: 'Sad / Udaas (Heavy)' },
  { value: 'angry', label: 'Angry / Gussa (Fierce)' },
  { value: 'happy', label: 'Happy / Khush (Cheerful)' },
  { value: 'laughing', label: 'Laughing / Hasna (Giggle)' },
  { value: 'scared', label: 'Scared / Darr (Trembling)' },
  { value: 'romantic', label: 'Romantic / Pyaar (Soft)' },
  { value: 'dramatic', label: 'Dramatic / Heroic (Deep)' },
  { value: 'whisper', label: 'Whisper / Dheeme (Secret)' },
];

const VOICE_CHARACTERS: { value: VoiceCharacter; label: string }[] = [
  { value: 'male', label: 'Boy / Male' },
  { value: 'female', label: 'Girl / Female' },
  { value: 'kid', label: 'Kid / Child' },
  { value: 'narrator', label: 'Storyteller' },
];

const IDLE_ACTIONS: { value: IdleActionType; label: string }[] = [
  { value: 'none', label: 'Static' },
  { value: 'walk', label: 'Walk' },
  { value: 'run', label: 'Run' },
  { value: 'jump', label: 'Jump' },
  { value: 'wave', label: 'Wave' },
  { value: 'fly', label: 'Fly' },
  { value: 'float', label: 'Float' },
  { value: 'bounce', label: 'Bounce' },
  { value: 'spin', label: 'Spin' },
  { value: 'pulse', label: 'Pulse' },
  { value: 'sway', label: 'Sway' },
  { value: 'drive', label: 'Drive' },
  { value: 'swim', label: 'Swim' },
  { value: 'orbit', label: 'Orbit' },
  { value: 'shake', label: 'Shake' },
];

const TRAIL_EFFECTS: { value: TrailEffectType; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'sparkles', label: 'Sparkles' },
  { value: 'dust', label: 'Dust' },
  { value: 'smoke', label: 'Smoke' },
  { value: 'fire', label: 'Fire' },
  { value: 'bubbles', label: 'Bubbles' },
  { value: 'speedlines', label: 'Speedlines' },
];

const ACTOR_PRESETS: { key: string; label: string }[] = [
  { key: 'boy', label: 'Hero Boy' },
  { key: 'ninja', label: 'Ninja' },
  { key: 'cat', label: 'Cat' },
  { key: 'bird', label: 'Bird' },
  { key: 'rocket', label: 'Rocket' },
  { key: 'car', label: 'Car' },
  { key: 'ufo', label: 'UFO' },
  { key: 'speech', label: 'Speech Bubble' },
];

export function PromptSidebar({
  scene,
  selectedLayerId,
  isGenerating,
  errorMessage,
  isVoiceSynthesizing,
  isVoicePlaying,
  onSelectLayer,
  onGenerateScene,
  onMovePrompt,
  onRetryLast,
  onUpdateLayer,
  onDeleteLayer,
  onAddLayer,
  onUpdateVoiceConfig,
  onPreviewVoice,
  onStopVoice,
  onApplyVoiceToVideo,
  onDownloadVoiceAudio,
}: PromptSidebarProps) {
  const [mode, setMode] = useState<'create' | 'move' | 'voice'>('create');
  const [promptText, setPromptText] = useState('');
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [voiceAppliedFlash, setVoiceAppliedFlash] = useState(false);

  const voiceConfig: VoiceTrackConfig = scene.voiceover ?? DEFAULT_VOICE_CONFIG;
  const resolvedEmotion = resolveVoiceEmotion(voiceConfig, scene);
  const selectedLayer = scene.layers.find((l) => l.id === selectedLayerId) || null;

  const patchVoice = (patch: Partial<VoiceTrackConfig>) => {
    onUpdateVoiceConfig({ ...voiceConfig, ...patch });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = promptText.trim();
    if (!trimmed || isGenerating) return;

    if (mode === 'create') {
      const ok = await onGenerateScene(trimmed);
      if (ok) {
        setPromptText('');
      }
    } else if (mode === 'move') {
      await onMovePrompt(trimmed);
      setPromptText('');
    }
  };

  const handleQuickPrompt = async (text: string) => {
    if (isGenerating) return;
    if (mode === 'create') {
      await onGenerateScene(text);
    } else if (mode === 'move') {
      await onMovePrompt(text);
    }
  };

  const handleApplyVoice = async () => {
    if (!voiceConfig.text.trim() || isVoiceSynthesizing) return;
    await onApplyVoiceToVideo({ ...voiceConfig, enabled: true });
    setVoiceAppliedFlash(true);
    setTimeout(() => setVoiceAppliedFlash(false), 1800);
  };

  const applyQuickPath = (layer: SceneLayer, pathType: 'l2r' | 'r2l' | 'jump' | 'center') => {
    onUpdateLayer(layer.id, (l) => {
      const baseY = l.keyframes[0]?.y ?? 68;
      if (pathType === 'l2r') {
        return {
          ...l,
          flipX: false,
          keyframes: [
            { time: 0, x: 12, y: baseY, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
            { time: 1, x: 88, y: baseY, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
          ],
        };
      }
      if (pathType === 'r2l') {
        return {
          ...l,
          flipX: true,
          keyframes: [
            { time: 0, x: 88, y: baseY, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
            { time: 1, x: 12, y: baseY, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
          ],
        };
      }
      if (pathType === 'jump') {
        return {
          ...l,
          keyframes: [
            { time: 0, x: 20, y: 72, scale: 1, rotation: 0, opacity: 1, easing: 'easeOut' },
            { time: 0.5, x: 50, y: 32, scale: 1.08, rotation: 0, opacity: 1, easing: 'easeInOut' },
            { time: 1, x: 80, y: 72, scale: 1, rotation: 0, opacity: 1, easing: 'spring' },
          ],
          motionBehavior: { ...l.motionBehavior, idleAction: 'jump', squashStretch: true },
        };
      }
      return {
        ...l,
        keyframes: [
          { time: 0, x: 50, y: 60, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
          { time: 1, x: 50, y: 60, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
        ],
      };
    });
  };

  return (
    <aside className="flex min-h-0 w-full flex-col border-b border-white/10 bg-[#13161F] lg:w-[340px] lg:shrink-0 lg:border-r lg:border-b-0">
      {/* Mode Switcher & Director Panel */}
      <div className="border-b border-white/10 p-4">
        <div className="mb-3 grid grid-cols-3 gap-1 rounded-lg bg-[#0B0D12] p-1">
          <button
            type="button"
            onClick={() => setMode('create')}
            className={`flex items-center justify-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'create'
                ? 'bg-[#1D2230] text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Wand2 className="h-3 w-3" />
            2D Scene
          </button>
          <button
            type="button"
            onClick={() => setMode('move')}
            className={`flex items-center justify-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'move'
                ? 'bg-[#1D2230] text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Move className="h-3 w-3" />
            Move
          </button>
          <button
            type="button"
            onClick={() => setMode('voice')}
            className={`flex items-center justify-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'voice'
                ? 'bg-[#1D2230] text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Mic className="h-3 w-3" />
            Text to Voice
          </button>
        </div>

        {mode === 'voice' ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">Emotional Dialogue / Script</span>
              <span className="rounded bg-white/5 px-1.5 py-0.5 text-[11px] capitalize text-[#FF856B]">
                {resolvedEmotion}
              </span>
            </div>

            <textarea
              value={voiceConfig.text}
              onChange={(e) => patchVoice({ text: e.target.value })}
              rows={3}
              placeholder='Dialogue likhein (Hindi / Hinglish / English) — e.g. "Mera dil toot gaya... please mat jao!"'
              className="w-full resize-none rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-[#FF5A36] focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Pure Emotion</label>
                <select
                  value={voiceConfig.emotion}
                  onChange={(e) => patchVoice({ emotion: e.target.value as VoiceEmotion })}
                  className="w-full rounded-md border border-white/10 bg-[#0B0D12] px-2 py-1.5 text-xs text-white focus:border-[#FF5A36] focus:outline-none"
                >
                  {VOICE_EMOTIONS.map((em) => (
                    <option key={em.value} value={em.value}>
                      {em.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Voice Character</label>
                <select
                  value={voiceConfig.character}
                  onChange={(e) => patchVoice({ character: e.target.value as VoiceCharacter })}
                  className="w-full rounded-md border border-white/10 bg-[#0B0D12] px-2 py-1.5 text-xs text-white focus:border-[#FF5A36] focus:outline-none"
                >
                  {VOICE_CHARACTERS.map((ch) => (
                    <option key={ch.value} value={ch.value}>
                      {ch.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Language</label>
                <select
                  value={voiceConfig.language}
                  onChange={(e) =>
                    patchVoice({ language: e.target.value as VoiceTrackConfig['language'] })
                  }
                  className="w-full rounded-md border border-white/10 bg-[#0B0D12] px-1.5 py-1 text-[11px] text-white focus:border-[#FF5A36] focus:outline-none"
                >
                  <option value="auto">Auto</option>
                  <option value="hi">Hindi</option>
                  <option value="en">English</option>
                </select>
              </div>

              <div>
                <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                  <span>Pitch</span>
                  <span className="font-mono-tabular">
                    {voiceConfig.pitchShift > 0 ? `+${voiceConfig.pitchShift}` : voiceConfig.pitchShift}
                  </span>
                </div>
                <input
                  type="range"
                  min={-5}
                  max={5}
                  step={1}
                  value={voiceConfig.pitchShift}
                  onChange={(e) => patchVoice({ pitchShift: Number(e.target.value) })}
                  className="w-full accent-[#FF5A36]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                  <span>Speed</span>
                  <span className="font-mono-tabular">{voiceConfig.speed.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min={0.75}
                  max={1.3}
                  step={0.05}
                  value={voiceConfig.speed}
                  onChange={(e) => patchVoice({ speed: Number(e.target.value) })}
                  className="w-full accent-[#FF5A36]"
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                <span>Emotion Depth</span>
                <span className="font-mono-tabular">
                  {Math.round(voiceConfig.emotionIntensity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.35}
                max={1}
                step={0.05}
                value={voiceConfig.emotionIntensity}
                onChange={(e) => patchVoice({ emotionIntensity: Number(e.target.value) })}
                className="w-full accent-[#FF5A36]"
              />
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={voiceConfig.enabled}
                  onChange={(e) => patchVoice({ enabled: e.target.checked })}
                  className="rounded accent-[#FF5A36]"
                />
                <span>Include in Video</span>
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={voiceConfig.showSubtitles}
                  onChange={(e) => patchVoice({ showSubtitles: e.target.checked })}
                  className="rounded accent-[#FF5A36]"
                />
                <span>Show Subtitles</span>
              </label>
            </div>

            <div className="space-y-2 pt-0.5">
              {isVoicePlaying ? (
                <button
                  type="button"
                  onClick={onStopVoice}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#FF5A36] bg-[#FF5A36]/15 px-4 py-2 text-sm font-semibold text-[#FF856B] transition-colors hover:bg-[#FF5A36]/25"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop Voice Preview
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isVoiceSynthesizing || !voiceConfig.text.trim()}
                  onClick={() => onPreviewVoice(voiceConfig)}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#FF5A36] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#e84b28] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isVoiceSynthesizing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating Emotional Voice...
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-4 w-4" />
                      Preview Emotional Voice
                    </>
                  )}
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isVoiceSynthesizing || !voiceConfig.text.trim()}
                  onClick={handleApplyVoice}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-[#0B0D12] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:text-white disabled:opacity-50"
                >
                  {voiceAppliedFlash ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Synced!
                    </>
                  ) : (
                    <span>Sync to Video</span>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isVoiceSynthesizing || !voiceConfig.text.trim()}
                  onClick={() => onDownloadVoiceAudio(voiceConfig)}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-[#0B0D12] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:text-white disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Save .WAV
                </button>
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs text-slate-500">Try emotional dialogues</p>
              <div className="flex flex-wrap gap-1.5">
                {VOICE_EXAMPLES.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    disabled={isVoiceSynthesizing}
                    onClick={() => {
                      const next: VoiceTrackConfig = {
                        ...voiceConfig,
                        enabled: true,
                        text: ex.text,
                        emotion: ex.emotion,
                      };
                      onUpdateVoiceConfig(next);
                      onPreviewVoice(next);
                    }}
                    className="rounded-md border border-white/8 bg-[#0B0D12] px-2 py-1 text-left text-[11px] text-slate-300 transition-colors hover:border-white/20 hover:text-white disabled:opacity-50"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>
                  {mode === 'move'
                    ? selectedLayer
                      ? `Target: ${selectedLayer.name}`
                      : 'Target: Entire Scene'
                    : 'Describe your 2D animation'}
                </span>
                {mode === 'move' && selectedLayer && (
                  <button
                    type="button"
                    onClick={() => onSelectLayer(null)}
                    className="text-[#FF856B] hover:underline"
                  >
                    All layers
                  </button>
                )}
              </div>

              <textarea
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                rows={3}
                placeholder={
                  mode === 'move'
                    ? 'e.g. "Is character ko jump karvao aur right side bhagao" or "Make it fly and spin"'
                    : 'e.g. "A cute blue robot dancing in a rainy neon city"'
                }
                className="w-full resize-none rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#FF5A36] focus:outline-none"
              />

              {errorMessage && (
                <div className="flex items-start justify-between gap-2 rounded-md bg-rose-500/10 px-2.5 py-2 text-xs text-rose-300">
                  <span>{errorMessage}</span>
                  <button
                    type="button"
                    onClick={onRetryLast}
                    disabled={isGenerating}
                    className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-2 py-0.5 font-medium text-rose-200 hover:bg-rose-500/30 shrink-0"
                  >
                    <RotateCw className="h-3 w-3" />
                    Retry
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={isGenerating || !promptText.trim()}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#FF5A36] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#e84b28] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {mode === 'create' ? 'Creating Scene...' : 'Applying Motion...'}
                  </>
                ) : (
                  <>
                    <span>
                      {mode === 'create' ? 'Generate 2D Animation' : 'Animate with Prompt'}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {/* Quick suggestions */}
            <div className="mt-3">
              <p className="mb-1.5 text-xs text-slate-500">
                {mode === 'move' ? 'Quick motion prompts' : 'Try a scene idea'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(mode === 'move' ? MOVE_EXAMPLES : CREATE_EXAMPLES).map((example) => (
                  <button
                    key={example}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => handleQuickPrompt(example)}
                    className="rounded-md border border-white/8 bg-[#0B0D12] px-2 py-1 text-left text-xs text-slate-300 transition-colors hover:border-white/20 hover:text-white disabled:opacity-50"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Layers & Quick Inspector */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4">
        <div className="relative mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
            <Layers className="h-3.5 w-3.5 text-slate-400" />
            <span>Scene Layers ({scene.layers.length})</span>
          </div>
          <button
            type="button"
            onClick={() => setShowAddMenu((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#0B0D12] px-2 py-1 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:text-white"
          >
            <Plus className="h-3 w-3" />
            Add Actor
          </button>

          {showAddMenu && (
            <div className="absolute top-8 right-0 z-30 w-44 rounded-lg border border-white/10 bg-[#1B202C] p-1.5 shadow-xl">
              {ACTOR_PRESETS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    onAddLayer(item.key);
                    setShowAddMenu(false);
                  }}
                  className="flex w-full items-center rounded px-2.5 py-1.5 text-left text-xs text-slate-200 transition-colors hover:bg-white/10"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="divide-y divide-white/6 rounded-lg border border-white/8 bg-[#0B0D12]">
          {scene.layers.map((layer) => {
            const isSelected = selectedLayerId === layer.id;
            return (
              <div
                key={layer.id}
                onClick={() => onSelectLayer(isSelected ? null : layer.id)}
                className={`flex cursor-pointer items-center justify-between px-3 py-2 text-xs transition-colors ${
                  isSelected ? 'bg-[#FF5A36]/12 text-white' : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                <div className="min-w-0 flex-1 pr-2">
                  <div className="truncate font-medium">{layer.name}</div>
                  <div className="truncate text-[11px] text-slate-500">
                    {layer.motionBehavior.idleAction} · {layer.keyframes.length} keyframes
                  </div>
                </div>

                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    title="Flip horizontal"
                    aria-label={`Flip ${layer.name}`}
                    onClick={() =>
                      onUpdateLayer(layer.id, (l) => ({ ...l, flipX: !l.flipX }))
                    }
                    className={`rounded p-1 transition-colors ${
                      layer.flipX ? 'text-[#FF856B]' : 'text-slate-500 hover:text-slate-200'
                    }`}
                  >
                    <FlipHorizontal className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    title={layer.visible ? 'Hide layer' : 'Show layer'}
                    aria-label={`Toggle visibility for ${layer.name}`}
                    onClick={() =>
                      onUpdateLayer(layer.id, (l) => ({ ...l, visible: !l.visible }))
                    }
                    className="rounded p-1 text-slate-400 transition-colors hover:text-white"
                  >
                    {layer.visible ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5 text-slate-600" />
                    )}
                  </button>

                  <button
                    type="button"
                    title="Remove layer"
                    aria-label={`Delete ${layer.name}`}
                    onClick={() => onDeleteLayer(layer.id)}
                    className="rounded p-1 text-slate-500 transition-colors hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Layer Quick Motion Controls */}
        {selectedLayer && (
          <div className="mt-4 space-y-3 rounded-lg border border-white/8 bg-[#0B0D12] p-3">
            <div className="text-xs font-medium text-white">
              Motion Controls · {selectedLayer.name}
            </div>

            <div>
              <span className="mb-1.5 block text-[11px] text-slate-400">Quick Move Path</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => applyQuickPath(selectedLayer, 'l2r')}
                  className="rounded border border-white/10 bg-[#13161F] px-2 py-1 text-[11px] text-slate-200 hover:border-white/25"
                >
                  Left → Right
                </button>
                <button
                  type="button"
                  onClick={() => applyQuickPath(selectedLayer, 'r2l')}
                  className="rounded border border-white/10 bg-[#13161F] px-2 py-1 text-[11px] text-slate-200 hover:border-white/25"
                >
                  Right → Left
                </button>
                <button
                  type="button"
                  onClick={() => applyQuickPath(selectedLayer, 'jump')}
                  className="rounded border border-white/10 bg-[#13161F] px-2 py-1 text-[11px] text-slate-200 hover:border-white/25"
                >
                  Jump Arc
                </button>
                <button
                  type="button"
                  onClick={() => applyQuickPath(selectedLayer, 'center')}
                  className="rounded border border-white/10 bg-[#13161F] px-2 py-1 text-[11px] text-slate-200 hover:border-white/25"
                >
                  Center Hold
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Action Loop</label>
                <select
                  value={selectedLayer.motionBehavior.idleAction}
                  onChange={(e) =>
                    onUpdateLayer(selectedLayer.id, (l) => ({
                      ...l,
                      motionBehavior: {
                        ...l.motionBehavior,
                        idleAction: e.target.value as IdleActionType,
                      },
                    }))
                  }
                  className="w-full rounded-md border border-white/10 bg-[#13161F] px-2 py-1.5 text-xs text-white focus:border-[#FF5A36] focus:outline-none"
                >
                  {IDLE_ACTIONS.map((a) => (
                    <option key={a.value} value={a.value}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Trail FX</label>
                <select
                  value={selectedLayer.motionBehavior.trailEffect}
                  onChange={(e) =>
                    onUpdateLayer(selectedLayer.id, (l) => ({
                      ...l,
                      motionBehavior: {
                        ...l.motionBehavior,
                        trailEffect: e.target.value as TrailEffectType,
                      },
                    }))
                  }
                  className="w-full rounded-md border border-white/10 bg-[#13161F] px-2 py-1.5 text-xs text-white focus:border-[#FF5A36] focus:outline-none"
                >
                  {TRAIL_EFFECTS.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                <span>Size</span>
                <span className="font-mono-tabular">{selectedLayer.size}%</span>
              </div>
              <input
                type="range"
                min={6}
                max={48}
                value={selectedLayer.size}
                onChange={(e) =>
                  onUpdateLayer(selectedLayer.id, (l) => ({
                    ...l,
                    size: Number(e.target.value),
                  }))
                }
                className="w-full accent-[#FF5A36]"
              />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}

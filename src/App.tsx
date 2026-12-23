import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Undo2 } from 'lucide-react';
import { ExportModal } from './components/ExportModal';
import { PromptSidebar } from './components/PromptSidebar';
import { StageCanvas } from './components/StageCanvas';
import { StoryboardBar } from './components/StoryboardBar';
import { TemplatesDrawer } from './components/TemplatesDrawer';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { TimelineBar } from './components/TimelineBar';
import { PRESET_SCENES } from './data/presets';
import { buildMasterAudioForScene, type MasterAudioResult } from './engine/audioMaster';
import {
  generateSceneFromPrompt,
  generateStoryFromPrompt,
  type StoryGenerationOptions,
} from './engine/promptParser';
import {
  AiClientError,
  directEditViaAI,
  directStoryViaAI,
} from './engine/aiDirectorClient';
import {
  applyUnlimitedLocalEdit,
  enrichSceneWithTrainedVectors,
  findTrainedSceneForPrompt,
  learnFromAiScene,
} from './engine/trainedBrain';
import {
  editSceneWithBrowserLlm,
  generateSceneWithBrowserLlm,
  type LocalLlmProgress,
} from './engine/localLlmClient';
import {
  matchLearnedConceptsForPrompt,
  researchPromptOnline,
} from './engine/webResearcher';
import {
  getActiveShotIndex,
  getSceneShots,
  getShotStartNormalized,
  getTotalSceneDuration,
  syncActiveShotToScene,
  updateActiveShotOnScene,
} from './engine/storyboard';
import {
  audioBufferToWavBlob,
  speakWithBrowserFallback,
  synthesizeEmotionalVoiceBuffer,
  type SynthesizedVoiceResult,
} from './engine/voiceEngine';
import type {
  AnimationScene,
  AspectRatio,
  SavedProject,
  SceneLayer,
  ShotTransition,
  StoryShot,
  VoiceTrackConfig,
} from './types/animation';

const STORAGE_KEY = 'motionframe_saved_projects_v1';

function loadSavedProjects(): SavedProject[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function buildPresetLayer(presetKey: string, zIndex: number): SceneLayer {
  const id = `layer_${presetKey}_${Date.now()}`;
  switch (presetKey) {
    case 'boy':
      return {
        id,
        name: 'Hero Boy',
        kind: 'character_human',
        visible: true,
        zIndex,
        size: 22,
        flipX: false,
        props: {
          style: 'boy',
          primaryColor: '#3B82F6',
          secondaryColor: '#1E293B',
          skinColor: '#FDBA74',
          hairColor: '#1E1B4B',
          accessory: 'cape',
          accentColor: '#FF5A36',
          expression: 'happy',
        },
        keyframes: [
          { time: 0, x: 20, y: 68, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
          { time: 1, x: 80, y: 68, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
        ],
        motionBehavior: {
          idleAction: 'walk',
          actionSpeed: 1.2,
          actionAmplitude: 1,
          trailEffect: 'none',
          squashStretch: true,
        },
      };
    case 'ninja':
      return {
        id,
        name: 'Ninja',
        kind: 'character_human',
        visible: true,
        zIndex,
        size: 22,
        flipX: false,
        props: {
          style: 'ninja',
          primaryColor: '#0F172A',
          secondaryColor: '#020617',
          skinColor: '#FDBA74',
          hairColor: '#0F172A',
          accentColor: '#F43F5E',
          accessory: 'cape',
          expression: 'focused',
        },
        keyframes: [
          { time: 0, x: 18, y: 68, scale: 1, rotation: 0, opacity: 1, easing: 'easeOut' },
          { time: 0.5, x: 52, y: 36, scale: 1.05, rotation: 180, opacity: 1, easing: 'easeInOut' },
          { time: 1, x: 82, y: 68, scale: 1, rotation: 360, opacity: 1, easing: 'spring' },
        ],
        motionBehavior: {
          idleAction: 'jump',
          actionSpeed: 1.1,
          actionAmplitude: 0.8,
          trailEffect: 'speedlines',
          squashStretch: true,
        },
      };
    case 'cat':
      return {
        id,
        name: 'Cat',
        kind: 'animal',
        visible: true,
        zIndex,
        size: 15,
        flipX: false,
        props: {
          species: 'cat',
          primaryColor: '#FB923C',
          secondaryColor: '#FFEDD5',
          expression: 'happy',
        },
        keyframes: [
          { time: 0, x: 24, y: 74, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
          { time: 1, x: 76, y: 74, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
        ],
        motionBehavior: {
          idleAction: 'jump',
          actionSpeed: 1.4,
          actionAmplitude: 0.9,
          trailEffect: 'sparkles',
          squashStretch: true,
        },
      };
    case 'bird':
      return {
        id,
        name: 'Flying Bird',
        kind: 'animal',
        visible: true,
        zIndex,
        size: 13,
        flipX: false,
        props: {
          species: 'bird',
          primaryColor: '#38BDF8',
          secondaryColor: '#BAE6FD',
          expression: 'happy',
        },
        keyframes: [
          { time: 0, x: 12, y: 28, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
          { time: 0.5, x: 52, y: 20, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
          { time: 1, x: 88, y: 30, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
        ],
        motionBehavior: {
          idleAction: 'fly',
          actionSpeed: 1.3,
          actionAmplitude: 1,
          trailEffect: 'none',
          squashStretch: false,
        },
      };
    case 'rocket':
      return {
        id,
        name: 'Rocket',
        kind: 'rocket',
        visible: true,
        zIndex,
        size: 22,
        flipX: false,
        props: {
          primaryColor: '#F8FAFC',
          accentColor: '#FF5A36',
          hasFlame: true,
        },
        keyframes: [
          { time: 0, x: 25, y: 78, scale: 1, rotation: 36, opacity: 1, easing: 'easeIn' },
          { time: 1, x: 80, y: 18, scale: 0.9, rotation: 40, opacity: 1, easing: 'easeOut' },
        ],
        motionBehavior: {
          idleAction: 'shake',
          actionSpeed: 1.4,
          actionAmplitude: 0.6,
          trailEffect: 'fire',
          squashStretch: false,
        },
      };
    case 'car':
      return {
        id,
        name: 'Sports Car',
        kind: 'car',
        visible: true,
        zIndex,
        size: 22,
        flipX: false,
        props: {
          primaryColor: '#EF4444',
          secondaryColor: '#1E293B',
          style: 'sport',
        },
        keyframes: [
          { time: 0, x: 12, y: 78, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
          { time: 1, x: 88, y: 78, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
        ],
        motionBehavior: {
          idleAction: 'drive',
          actionSpeed: 1.5,
          actionAmplitude: 1,
          trailEffect: 'dust',
          squashStretch: false,
        },
      };
    case 'ufo':
      return {
        id,
        name: 'UFO',
        kind: 'ufo',
        visible: true,
        zIndex,
        size: 16,
        flipX: false,
        props: {
          primaryColor: '#94A3B8',
          accentColor: '#38BDF8',
          hasBeam: true,
        },
        keyframes: [
          { time: 0, x: 18, y: 32, scale: 1, rotation: -5, opacity: 1, easing: 'easeInOut' },
          { time: 0.5, x: 52, y: 24, scale: 1.1, rotation: 5, opacity: 1, easing: 'easeInOut' },
          { time: 1, x: 84, y: 32, scale: 1, rotation: -5, opacity: 1, easing: 'easeInOut' },
        ],
        motionBehavior: {
          idleAction: 'float',
          actionSpeed: 1.1,
          actionAmplitude: 1,
          trailEffect: 'sparkles',
          squashStretch: false,
        },
      };
    default:
      return {
        id,
        name: 'Speech Bubble',
        kind: 'speech_bubble',
        visible: true,
        zIndex,
        size: 18,
        flipX: false,
        props: {
          primaryColor: '#FFFFFF',
          secondaryColor: '#0F172A',
          text: 'Hello!',
        },
        keyframes: [
          { time: 0, x: 50, y: 36, scale: 0.8, rotation: 0, opacity: 1, easing: 'spring' },
          { time: 1, x: 50, y: 34, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
        ],
        motionBehavior: {
          idleAction: 'float',
          actionSpeed: 0.8,
          actionAmplitude: 0.6,
          trailEffect: 'none',
          squashStretch: false,
        },
      };
  }
}

export default function App() {
  const [scene, setScene] = useState<AnimationScene>(() => ({
    ...PRESET_SCENES[0],
    id: `scene_${Date.now()}`,
  }));
  const [history, setHistory] = useState<AnimationScene[]>([]);
  const [savedProjects, setSavedProjects] = useState<SavedProject[]>(loadSavedProjects);

  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [normalizedTime, setNormalizedTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isLooping, setIsLooping] = useState(true);

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [localLlmProgress, setLocalLlmProgress] = useState<LocalLlmProgress | null>(null);
  const lastActionRef = useRef<
    | {
        kind: 'create';
        prompt: string;
        options?: Partial<StoryGenerationOptions>;
        engineMode: 'local' | 'browser' | 'cloud';
      }
    | { kind: 'move'; prompt: string; engineMode: 'local' | 'browser' | 'cloud' }
    | null
  >(null);

  const [isExportOpen, setIsExportOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'templates' | 'saved' | null>(null);

  const [isVoiceSynthesizing, setIsVoiceSynthesizing] = useState(false);
  const [isVoicePlaying, setIsVoicePlaying] = useState(false);

  const lastTickRef = useRef<number | null>(null);
  const normalizedTimeRef = useRef(0);
  normalizedTimeRef.current = normalizedTime;
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeAudioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const voiceCacheRef = useRef<{ key: string; result: SynthesizedVoiceResult } | null>(null);
  const masterCacheRef = useRef<{ key: string; result: MasterAudioResult } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedProjects.slice(0, 20)));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedProjects]);

  const saveProjectSnapshot = useCallback((nextScene: AnimationScene) => {
    setSavedProjects((prev) => {
      const filtered = prev.filter((p) => p.id !== nextScene.id);
      return [{ id: nextScene.id, scene: nextScene, updatedAt: Date.now() }, ...filtered].slice(
        0,
        20
      );
    });
  }, []);

  const commitSceneChange = useCallback(
    (nextScene: AnimationScene, recordHistory = true) => {
      if (recordHistory) {
        setHistory((prev) => [scene, ...prev].slice(0, 15));
      }
      setScene(nextScene);
      saveProjectSnapshot(nextScene);
    },
    [scene, saveProjectSnapshot]
  );

  const stopActiveVoice = useCallback(() => {
    try {
      activeAudioSourceRef.current?.stop();
    } catch {
      // Already stopped
    }
    activeAudioSourceRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsVoicePlaying(false);
  }, []);

  const getVoiceCacheKey = useCallback(
    (cfg: VoiceTrackConfig, targetScene: AnimationScene) =>
      JSON.stringify({
        text: cfg.text.trim(),
        emotion: cfg.emotion,
        character: cfg.character,
        language: cfg.language,
        pitchShift: cfg.pitchShift,
        speed: cfg.speed,
        emotionIntensity: cfg.emotionIntensity,
        volume: cfg.volume,
        prompt: cfg.emotion === 'auto' ? targetScene.prompt : '',
      }),
    []
  );

  const ensureVoiceSynthesized = useCallback(
    async (cfg: VoiceTrackConfig, targetScene: AnimationScene) => {
      const key = getVoiceCacheKey(cfg, targetScene);
      if (voiceCacheRef.current?.key === key) {
        return voiceCacheRef.current.result;
      }
      const result = await synthesizeEmotionalVoiceBuffer(cfg, targetScene);
      if (result) {
        voiceCacheRef.current = { key, result };
      }
      return result;
    },
    [getVoiceCacheKey]
  );

  const playSynthesizedBuffer = useCallback(
    (result: SynthesizedVoiceResult, cfg: VoiceTrackConfig, offsetSec = 0) => {
      stopActiveVoice();
      if (offsetSec >= result.durationSec) return;

      if (result.usedOfflineFallback) {
        setIsVoicePlaying(true);
        speakWithBrowserFallback(
          cfg.text,
          result.resolvedEmotion,
          cfg.character,
          result.resolvedLanguage,
          cfg.speed,
          () => setIsVoicePlaying(false)
        );
        return;
      }

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const src = ctx.createBufferSource();
      src.buffer = result.buffer;
      src.connect(ctx.destination);
      src.onended = () => {
        if (activeAudioSourceRef.current === src) {
          activeAudioSourceRef.current = null;
          setIsVoicePlaying(false);
        }
      };
      activeAudioSourceRef.current = src;
      setIsVoicePlaying(true);
      src.start(0, Math.max(0, offsetSec));
    },
    [stopActiveVoice]
  );

  const getMasterCacheKey = useCallback((targetScene: AnimationScene) => {
    const shots = getSceneShots(targetScene);
    return JSON.stringify({
      bgmMood: targetScene.bgmMood,
      bgmVolume: targetScene.bgmVolume,
      sfxEnabled: targetScene.sfxEnabled,
      shots: shots.map((s) => ({
        duration: s.duration,
        atmo: s.environment.atmosphere,
        layers: s.layers.map((l) => l.kind),
        voice: shots.length === 1 ? targetScene.voiceover ?? s.voiceover : s.voiceover,
      })),
    });
  }, []);

  const playMasterAudioFromNormalized = useCallback(
    async (targetScene: AnimationScene, normalizedStart: number) => {
      try {
        const key = getMasterCacheKey(targetScene);
        let result = masterCacheRef.current?.key === key ? masterCacheRef.current.result : null;
        if (!result) {
          result = await buildMasterAudioForScene(targetScene);
          if (result) {
            masterCacheRef.current = { key, result };
          }
        }
        if (!result) return;

        stopActiveVoice();
        const totalDur = getTotalSceneDuration(targetScene);
        const offsetSec = Math.max(0, normalizedStart * totalDur);
        if (offsetSec >= result.durationSec) return;

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }

        const src = ctx.createBufferSource();
        src.buffer = result.buffer;
        src.connect(ctx.destination);
        src.onended = () => {
          if (activeAudioSourceRef.current === src) {
            activeAudioSourceRef.current = null;
            setIsVoicePlaying(false);
          }
        };
        activeAudioSourceRef.current = src;
        setIsVoicePlaying(true);
        src.start(0, offsetSec);
      } catch {
        // Ignore audio context autoplay restrictions
      }
    },
    [getMasterCacheKey, stopActiveVoice]
  );

  useEffect(() => {
    return () => {
      stopActiveVoice();
      audioCtxRef.current?.close().catch(() => {});
    };
  }, [stopActiveVoice]);

  useEffect(() => {
    if (!isPlaying || isExportOpen) {
      lastTickRef.current = null;
      return;
    }

    const totalDur = Math.max(1, getTotalSceneDuration(scene));
    lastTickRef.current = null;
    let rafId = 0;

    const step = (now: number) => {
      if (lastTickRef.current === null) {
        lastTickRef.current = now;
        rafId = requestAnimationFrame(step);
        return;
      }

      const dtSec = Math.min(0.05, Math.max(0, (now - lastTickRef.current) / 1000));
      lastTickRef.current = now;

      const next = normalizedTimeRef.current + dtSec / totalDur;
      if (next >= 1) {
        if (isLooping) {
          const wrapped = next % 1;
          normalizedTimeRef.current = wrapped;
          setNormalizedTime(wrapped);
        } else {
          normalizedTimeRef.current = 1;
          setNormalizedTime(1);
          setIsPlaying(false);
          return;
        }
      } else {
        normalizedTimeRef.current = next;
        setNormalizedTime(next);
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      lastTickRef.current = null;
    };
  }, [isPlaying, isLooping, scene.id, scene, isExportOpen]);

  const handleGenerateScene = async (
    prompt: string,
    options?: Partial<StoryGenerationOptions>,
    engineMode: 'local' | 'browser' | 'cloud' = 'local'
  ): Promise<boolean> => {
    stopActiveVoice();
    setErrorMessage(null);
    setLocalLlmProgress(null);
    lastActionRef.current = { kind: 'create', prompt, options, engineMode };
    setIsGenerating(true);
    try {
      let nextScene: AnimationScene;

      if (engineMode === 'cloud') {
        nextScene = await directStoryViaAI(prompt, {
          aspectRatio: scene.aspectRatio,
          duration: scene.duration,
          autoVoice: options?.autoVoice,
          sfxEnabled: options?.sfxEnabled,
          showTitleHook: options?.showTitleHook,
        });
        learnFromAiScene(nextScene);
      } else if (engineMode === 'browser') {
        nextScene = await generateSceneWithBrowserLlm(
          prompt,
          {
            aspectRatio: scene.aspectRatio,
            duration: scene.duration,
            autoVoice: options?.autoVoice,
            sfxEnabled: options?.sfxEnabled,
            showTitleHook: options?.showTitleHook,
          },
          (prog) => setLocalLlmProgress(prog)
        );
      } else {
        const recalled = findTrainedSceneForPrompt(prompt, scene.aspectRatio);
        if (recalled) {
          nextScene = {
            ...recalled,
            sfxEnabled: options?.sfxEnabled ?? recalled.sfxEnabled,
            showTitleHook: options?.showTitleHook ?? recalled.showTitleHook,
          };
        } else {
          const brainResult = await researchPromptOnline(prompt).catch(() => ({
            concepts: matchLearnedConceptsForPrompt(prompt),
            scenePlan: undefined,
          }));
          const built = generateStoryFromPrompt(prompt, {
            aspectRatio: scene.aspectRatio,
            duration: scene.duration,
            learnedConcepts: brainResult.concepts,
            scenePlan: brainResult.scenePlan,
            ...options,
          });
          nextScene = enrichSceneWithTrainedVectors(built, prompt);
        }
      }

      commitSceneChange(nextScene);
      setSelectedLayerId(null);
      setNormalizedTime(0);
      setIsPlaying(true);
      playMasterAudioFromNormalized(nextScene, 0).catch(() => {});
      return true;
    } catch (err) {
      if (err instanceof AiClientError) {
        setErrorMessage(err.message);
      } else if (err instanceof Error && engineMode === 'browser') {
        setErrorMessage(`Browser AI error: ${err.message}`);
      } else {
        setErrorMessage('Could not create animation right now. Please try again.');
      }
      return false;
    } finally {
      setIsGenerating(false);
      setLocalLlmProgress(null);
    }
  };

  const handleMovePrompt = async (
    prompt: string,
    engineMode: 'local' | 'browser' | 'cloud' = 'local'
  ) => {
    setErrorMessage(null);
    setLocalLlmProgress(null);
    lastActionRef.current = { kind: 'move', prompt, engineMode };
    setIsGenerating(true);
    try {
      const shots = getSceneShots(scene);
      const activeIdx = getActiveShotIndex(scene);
      const activeShot = shots[activeIdx];
      if (!activeShot) return;

      if (engineMode === 'cloud') {
        const updatedShot = await directEditViaAI(
          activeShot,
          prompt,
          selectedLayerId,
          Boolean(activeShot.voiceover?.enabled ?? scene.voiceover?.enabled)
        );
        const nextScene = updateActiveShotOnScene(scene, () => updatedShot);
        learnFromAiScene(nextScene);
        commitSceneChange(nextScene);
        setNormalizedTime(getShotStartNormalized(nextScene, activeIdx));
        setIsPlaying(true);
      } else if (engineMode === 'browser') {
        const shotProxy: AnimationScene = {
          ...scene,
          prompt: activeShot.prompt,
          duration: activeShot.duration,
          environment: activeShot.environment,
          camera: activeShot.camera,
          layers: activeShot.layers,
        };
        const updated = await editSceneWithBrowserLlm(
          shotProxy,
          prompt,
          selectedLayerId,
          (prog) => setLocalLlmProgress(prog)
        );
        const nextScene = updateActiveShotOnScene(scene, (shot) => ({
          ...shot,
          prompt,
          environment: updated.environment,
          camera: updated.camera,
          layers: updated.layers,
        }));
        commitSceneChange(nextScene);
        setNormalizedTime(getShotStartNormalized(nextScene, activeIdx));
        setIsPlaying(true);
      } else {
        const nextScene = updateActiveShotOnScene(scene, (shot) => {
          const shotProxy: AnimationScene = {
            ...scene,
            prompt: shot.prompt,
            duration: shot.duration,
            environment: shot.environment,
            camera: shot.camera,
            layers: shot.layers,
          };
          const updated = applyUnlimitedLocalEdit(shotProxy, prompt, selectedLayerId);
          return {
            ...shot,
            prompt,
            environment: updated.environment,
            camera: updated.camera,
            layers: updated.layers,
          };
        });
        commitSceneChange(nextScene);
        setNormalizedTime(getShotStartNormalized(nextScene, activeIdx));
        setIsPlaying(true);
      }
    } catch (err) {
      if (err instanceof AiClientError) {
        setErrorMessage(err.message);
      } else if (err instanceof Error && engineMode === 'browser') {
        setErrorMessage(`Browser AI error: ${err.message}`);
      } else {
        setErrorMessage('Could not apply edit. Please try again.');
      }
    } finally {
      setIsGenerating(false);
      setLocalLlmProgress(null);
    }
  };

  const handleUseUnlimitedFallback = () => {
    const last = lastActionRef.current;
    if (!last || isGenerating) return;
    setErrorMessage(null);
    if (last.kind === 'create') {
      handleGenerateScene(last.prompt, last.options, 'local');
    } else {
      handleMovePrompt(last.prompt, 'local');
    }
  };

  const handleRetryLast = () => {
    const last = lastActionRef.current;
    if (!last || isGenerating) return;
    if (last.kind === 'create') {
      handleGenerateScene(last.prompt, last.options, last.engineMode);
    } else {
      handleMovePrompt(last.prompt, last.engineMode);
    }
  };

  const handleUpdateSceneSettings = (
    patch: Partial<Pick<AnimationScene, 'visualStyle' | 'bgmMood' | 'sfxEnabled' | 'showTitleHook'>>
  ) => {
    commitSceneChange({
      ...scene,
      ...patch,
      updatedAt: Date.now(),
    });
  };

  const handleUpdateLayer = (layerId: string, updater: (layer: SceneLayer) => SceneLayer) => {
    setScene((prev) =>
      updateActiveShotOnScene(prev, (shot) => ({
        ...shot,
        layers: shot.layers.map((l) => (l.id === layerId ? updater(l) : l)),
      }))
    );
  };

  const handleDeleteLayer = (layerId: string) => {
    if (selectedLayerId === layerId) setSelectedLayerId(null);
    const nextScene = updateActiveShotOnScene(scene, (shot) => ({
      ...shot,
      layers: shot.layers.filter((l) => l.id !== layerId),
    }));
    commitSceneChange(nextScene);
  };

  const handleAddLayer = (presetKey: string) => {
    const maxZ = scene.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const newLayer = buildPresetLayer(presetKey, maxZ + 1);
    const nextScene = updateActiveShotOnScene(scene, (shot) => ({
      ...shot,
      layers: [...shot.layers, newLayer],
    }));
    commitSceneChange(nextScene);
    setSelectedLayerId(newLayer.id);
    setIsPlaying(true);
  };

  const handleSelectShot = (index: number) => {
    stopActiveVoice();
    const nextScene = syncActiveShotToScene(scene, index);
    setScene(nextScene);
    setSelectedLayerId(null);
    setNormalizedTime(getShotStartNormalized(nextScene, index));
    setIsPlaying(false);
  };

  const handleAddShot = () => {
    stopActiveVoice();
    const shots = getSceneShots(scene);
    const activeShot = shots[getActiveShotIndex(scene)];
    const shotPrompt = activeShot?.prompt || scene.prompt;
    const generated = generateSceneFromPrompt(
      shotPrompt,
      scene.aspectRatio,
      4,
      matchLearnedConceptsForPrompt(shotPrompt)
    );
    const newShot: StoryShot = {
      id: `shot_${Date.now()}_${shots.length}`,
      title: `Shot ${shots.length + 1}`,
      prompt: activeShot?.prompt || scene.prompt,
      duration: 4,
      transition: 'fade',
      environment: generated.environment,
      camera: generated.camera,
      layers: generated.layers,
    };
    const nextShots = [...shots, newShot];
    const nextScene = syncActiveShotToScene(
      { ...scene, shots: nextShots, updatedAt: Date.now() },
      nextShots.length - 1
    );
    commitSceneChange(nextScene);
    setSelectedLayerId(null);
    setNormalizedTime(getShotStartNormalized(nextScene, nextShots.length - 1));
    setIsPlaying(true);
  };

  const handleDeleteShot = (index: number) => {
    const shots = getSceneShots(scene);
    if (shots.length <= 1) return;
    stopActiveVoice();
    const nextShots = shots.filter((_, i) => i !== index);
    const nextIdx = Math.max(0, Math.min(nextShots.length - 1, index === 0 ? 0 : index - 1));
    const nextScene = syncActiveShotToScene(
      { ...scene, shots: nextShots, updatedAt: Date.now() },
      nextIdx
    );
    commitSceneChange(nextScene);
    setSelectedLayerId(null);
    setNormalizedTime(getShotStartNormalized(nextScene, nextIdx));
  };

  const handleChangeTransition = (index: number, transition: ShotTransition) => {
    const shots = getSceneShots(scene);
    const nextShots = shots.map((s, i) => (i === index ? { ...s, transition } : s));
    commitSceneChange({ ...scene, shots: nextShots, updatedAt: Date.now() });
  };

  const handleChangeShotDuration = (index: number, duration: number) => {
    const shots = getSceneShots(scene);
    const nextShots = shots.map((s, i) => (i === index ? { ...s, duration } : s));
    const synced = syncActiveShotToScene(
      { ...scene, shots: nextShots, updatedAt: Date.now() },
      getActiveShotIndex(scene)
    );
    commitSceneChange(synced);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    stopActiveVoice();
    const [previous, ...rest] = history;
    setHistory(rest);
    setScene(previous);
    setSelectedLayerId(null);
  };

  const handleRestart = () => {
    setNormalizedTime(0);
    setIsPlaying(true);
    playMasterAudioFromNormalized(scene, 0).catch(() => {});
  };

  const handleSeek = (t: number) => {
    setIsPlaying(false);
    stopActiveVoice();
    setNormalizedTime(t);
  };

  const handleApplyClonedVoice = (durationSec: number, text: string) => {
    const current = scene.voiceover ?? {
      enabled: true, text: '', emotion: 'auto' as const, character: 'male' as const,
      language: 'hi' as const, pitchShift: 0, speed: 1, emotionIntensity: 0.85,
      volume: 1, showSubtitles: true,
    };
    const next = updateActiveShotOnScene(scene, (shot) => ({
      ...shot,
      duration: Math.min(15, Math.max(shot.duration, Math.ceil(durationSec + 0.3))),
      voiceover: { ...current, text, language: 'hi', enabled: true },
    }));
    commitSceneChange(next);
    setNormalizedTime(getShotStartNormalized(next, getActiveShotIndex(next)));
    setIsPlaying(true);
  };

  const handleUpdateVoiceConfig = (voiceover: VoiceTrackConfig) => {
    setScene((prev) =>
      updateActiveShotOnScene(prev, (shot) => ({
        ...shot,
        voiceover,
      }))
    );
  };

  const handlePreviewVoice = async (voiceover: VoiceTrackConfig) => {
    if (!voiceover.text.trim()) return;
    setIsVoiceSynthesizing(true);
    try {
      const res = await ensureVoiceSynthesized(voiceover, scene);
      if (res) {
        playSynthesizedBuffer(res, voiceover, 0);
      }
    } finally {
      setIsVoiceSynthesizing(false);
    }
  };

  const handleApplyVoiceToVideo = async (voiceover: VoiceTrackConfig) => {
    if (!voiceover.text.trim()) return;
    setIsVoiceSynthesizing(true);
    try {
      const res = await ensureVoiceSynthesized(voiceover, scene);
      const neededDuration = res
        ? Math.min(15, Math.max(scene.duration, Math.ceil(res.durationSec + 0.4)))
        : scene.duration;
      const nextScene = updateActiveShotOnScene(scene, (shot) => ({
        ...shot,
        duration: neededDuration,
        voiceover: { ...voiceover, enabled: true },
      }));
      commitSceneChange(nextScene);
      const startNorm = getShotStartNormalized(nextScene, getActiveShotIndex(nextScene));
      setNormalizedTime(startNorm);
      setIsPlaying(true);
      if (res) {
        playSynthesizedBuffer(res, voiceover, 0);
      }
    } finally {
      setIsVoiceSynthesizing(false);
    }
  };

  const handleDownloadVoiceAudio = async (voiceover: VoiceTrackConfig) => {
    if (!voiceover.text.trim()) return;
    setIsVoiceSynthesizing(true);
    try {
      const res = await ensureVoiceSynthesized(voiceover, scene);
      if (!res || res.usedOfflineFallback) return;
      const wavBlob = audioBufferToWavBlob(res.buffer);
      const url = URL.createObjectURL(wavBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `motionframe-voice-${res.resolvedEmotion}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setIsVoiceSynthesizing(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0D12] text-slate-100 lg:h-screen lg:overflow-hidden">
      {/* Top Bar (Strict 3-Zone Contract) */}
      <header className="flex shrink-0 items-center justify-between gap-8 border-b border-white/10 bg-[#13161F] px-6 py-3.5">
        <a
          href="#studio"
          onClick={(e) => {
            e.preventDefault();
            setDrawerTab(null);
          }}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          MotionFrame
        </a>

        <nav className="hidden items-center gap-6 text-sm font-medium text-slate-400 md:flex">
          <button
            type="button"
            onClick={() => setDrawerTab(null)}
            className="text-white transition-colors hover:text-white whitespace-nowrap shrink-0"
          >
            Studio
          </button>
          <button
            type="button"
            onClick={() => setDrawerTab('templates')}
            className="transition-colors hover:text-white whitespace-nowrap shrink-0"
          >
            Templates
          </button>
          <button
            type="button"
            onClick={() => setDrawerTab('saved')}
            className="transition-colors hover:text-white whitespace-nowrap shrink-0"
          >
            My Videos
          </button>
          <button
            type="button"
            onClick={() => {
              stopActiveVoice();
              commitSceneChange({
                ...PRESET_SCENES[0],
                id: `scene_${Date.now()}`,
                updatedAt: Date.now(),
              });
              setSelectedLayerId(null);
              setNormalizedTime(0);
              setIsPlaying(true);
            }}
            className="transition-colors hover:text-white whitespace-nowrap shrink-0"
          >
            Reset Scene
          </button>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => {
              stopActiveVoice();
              setIsExportOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-[#FF5A36] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#e84b28] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Download Video
          </button>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        <PromptSidebar
          scene={scene}
          onApplyClonedVoice={handleApplyClonedVoice}
          selectedLayerId={selectedLayerId}
          isGenerating={isGenerating}
          errorMessage={errorMessage}
          localLlmProgress={localLlmProgress}
          isVoiceSynthesizing={isVoiceSynthesizing}
          isVoicePlaying={isVoicePlaying}
          onSelectLayer={setSelectedLayerId}
          onGenerateScene={handleGenerateScene}
          onMovePrompt={handleMovePrompt}
          onRetryLast={handleRetryLast}
          onUseUnlimited={handleUseUnlimitedFallback}
          onUpdateLayer={handleUpdateLayer}
          onDeleteLayer={handleDeleteLayer}
          onAddLayer={handleAddLayer}
          onUpdateSceneSettings={handleUpdateSceneSettings}
          onUpdateVoiceConfig={handleUpdateVoiceConfig}
          onPreviewVoice={handlePreviewVoice}
          onStopVoice={stopActiveVoice}
          onApplyVoiceToVideo={handleApplyVoiceToVideo}
          onDownloadVoiceAudio={handleDownloadVoiceAudio}
        />

        {/* Center Viewport & Timeline */}
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* Stage Controls Toolbar */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/8 bg-[#10131B] px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-3">
              <input
                type="text"
                value={scene.title}
                onChange={(e) => setScene({ ...scene, title: e.target.value })}
                aria-label="Animation title"
                className="w-44 truncate rounded-md border border-transparent bg-transparent px-2 py-1 font-display text-sm font-semibold text-white hover:border-white/10 focus:border-[#FF5A36] focus:bg-[#0B0D12] focus:outline-none sm:w-56"
              />
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={handleUndo}
                  title="Undo last change"
                  className="inline-flex items-center gap-1 rounded-md border border-white/10 px-2.5 py-1 text-xs text-slate-300 transition-colors hover:bg-white/5 hover:text-white whitespace-nowrap shrink-0"
                >
                  <Undo2 className="h-3 w-3" />
                  Undo
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setDrawerTab('templates')}
                className="rounded-md border border-white/10 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/5 md:hidden whitespace-nowrap shrink-0"
              >
                Templates
              </button>

              <div className="flex items-center gap-1 rounded-md bg-[#0B0D12] p-0.5">
                {(['16:9', '9:16', '1:1'] as AspectRatio[]).map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setScene({ ...scene, aspectRatio: ratio })}
                    className={`rounded px-2.5 py-1 text-xs font-medium transition-colors font-mono-tabular whitespace-nowrap shrink-0 ${
                      scene.aspectRatio === ratio
                        ? 'bg-[#1D2230] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>

              <select
                value={scene.duration}
                aria-label="Active shot duration"
                onChange={(e) =>
                  handleChangeShotDuration(getActiveShotIndex(scene), Number(e.target.value))
                }
                className="rounded-md border border-white/10 bg-[#0B0D12] px-2.5 py-1 text-xs text-slate-200 focus:border-[#FF5A36] focus:outline-none font-mono-tabular"
              >
                {[3, 4, 6, 8, 10, 12, 15].map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}s
                  </option>
                ))}
              </select>

              <select
                value={scene.fps}
                aria-label="Frame rate"
                onChange={(e) =>
                  setScene({ ...scene, fps: Number(e.target.value) as 30 | 60 })
                }
                className="rounded-md border border-white/10 bg-[#0B0D12] px-2.5 py-1 text-xs text-slate-200 focus:border-[#FF5A36] focus:outline-none font-mono-tabular"
              >
                <option value={30}>30 fps</option>
                <option value={60}>60 fps</option>
              </select>
            </div>
          </div>

          <StageCanvas
            scene={scene}
            normalizedTime={normalizedTime}
            selectedLayerId={selectedLayerId}
            onSelectLayer={setSelectedLayerId}
          />

          <StoryboardBar
            scene={scene}
            onSelectShot={handleSelectShot}
            onAddShot={handleAddShot}
            onDeleteShot={handleDeleteShot}
            onChangeTransition={handleChangeTransition}
            onChangeShotDuration={handleChangeShotDuration}
          />

          <TimelineBar
            scene={scene}
            normalizedTime={normalizedTime}
            isPlaying={isPlaying}
            isLooping={isLooping}
            selectedLayerId={selectedLayerId}
            onTogglePlay={() => {
              const nextPlaying = !isPlaying;
              const startT = normalizedTime >= 1 ? 0 : normalizedTime;
              if (normalizedTime >= 1) setNormalizedTime(0);
              setIsPlaying(nextPlaying);
              if (!nextPlaying) {
                stopActiveVoice();
              } else {
                playMasterAudioFromNormalized(scene, startT).catch(() => {});
              }
            }}
            onRestart={handleRestart}
            onToggleLoop={() => setIsLooping((l) => !l)}
            onSeek={handleSeek}
            onSelectLayer={setSelectedLayerId}
          />
        </main>
      </div>

      <ExportModal
        scene={scene}
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
      />

      <TemplatesDrawer
        isOpen={drawerTab !== null}
        activeTab={drawerTab || 'templates'}
        presets={PRESET_SCENES}
        savedProjects={savedProjects}
        onClose={() => setDrawerTab(null)}
        onSelectScene={(next) => {
          stopActiveVoice();
          commitSceneChange(next);
          setSelectedLayerId(null);
          setNormalizedTime(0);
          setIsPlaying(true);
        }}
        onDeleteSaved={(id) =>
          setSavedProjects((prev) => prev.filter((p) => p.id !== id))
        }
      />

      <OfflineIndicator />
    </div>
  );
}

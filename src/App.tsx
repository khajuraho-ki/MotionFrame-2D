import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Download, Undo2 } from 'lucide-react';
import { ExportModal } from './components/ExportModal';
import { PromptSidebar } from './components/PromptSidebar';
import { StageCanvas } from './components/StageCanvas';
import { TemplatesDrawer } from './components/TemplatesDrawer';
import { TimelineBar } from './components/TimelineBar';
import { LearningPanel } from './components/LearningPanel';
import { PRESET_SCENES } from './data/presets';
import { applyMotionPromptToScene, generateSceneFromPrompt } from './engine/sceneGenerator';
import { buildLearningGuidance, clearLearningExamples, loadLearningExamples, saveLearningExample, type LearningExample } from './engine/learningEngine';
import { applyAnimationKnowledge, loadAnimationKnowledge, type KnowledgePack } from './engine/animationKnowledge';
import { researchPromptOnInternet } from './engine/internetResearch';
import { understandPrompt } from './engine/aiUnderstanding';
import { understandSceneWithLocalAI } from './engine/localSceneAI';
import {
  audioBufferToWavBlob,
  synthesizeEmotionalVoiceBuffer,
  type SynthesizedVoiceResult,
} from './engine/voiceEngine';
import type {
  AnimationScene,
  AspectRatio,
  SavedProject,
  SceneLayer,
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

  const [isExportOpen, setIsExportOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'templates' | 'saved' | null>(null);
  const [isLearningOpen, setIsLearningOpen] = useState(false);
  const [internetResearchStatus, setInternetResearchStatus] = useState('');
  const [knowledgePack, setKnowledgePack] = useState<KnowledgePack | null>(null);
  const [learningExamples, setLearningExamples] = useState<LearningExample[]>(loadLearningExamples);

  const [isVoiceSynthesizing, setIsVoiceSynthesizing] = useState(false);
  const [isVoicePlaying, setIsVoicePlaying] = useState(false);

  const lastTickRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeAudioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const voiceCacheRef = useRef<{ key: string; result: SynthesizedVoiceResult } | null>(null);
  const sceneRef = useRef(scene);

  useEffect(() => {
    sceneRef.current = scene;
  }, [scene]);

  useEffect(() => {
    let active = true;
    void loadAnimationKnowledge().then((pack) => {
      if (active && pack) setKnowledgePack(pack);
    });
    return () => { active = false; };
  }, []);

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
      sceneRef.current = nextScene;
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

    let rafId = 0;
    const step = (now: number) => {
      if (lastTickRef.current === null) {
        lastTickRef.current = now;
      }
      const dtSec = (now - lastTickRef.current) / 1000;
      lastTickRef.current = now;

      setNormalizedTime((prev) => {
        const next = prev + dtSec / Math.max(1, scene.duration);
        if (next >= 1) {
          if (isLooping) {
            return next % 1;
          }
          setIsPlaying(false);
          return 1;
        }
        return next;
      });

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      lastTickRef.current = null;
    };
  }, [isPlaying, isLooping, scene.duration, isExportOpen]);

  const handleSaveLearningExample = (entry: Omit<LearningExample, 'id' | 'createdAt'>) => {
    setLearningExamples(saveLearningExample(entry));
  };

  const handleClearLearningExamples = () => {
    clearLearningExamples();
    setLearningExamples([]);
  };

  const handleGenerateScene = async (prompt: string): Promise<boolean> => {
    if (isGenerating) return false;
    setIsGenerating(true);
    setErrorMessage(null);
    stopActiveVoice();

    try {
      // Render immediately with the reliable local parser. Optional AI/model downloads
      // and internet research must never hold the Generate button hostage.
      const understanding = understandPrompt(prompt);
      const learningGuidance = buildLearningGuidance(prompt);
      const parsedScene = applyAnimationKnowledge(
        generateSceneFromPrompt(prompt, scene.aspectRatio, scene.duration, learningGuidance),
        prompt,
        knowledgePack,
      );
      const requestedAspectRatio = scene.aspectRatio;
      const requestedDuration = scene.duration;
      commitSceneChange(parsedScene);
      const generatedSceneVersion = parsedScene.updatedAt;
      setSelectedLayerId(null);
      setNormalizedTime(0);
      setIsPlaying(true);
      setInternetResearchStatus('Scene ready • Free AI and internet research running in background…');
      setIsGenerating(false);

      // Warm up optional free local AI and fetch public references in the background.
      // A slow model download or unavailable website cannot block scene creation or other controls.
      void Promise.allSettled([
        understandSceneWithLocalAI(prompt, (message) => setInternetResearchStatus(message)),
        researchPromptOnInternet(prompt),
      ]).then(([localAIResult, researchResult]) => {
        const ai = localAIResult.status === 'fulfilled' ? localAIResult.value : null;
        const research = researchResult.status === 'fulfilled' ? researchResult.value : null;
        let aiLabel = ai?.status === 'ready'
          ? 'Free local AI ready'
          : ai?.status === 'unsupported'
            ? 'WebGPU unavailable; safe fallback active'
            : 'Safe local fallback active';

        // Use the local model's scene plan in the actual renderer, but never replace
        // a scene the user has edited or a newer prompt generated in the meantime.
        if (ai?.status === 'ready' && ai.plan && ai.enhancedPrompt !== prompt) {
          const current = sceneRef.current;
          if (current.id === parsedScene.id && current.updatedAt === generatedSceneVersion) {
            try {
              const aiScene = applyAnimationKnowledge(
                generateSceneFromPrompt(ai.enhancedPrompt, requestedAspectRatio, requestedDuration, learningGuidance),
                prompt,
                knowledgePack,
              );
              const nextAiScene = {
                ...aiScene,
                id: parsedScene.id,
                prompt,
                updatedAt: Date.now(),
              };
              if (sceneRef.current.id === parsedScene.id &&
                  sceneRef.current.updatedAt === generatedSceneVersion) {
                commitSceneChange(nextAiScene, false);
                aiLabel = 'Free local AI plan applied to scene';
              }
            } catch {
              aiLabel = 'Free local AI ready • safe scene fallback kept';
            }
          } else {
            aiLabel = 'Free local AI ready • user edits preserved';
          }
        }

        const researchLabel = research?.status === 'online'
          ? `${research.sources.length} Wikimedia references`
          : research?.status === 'offline' ? 'internet lookup unavailable' : 'local knowledge';
        setInternetResearchStatus(`${aiLabel} • ${researchLabel} • ${understanding.memoryMatches} local memories`);
      });

      return true;
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Scene generate nahi ho paya. Dobara try karein.');
      setIsGenerating(false);
      return false;
    }
  };

  const handleMovePrompt = async (prompt: string) => {
    const nextScene = applyMotionPromptToScene(scene, prompt, selectedLayerId);
    commitSceneChange(nextScene);
    setNormalizedTime(0);
    setIsPlaying(true);
  };

  const handleRetryLast = () => {};

  const handleUpdateLayer = (layerId: string, updater: (layer: SceneLayer) => SceneLayer) => {
    const nextScene: AnimationScene = {
      ...scene,
      updatedAt: Date.now(),
      layers: scene.layers.map((l) => (l.id === layerId ? updater(l) : l)),
    };
    setScene(nextScene);
  };

  const handleDeleteLayer = (layerId: string) => {
    if (selectedLayerId === layerId) setSelectedLayerId(null);
    commitSceneChange({
      ...scene,
      updatedAt: Date.now(),
      layers: scene.layers.filter((l) => l.id !== layerId),
    });
  };

  const handleAddLayer = (presetKey: string) => {
    const maxZ = scene.layers.reduce((m, l) => Math.max(m, l.zIndex), 0);
    const newLayer = buildPresetLayer(presetKey, maxZ + 1);
    commitSceneChange({
      ...scene,
      updatedAt: Date.now(),
      layers: [...scene.layers, newLayer],
    });
    setSelectedLayerId(newLayer.id);
    setIsPlaying(true);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const [previous, ...rest] = history;
    setHistory(rest);
    setScene(previous);
    setSelectedLayerId(null);
  };

  const handleRestart = () => {
    setNormalizedTime(0);
    setIsPlaying(true);
    if (scene.voiceover?.enabled && scene.voiceover.text.trim()) {
      const cfg = scene.voiceover;
      ensureVoiceSynthesized(cfg, scene)
        .then((res) => {
          if (res) playSynthesizedBuffer(res, cfg, 0);
        })
        .catch(() => {});
    }
  };

  const handleSeek = (t: number) => {
    setIsPlaying(false);
    stopActiveVoice();
    setNormalizedTime(t);
  };

  const handleUpdateVoiceConfig = (voiceover: VoiceTrackConfig) => {
    setScene((prev) => ({
      ...prev,
      voiceover,
      updatedAt: Date.now(),
    }));
  };

  const handlePreviewVoice = async (voiceover: VoiceTrackConfig) => {
    if (!voiceover.text.trim()) return;
    setIsVoiceSynthesizing(true);
    try {
      const res = await ensureVoiceSynthesized(voiceover, scene);
      if (res) {
        playSynthesizedBuffer(res, voiceover, 0);
      }
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Local voice generation failed. Please try again.');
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
      const nextScene: AnimationScene = {
        ...scene,
        duration: neededDuration,
        voiceover: { ...voiceover, enabled: true },
        updatedAt: Date.now(),
      };
      commitSceneChange(nextScene);
      setNormalizedTime(0);
      setIsPlaying(true);
      if (res) {
        playSynthesizedBuffer(res, voiceover, 0);
      }
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not create the voice audio. Please try again.');
    } finally {
      setIsVoiceSynthesizing(false);
    }
  };

  const handleDownloadVoiceAudio = async (voiceover: VoiceTrackConfig) => {
    if (!voiceover.text.trim()) return;
    setIsVoiceSynthesizing(true);
    try {
      const res = await ensureVoiceSynthesized(voiceover, scene);
      if (!res) return;
      const wavBlob = audioBufferToWavBlob(res.buffer);
      const url = URL.createObjectURL(wavBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `motionframe-voice-${res.resolvedEmotion}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not download the voice audio. Please try again.');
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

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setIsLearningOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 transition-colors hover:bg-white/5 hover:text-white whitespace-nowrap shrink-0"
            title="Teach MotionFrame from corrections"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Learning
          </button>
          {internetResearchStatus && (
            <span className="max-w-48 truncate text-[10px] text-slate-400" title={internetResearchStatus}>
              {internetResearchStatus}
            </span>
          )}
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
          selectedLayerId={selectedLayerId}
          isGenerating={isGenerating}
          errorMessage={errorMessage}
          isVoiceSynthesizing={isVoiceSynthesizing}
          isVoicePlaying={isVoicePlaying}
          onSelectLayer={setSelectedLayerId}
          onGenerateScene={handleGenerateScene}
          onMovePrompt={handleMovePrompt}
          onRetryLast={handleRetryLast}
          onUpdateLayer={handleUpdateLayer}
          onDeleteLayer={handleDeleteLayer}
          onAddLayer={handleAddLayer}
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
                aria-label="Animation duration"
                onChange={(e) => setScene({ ...scene, duration: Number(e.target.value) })}
                className="rounded-md border border-white/10 bg-[#0B0D12] px-2.5 py-1 text-xs text-slate-200 focus:border-[#FF5A36] focus:outline-none font-mono-tabular"
              >
                {[4, 6, 8, 10, 12, 15].map((sec) => (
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
              } else if (scene.voiceover?.enabled && scene.voiceover.text.trim()) {
                const cfg = scene.voiceover;
                ensureVoiceSynthesized(cfg, scene)
                  .then((res) => {
                    if (res) playSynthesizedBuffer(res, cfg, startT * scene.duration);
                  })
                  .catch(() => {});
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

      <LearningPanel
        isOpen={isLearningOpen}
        examples={learningExamples}
        currentPrompt={scene.prompt}
        onClose={() => setIsLearningOpen(false)}
        onSave={handleSaveLearningExample}
        onClear={handleClearLearningExamples}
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
    </div>
  );
}

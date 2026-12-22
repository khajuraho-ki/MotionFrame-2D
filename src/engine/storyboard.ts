import type { AnimationScene, ShotTransition, StoryShot } from '../types/animation';

export const TRANSITION_DURATION_SEC = 0.55;

export function sceneToSingleShot(scene: AnimationScene): StoryShot {
  return {
    id: `shot_${scene.id}_0`,
    title: scene.title || 'Shot 1',
    prompt: scene.prompt,
    duration: Math.max(2, scene.duration || 6),
    transition: 'cut',
    environment: scene.environment,
    camera: scene.camera,
    layers: scene.layers,
    voiceover: scene.voiceover,
  };
}

export function getSceneShots(scene: AnimationScene): StoryShot[] {
  if (scene.shots && scene.shots.length > 0) {
    return scene.shots;
  }
  return [sceneToSingleShot(scene)];
}

export function getActiveShotIndex(scene: AnimationScene): number {
  const shots = getSceneShots(scene);
  const idx = scene.activeShotIndex ?? 0;
  return Math.max(0, Math.min(shots.length - 1, idx));
}

export function getTotalSceneDuration(scene: AnimationScene): number {
  const shots = getSceneShots(scene);
  if (shots.length === 1) return Math.max(1, scene.duration || shots[0].duration);
  return Math.max(
    1,
    shots.reduce((sum, s) => sum + Math.max(2, s.duration || 4), 0)
  );
}

export function getShotStartSeconds(scene: AnimationScene, shotIndex: number): number {
  const shots = getSceneShots(scene);
  let acc = 0;
  for (let i = 0; i < Math.min(shotIndex, shots.length); i++) {
    acc += Math.max(2, shots[i].duration || 4);
  }
  return acc;
}

export function getShotStartNormalized(scene: AnimationScene, shotIndex: number): number {
  const total = getTotalSceneDuration(scene);
  return Math.min(1, Math.max(0, getShotStartSeconds(scene, shotIndex) / total));
}

export function syncActiveShotToScene(
  scene: AnimationScene,
  nextIndex?: number
): AnimationScene {
  const shots = getSceneShots(scene);
  const idx = Math.max(0, Math.min(shots.length - 1, nextIndex ?? scene.activeShotIndex ?? 0));
  const active = shots[idx];
  return {
    ...scene,
    activeShotIndex: idx,
    shots,
    duration: active.duration,
    environment: active.environment,
    camera: active.camera,
    layers: active.layers,
    voiceover: active.voiceover,
  };
}

export function updateActiveShotOnScene(
  scene: AnimationScene,
  shotUpdater: (shot: StoryShot) => StoryShot
): AnimationScene {
  const shots = getSceneShots(scene);
  const idx = getActiveShotIndex(scene);
  const updatedShot = shotUpdater(shots[idx]);
  const nextShots = shots.map((s, i) => (i === idx ? updatedShot : s));

  return {
    ...scene,
    shots: nextShots,
    activeShotIndex: idx,
    duration: updatedShot.duration,
    environment: updatedShot.environment,
    camera: updatedShot.camera,
    layers: updatedShot.layers,
    voiceover: updatedShot.voiceover,
    updatedAt: Date.now(),
  };
}

export interface ResolvedStoryboardFrame {
  currShot: StoryShot;
  currShotIndex: number;
  currLocalT: number; // 0..1
  currElapsedSec: number;
  totalElapsedSec: number;
  totalDurationSec: number;
  prevShot: StoryShot | null;
  prevLocalT: number;
  prevElapsedSec: number;
  transitionProgress: number; // 0..1
  transitionType: ShotTransition;
}

export function resolveStoryboardFrame(
  scene: AnimationScene,
  normalizedTotalTime: number
): ResolvedStoryboardFrame {
  const shots = getSceneShots(scene);
  const clampedTotalT = Math.min(1, Math.max(0, normalizedTotalTime));

  if (shots.length === 1) {
    const dur = Math.max(1, scene.duration || shots[0].duration);
    const shot: StoryShot = {
      ...shots[0],
      duration: dur,
      environment: scene.environment,
      camera: scene.camera,
      layers: scene.layers,
      voiceover: scene.voiceover,
    };
    return {
      currShot: shot,
      currShotIndex: 0,
      currLocalT: clampedTotalT,
      currElapsedSec: clampedTotalT * dur,
      totalElapsedSec: clampedTotalT * dur,
      totalDurationSec: dur,
      prevShot: null,
      prevLocalT: 1,
      prevElapsedSec: dur,
      transitionProgress: 1,
      transitionType: 'cut',
    };
  }

  const totalDurationSec = getTotalSceneDuration(scene);
  const totalElapsedSec = clampedTotalT * totalDurationSec;

  let acc = 0;
  let currIdx = shots.length - 1;
  let currElapsedSec = 0;

  for (let i = 0; i < shots.length; i++) {
    const dur = Math.max(2, shots[i].duration || 4);
    if (totalElapsedSec <= acc + dur || i === shots.length - 1) {
      currIdx = i;
      currElapsedSec = Math.max(0, Math.min(dur, totalElapsedSec - acc));
      break;
    }
    acc += dur;
  }

  const currShot = shots[currIdx];
  const currDur = Math.max(2, currShot.duration || 4);
  const currLocalT = Math.min(1, Math.max(0, currElapsedSec / currDur));

  const transType = currShot.transition || 'fade';
  const transWindow = Math.min(TRANSITION_DURATION_SEC, currDur * 0.35);

  if (currIdx > 0 && transType !== 'cut' && currElapsedSec < transWindow) {
    const prevShot = shots[currIdx - 1];
    const prevDur = Math.max(2, prevShot.duration || 4);
    return {
      currShot,
      currShotIndex: currIdx,
      currLocalT,
      currElapsedSec,
      totalElapsedSec,
      totalDurationSec,
      prevShot,
      prevLocalT: 1,
      prevElapsedSec: prevDur,
      transitionProgress: Math.min(1, Math.max(0, currElapsedSec / transWindow)),
      transitionType: transType,
    };
  }

  return {
    currShot,
    currShotIndex: currIdx,
    currLocalT,
    currElapsedSec,
    totalElapsedSec,
    totalDurationSec,
    prevShot: null,
    prevLocalT: 1,
    prevElapsedSec: 0,
    transitionProgress: 1,
    transitionType: 'cut',
  };
}

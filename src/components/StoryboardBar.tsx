import { Film, Plus, Trash2 } from 'lucide-react';
import {
  getActiveShotIndex,
  getSceneShots,
  getTotalSceneDuration,
} from '../engine/storyboard';
import type { AnimationScene, ShotTransition } from '../types/animation';

interface StoryboardBarProps {
  scene: AnimationScene;
  onSelectShot: (index: number) => void;
  onAddShot: () => void;
  onDeleteShot: (index: number) => void;
  onChangeTransition: (index: number, transition: ShotTransition) => void;
  onChangeShotDuration: (index: number, duration: number) => void;
}

const TRANSITION_ORDER: ShotTransition[] = ['fade', 'slide', 'zoom', 'wipe', 'cut'];
const SHOT_DURATIONS = [3, 4, 6, 8, 10];

export function StoryboardBar({
  scene,
  onSelectShot,
  onAddShot,
  onDeleteShot,
  onChangeTransition,
  onChangeShotDuration,
}: StoryboardBarProps) {
  const shots = getSceneShots(scene);
  const activeIdx = getActiveShotIndex(scene);
  const totalSec = getTotalSceneDuration(scene);

  const cycleTransition = (idx: number, current: ShotTransition) => {
    const pos = TRANSITION_ORDER.indexOf(current);
    const next = TRANSITION_ORDER[(pos + 1) % TRANSITION_ORDER.length];
    onChangeTransition(idx, next);
  };

  const cycleDuration = (idx: number, current: number) => {
    const pos = SHOT_DURATIONS.indexOf(current);
    const next = pos >= 0 ? SHOT_DURATIONS[(pos + 1) % SHOT_DURATIONS.length] : 4;
    onChangeShotDuration(idx, next);
  };

  return (
    <div className="flex shrink-0 items-center justify-between gap-3 border-t border-white/10 bg-[#10131B] px-4 py-1.5">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
        <div className="mr-1 flex shrink-0 items-center gap-1.5 text-[11px] font-medium text-slate-400">
          <Film className="h-3.5 w-3.5 text-[#FF856B]" />
          <span className="hidden sm:inline">Storyboard</span>
        </div>

        {shots.map((shot, idx) => {
          const isActive = idx === activeIdx;
          return (
            <div key={shot.id} className="flex shrink-0 items-center gap-1.5">
              {idx > 0 && (
                <button
                  type="button"
                  onClick={() => cycleTransition(idx, shot.transition || 'fade')}
                  title={`Transition before Shot ${idx + 1} (click to switch)`}
                  className="rounded border border-white/10 bg-[#0B0D12] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-400 transition-colors hover:border-[#FF5A36]/50 hover:text-white"
                >
                  {shot.transition || 'fade'}
                </button>
              )}

              <div
                className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs transition-colors ${
                  isActive
                    ? 'border-[#FF5A36] bg-[#FF5A36]/15 text-white'
                    : 'border-white/10 bg-[#0B0D12] text-slate-300 hover:border-white/25'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectShot(idx)}
                  className="font-medium whitespace-nowrap"
                >
                  Shot {idx + 1}
                </button>
                <button
                  type="button"
                  onClick={() => cycleDuration(idx, shot.duration)}
                  title="Click to cycle shot duration"
                  className="rounded bg-white/8 px-1 py-0.5 text-[10px] font-mono-tabular text-slate-300 hover:bg-white/15"
                >
                  {shot.duration}s
                </button>
                {shots.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteShot(idx)}
                    title={`Delete Shot ${idx + 1}`}
                    aria-label={`Delete Shot ${idx + 1}`}
                    className="rounded p-0.5 text-slate-500 transition-colors hover:text-rose-400"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={onAddShot}
          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-dashed border-white/20 px-2 py-1 text-xs font-medium text-slate-300 transition-colors hover:border-[#FF5A36] hover:text-white whitespace-nowrap"
        >
          <Plus className="h-3 w-3" />
          Add Shot
        </button>
      </div>

      <div className="hidden shrink-0 items-center gap-2 text-[11px] text-slate-400 sm:flex font-mono-tabular">
        <span>{shots.length} {shots.length === 1 ? 'shot' : 'shots'}</span>
        <span aria-hidden="true">·</span>
        <span className="text-slate-200">{totalSec}s movie</span>
      </div>
    </div>
  );
}

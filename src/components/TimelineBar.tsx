import { useRef } from 'react';
import { Pause, Play, Repeat, RotateCcw } from 'lucide-react';
import {
  getSceneShots,
  getShotStartNormalized,
  getTotalSceneDuration,
} from '../engine/storyboard';
import type { AnimationScene } from '../types/animation';

interface TimelineBarProps {
  scene: AnimationScene;
  normalizedTime: number;
  isPlaying: boolean;
  isLooping: boolean;
  selectedLayerId: string | null;
  onTogglePlay: () => void;
  onRestart: () => void;
  onToggleLoop: () => void;
  onSeek: (t: number) => void;
  onSelectLayer: (layerId: string | null) => void;
}

export function TimelineBar({
  scene,
  normalizedTime,
  isPlaying,
  isLooping,
  selectedLayerId,
  onTogglePlay,
  onRestart,
  onToggleLoop,
  onSeek,
  onSelectLayer,
}: TimelineBarProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);

  const scrubFromPointer = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    onSeek(t);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    scrubFromPointer(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1) return;
    scrubFromPointer(e.clientX);
  };

  const totalDuration = getTotalSceneDuration(scene);
  const shots = getSceneShots(scene);
  const currentSec = (normalizedTime * totalDuration).toFixed(1);
  const totalSec = totalDuration.toFixed(1);

  return (
    <div className="border-t border-white/10 bg-[#13161F]">
      {/* Transport controls */}
      <div className="flex items-center justify-between border-b border-white/8 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#FF5A36] text-white transition-colors hover:bg-[#e84b28]"
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-0.5" />}
          </button>

          <button
            type="button"
            onClick={onRestart}
            aria-label="Restart animation"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/10 text-slate-300 transition-colors hover:bg-white/5 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleLoop}
            aria-label="Toggle loop playback"
            className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              isLooping
                ? 'border-[#FF5A36]/50 bg-[#FF5A36]/15 text-[#FF856B]'
                : 'border-white/10 text-slate-400 hover:bg-white/5 hover:text-slate-200'
            }`}
          >
            <Repeat className="h-3.5 w-3.5" />
            Loop
          </button>
        </div>

        <div className="font-mono-tabular text-xs text-slate-300">
          <span>{currentSec}s</span>
          <span className="mx-1.5 text-slate-600">/</span>
          <span className="text-slate-500">{totalSec}s</span>
        </div>

        <div className="hidden items-center gap-3 text-xs text-slate-400 sm:flex font-mono-tabular">
          <span>{scene.aspectRatio}</span>
          <span aria-hidden="true">·</span>
          <span>{scene.fps} fps</span>
          <span aria-hidden="true">·</span>
          <span>{scene.layers.length} layers</span>
        </div>
      </div>

      {/* Scrubbable Keyframe Timeline */}
      <div className="flex max-h-40 overflow-y-auto">
        {/* Layer labels column */}
        <div className="w-40 shrink-0 border-r border-white/8 bg-[#10131B]">
          {scene.layers.map((layer) => {
            const active = selectedLayerId === layer.id;
            return (
              <button
                key={layer.id}
                type="button"
                onClick={() => onSelectLayer(active ? null : layer.id)}
                className={`flex h-7 w-full items-center truncate border-b border-white/5 px-3 text-left text-xs transition-colors ${
                  active
                    ? 'bg-[#FF5A36]/15 font-medium text-[#FF856B]'
                    : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
              >
                <span className="truncate">{layer.name}</span>
              </button>
            );
          })}
        </div>

        {/* Keyframe tracks area */}
        <div
          ref={trackRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          className="relative flex-1 cursor-ew-resize select-none bg-[#0D1017]"
        >
          {/* Shot boundary markers */}
          {shots.length > 1 &&
            shots.slice(1).map((shot, idx) => (
              <div
                key={`divider_${shot.id}`}
                className="pointer-events-none absolute top-0 bottom-0 z-10 w-px bg-white/15"
                style={{ left: `${getShotStartNormalized(scene, idx + 1) * 100}%` }}
              />
            ))}

          {/* Playhead line */}
          <div
            className="pointer-events-none absolute top-0 bottom-0 z-20 w-0.5 bg-[#FF5A36]"
            style={{ left: `${normalizedTime * 100}%` }}
          >
            <div className="absolute -top-0.5 -left-1.5 h-3 w-3.5 rounded-b-sm bg-[#FF5A36]" />
          </div>

          {scene.layers.map((layer) => {
            const active = selectedLayerId === layer.id;
            return (
              <div
                key={layer.id}
                className={`relative flex h-7 items-center border-b border-white/5 ${
                  active ? 'bg-[#FF5A36]/5' : ''
                }`}
              >
                {/* Motion span bar */}
                <div className="mx-1 h-1.5 w-full rounded-full bg-white/5" />

                {/* Keyframe diamonds */}
                {layer.keyframes.map((kf, idx) => (
                  <div
                    key={`${layer.id}_kf_${idx}`}
                    title={`t=${(kf.time * scene.duration).toFixed(1)}s (${Math.round(kf.x)}%, ${Math.round(kf.y)}%)`}
                    className={`pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 rotate-45 border ${
                      active
                        ? 'border-[#FF5A36] bg-[#FF5A36]'
                        : 'border-slate-400 bg-[#1B202C]'
                    }`}
                    style={{ left: `${kf.time * 100}%` }}
                  />
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

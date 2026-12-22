import { useEffect, useRef, useState } from 'react';
import type { AnimationScene } from '../types/animation';
import { evaluateLayerState, renderSceneFrame } from '../engine/renderer2d';
import { resolveStoryboardFrame } from '../engine/storyboard';

interface StageCanvasProps {
  scene: AnimationScene;
  normalizedTime: number;
  selectedLayerId: string | null;
  onSelectLayer: (layerId: string | null) => void;
}

export function StageCanvas({
  scene,
  normalizedTime,
  selectedLayerId,
  onSelectLayer,
}: StageCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({ w: 800, h: 450 });

  const dims =
    scene.aspectRatio === '9:16'
      ? { width: 540, height: 960 }
      : scene.aspectRatio === '1:1'
        ? { width: 720, height: 720 }
        : { width: 960, height: 540 };

  // Keep canvas box perfectly fitted inside available stage space without clipping
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const computeFit = () => {
      const rect = el.getBoundingClientRect();
      const pad = 32;
      const availW = Math.max(200, rect.width - pad);
      const availH = Math.max(180, rect.height - pad);
      const targetRatio = dims.width / dims.height;

      let w = availW;
      let h = w / targetRatio;
      if (h > availH) {
        h = availH;
        w = h * targetRatio;
      }
      setBoxSize({ w: Math.floor(w), h: Math.floor(h) });
    };

    computeFit();
    const ro = new ResizeObserver(computeFit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [dims.width, dims.height]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    renderSceneFrame(ctx, scene, normalizedTime, dims.width, dims.height, selectedLayerId);
  }, [scene, normalizedTime, dims.width, dims.height, selectedLayerId]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * 100;
    const clickY = ((e.clientY - rect.top) / rect.height) * 100;

    const frame = resolveStoryboardFrame(scene, normalizedTime);
    const sorted = [...frame.currShot.layers]
      .filter((l) => l.visible)
      .sort((a, b) => b.zIndex - a.zIndex);

    for (const layer of sorted) {
      const state = evaluateLayerState(layer, frame.currLocalT, frame.currShot.duration);
      const hitRadius = Math.max(8, layer.size * 0.75);
      const dx = Math.abs(clickX - state.x);
      const dy = Math.abs(clickY - state.y);
      if (dx <= hitRadius && dy <= hitRadius) {
        onSelectLayer(layer.id);
        return;
      }
    }
    onSelectLayer(null);
  };

  return (
    <div
      ref={containerRef}
      className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-[#080A0E] p-4"
    >
      <div
        className="relative overflow-hidden rounded-lg border border-white/10 shadow-2xl"
        style={{ width: boxSize.w, height: boxSize.h }}
      >
        <canvas
          ref={canvasRef}
          width={dims.width}
          height={dims.height}
          onClick={handleCanvasClick}
          className="block h-full w-full cursor-pointer"
        />
      </div>
    </div>
  );
}

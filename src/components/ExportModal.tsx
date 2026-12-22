import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Film, Loader2, X } from 'lucide-react';
import type { AnimationScene } from '../types/animation';
import { getSceneShots, getTotalSceneDuration } from '../engine/storyboard';
import { exportSceneToVideo, type ExportResult } from '../engine/videoExporter';

interface ExportModalProps {
  scene: AnimationScene;
  isOpen: boolean;
  onClose: () => void;
}

export function ExportModal({ scene, isOpen, onClose }: ExportModalProps) {
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<'rendering' | 'ready' | 'error'>('rendering');
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<ExportResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const controller = new AbortController();
    abortRef.current = controller;
    setProgress(0);
    setStatus('rendering');
    setErrorMsg('');
    setResult((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });

    exportSceneToVideo(scene, (pct) => setProgress(pct), controller.signal)
      .then((res) => {
        setResult(res);
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to render video.');
      });

    return () => {
      controller.abort();
    };
  }, [isOpen, scene]);

  useEffect(() => {
    return () => {
      if (result?.url) URL.revokeObjectURL(result.url);
    };
  }, [result]);

  if (!isOpen) return null;

  const totalMovieDur = getTotalSceneDuration(scene);
  const shotCount = getSceneShots(scene).length;
  const safeSlug =
    scene.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'animation';
  const fileName = `motionframe-${safeSlug}.${result?.extension || 'webm'}`;
  const fileSizeMb = result ? (result.blob.size / (1024 * 1024)).toFixed(2) : '0.00';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-white/10 bg-[#13161F] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Film className="h-5 w-5 text-[#FF5A36]" />
            <h2 className="font-display text-base font-semibold text-white">
              Export 2D Video
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          {status === 'rendering' && (
            <div className="flex flex-col items-center py-8 text-center">
              <Loader2 className="mb-4 h-9 w-9 animate-spin text-[#FF5A36]" />
              <p className="font-display text-base font-medium text-white">
                Rendering {totalMovieDur}s {shotCount > 1 ? `(${shotCount}-Shot Story)` : 'Animation'}
              </p>
              <p className="mt-1 text-sm text-slate-400">
                Mixing voice, background music &amp; {scene.fps} fps frames ({scene.aspectRatio})
              </p>

              <div className="mt-6 w-full max-w-sm">
                <div className="mb-2 flex justify-between text-xs text-slate-400 font-mono-tabular">
                  <span>Encoding video</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-[#FF5A36] transition-all duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {status === 'error' && (
            <div className="py-6 text-center">
              <p className="text-sm font-medium text-rose-400">{errorMsg}</p>
              <button
                type="button"
                onClick={onClose}
                className="mt-4 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-white hover:bg-white/10"
              >
                Close
              </button>
            </div>
          )}

          {status === 'ready' && result && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <div className="flex items-center gap-2 text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  <span className="font-medium">
                    {result.hasAudio ? 'Video + Full Audio Mix ready' : 'Video ready to download'}
                  </span>
                </div>
                <span className="font-mono-tabular">
                  {result.width}x{result.height} · {result.duration}s · {fileSizeMb} MB ·{' '}
                  {result.extension.toUpperCase()}
                </span>
              </div>

              <div className="overflow-hidden rounded-lg border border-white/10 bg-black">
                <video
                  src={result.url}
                  controls
                  autoPlay
                  loop
                  playsInline
                  className="mx-auto max-h-72 w-full object-contain"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-white/10 px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white whitespace-nowrap shrink-0"
                >
                  Back to Studio
                </button>
                <a
                  href={result.url}
                  download={fileName}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#FF5A36] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#e84b28] whitespace-nowrap shrink-0"
                >
                  <Download className="h-4 w-4" />
                  Download Video
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

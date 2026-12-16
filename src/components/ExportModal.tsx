import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Film, Loader2, X, RefreshCw } from 'lucide-react';
import type { AnimationScene } from '../types/animation';
import {
  DEFAULT_EXPORT_SETTINGS,
  exportSceneToVideo,
  type ExportResult,
  type VideoExportSettings,
} from '../engine/videoExporter';

interface ExportModalProps {
  scene: AnimationScene;
  isOpen: boolean;
  onClose: () => void;
}

const fieldClass = "w-full rounded-lg border border-white/10 bg-[#0B0D12] px-3 py-2.5 text-sm text-white outline-none focus:border-[#FF5A36]";
const labelClass = "mb-1.5 block text-xs font-medium text-slate-400";

export function ExportModal({ scene, isOpen, onClose }: ExportModalProps) {
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<'idle' | 'rendering' | 'ready' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<ExportResult | null>(null);
  const [settings, setSettings] = useState<VideoExportSettings>(DEFAULT_EXPORT_SETTINGS);
  const [backgroundAudio, setBackgroundAudio] = useState<AudioBuffer | null>(null);
  const [musicFileName, setMusicFileName] = useState('');
  const [musicError, setMusicError] = useState('');
  const [runId, setRunId] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!isOpen || runId === 0) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setProgress(0);
    setStatus('rendering');
    setErrorMsg('');
    setResult((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });

    exportSceneToVideo(scene, (pct) => setProgress(pct), controller.signal, settings, backgroundAudio)
      .then((res) => {
        if (!controller.signal.aborted) {
          setResult(res);
          setStatus('ready');
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Failed to render video.');
      });

    return () => controller.abort();
  }, [isOpen, runId, scene, settings, backgroundAudio]);

  useEffect(() => () => {
    if (result?.url) URL.revokeObjectURL(result.url);
  }, [result]);

  useEffect(() => {
    if (isOpen) {
      setStatus('idle');
      setProgress(0);
      setRunId(0);
    } else {
      abortRef.current?.abort();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const safeSlug = scene.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'animation';
  const fileName = `motionframe-${safeSlug}.${result?.extension || 'webm'}`;
  const fileSizeMb = result ? (result.blob.size / (1024 * 1024)).toFixed(2) : '0.00';
  const updateSettings = <K extends keyof VideoExportSettings,>(key: K, value: VideoExportSettings[K]) =>
    setSettings((current) => ({ ...current, [key]: value }));

  const handleMusicUpload = async (file?: File) => {
    if (!file) return;
    setMusicError('');
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioContext = new AudioCtx();
      const decoded = await audioContext.decodeAudioData(await file.arrayBuffer());
      await audioContext.close();
      setBackgroundAudio(decoded);
      setMusicFileName(file.name);
    } catch {
      setBackgroundAudio(null);
      setMusicFileName('');
      setMusicError('This audio file could not be decoded. Try MP3, WAV, or M4A.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
      <div className="my-auto w-full max-w-xl overflow-hidden rounded-xl border border-white/10 bg-[#13161F] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Film className="h-5 w-5 text-[#FF5A36]" />
            <h2 className="font-display text-base font-semibold text-white">Professional Video Export</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close export modal" className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          {status === 'idle' && (
            <div className="space-y-5">
              <div>
                <p className="text-sm font-medium text-white">Export settings</p>
                <p className="mt-1 text-xs text-slate-400">Choose quality for your final video. Higher settings create larger files and take longer.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label><span className={labelClass}>Resolution</span>
                  <select className={fieldClass} value={settings.resolution} onChange={(e) => updateSettings('resolution', Number(e.target.value) as VideoExportSettings['resolution'])}>
                    <option value={720}>720p · HD</option><option value={1080}>1080p · Full HD</option><option value={1440}>1440p · QHD</option>
                  </select>
                </label>
                <label><span className={labelClass}>Frame rate</span>
                  <select className={fieldClass} value={settings.fps} onChange={(e) => updateSettings('fps', Number(e.target.value) as VideoExportSettings['fps'])}>
                    <option value={24}>24 FPS · Cinema</option><option value={30}>30 FPS · Standard</option><option value={60}>60 FPS · Smooth</option>
                  </select>
                </label>
                <label className="col-span-2"><span className={labelClass}>Encoding quality</span>
                  <select className={fieldClass} value={settings.quality} onChange={(e) => updateSettings('quality', e.target.value as VideoExportSettings['quality'])}>
                    <option value="standard">Standard · Smaller file (4 Mbps)</option><option value="high">High · Recommended (8 Mbps)</option><option value="ultra">Ultra · Maximum detail (14 Mbps)</option>
                  </select>
                </label>
              </div>
              <div className="rounded-lg border border-white/8 bg-white/[0.03] p-3">
                <div className="mb-2 text-xs font-medium text-slate-200">Background music · optional</div>
                <input type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac" onChange={(e) => void handleMusicUpload(e.target.files?.[0])} className="block w-full text-xs text-slate-400 file:mr-3 file:rounded-md file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-xs file:font-medium file:text-white hover:file:bg-white/15" />
                {musicFileName && <div className="mt-2 truncate text-xs text-emerald-400">Added: {musicFileName}</div>}
                {musicError && <p className="mt-2 text-xs text-rose-400">{musicError}</p>}
                {backgroundAudio && <label className="mt-3 block"><span className={labelClass}>Music volume · {Math.round(settings.musicVolume * 100)}%</span><input type="range" min="0" max="1" step="0.05" value={settings.musicVolume} onChange={(e) => updateSettings('musicVolume', Number(e.target.value))} className="w-full accent-[#FF5A36]" /></label>}
                {backgroundAudio && <button type="button" onClick={() => { setBackgroundAudio(null); setMusicFileName(''); }} className="mt-2 text-xs text-slate-400 underline hover:text-white">Remove music track</button>}
              </div>
              <div className="rounded-lg border border-white/8 bg-white/[0.03] p-3 text-xs text-slate-400">
                <div className="flex justify-between"><span>Aspect ratio</span><span className="font-mono text-slate-200">{scene.aspectRatio}</span></div>
                <div className="mt-2 flex justify-between"><span>Animation length</span><span className="font-mono text-slate-200">{scene.duration}s{scene.voiceover?.enabled && scene.voiceover.text.trim() ? ' + full voiceover' : ''}</span></div>
                <div className="mt-2 flex justify-between"><span>Audio</span><span className="text-slate-200">{scene.voiceover?.enabled && scene.voiceover.text.trim() ? 'Voiceover included' : 'No voice track'}{backgroundAudio ? ' + background music' : ''}</span></div>
                <p className="mt-3 border-t border-white/8 pt-3">Export runs locally in your browser. No paid API or subscription is required. Format is selected based on browser recording support (usually WebM).</p>
              </div>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={onClose} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5">Cancel</button>
                <button type="button" onClick={() => setRunId((id) => id + 1)} className="rounded-lg bg-[#FF5A36] px-5 py-2 text-sm font-semibold text-white hover:bg-[#e84b28]">Start export</button>
              </div>
            </div>
          )}

          {status === 'rendering' && (
            <div className="flex flex-col items-center py-8 text-center">
              <Loader2 className="mb-4 h-9 w-9 animate-spin text-[#FF5A36]" />
              <p className="font-display text-base font-medium text-white">Rendering {scene.title || 'Animation'}</p>
              <p className="mt-1 text-sm text-slate-400">{settings.resolution}p · {settings.fps} FPS · {settings.quality} quality · {scene.aspectRatio}</p>
              <div className="mt-6 w-full max-w-sm">
                <div className="mb-2 flex justify-between text-xs text-slate-400 font-mono-tabular"><span>Encoding video</span><span>{progress}%</span></div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10"><div className="h-full bg-[#FF5A36] transition-all duration-150" style={{ width: `${progress}%` }} /></div>
              </div>
              <button type="button" onClick={() => { abortRef.current?.abort(); setRunId(0); setStatus('idle'); }} className="mt-6 rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5">Cancel export</button>
            </div>
          )}

          {status === 'error' && (
            <div className="py-6 text-center">
              <p className="text-sm font-medium text-rose-400">{errorMsg}</p>
              <div className="mt-4 flex justify-center gap-3">
                <button type="button" onClick={onClose} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300">Close</button>
                <button type="button" onClick={() => setRunId((id) => id + 1)} className="inline-flex items-center gap-2 rounded-lg bg-[#FF5A36] px-4 py-2 text-sm font-semibold text-white"><RefreshCw className="h-4 w-4" /> Retry</button>
              </div>
            </div>
          )}

          {status === 'ready' && result && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <div className="flex items-center gap-2 text-emerald-400"><CheckCircle2 className="h-4 w-4" /><span className="font-medium">{result.hasAudio ? 'Video + audio ready' : 'Video ready to download'}</span></div>
                <span className="font-mono-tabular">{result.width}×{result.height} · {result.fps} FPS · {result.duration}s · {fileSizeMb} MB · {result.extension.toUpperCase()}</span>
              </div>
              <div className="overflow-hidden rounded-lg border border-white/10 bg-black">
                <video src={result.url} controls autoPlay loop playsInline className="mx-auto max-h-72 w-full object-contain" />
              </div>
              <div className="flex flex-wrap justify-end gap-3 pt-2">
                <button type="button" onClick={() => { setResult(null); setStatus('idle'); }} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5">Change settings</button>
                <button type="button" onClick={onClose} className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5">Back to Studio</button>
                <a href={result.url} download={fileName} className="inline-flex items-center gap-2 rounded-lg bg-[#FF5A36] px-5 py-2 text-sm font-semibold text-white hover:bg-[#e84b28]"><Download className="h-4 w-4" /> Download Video</a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

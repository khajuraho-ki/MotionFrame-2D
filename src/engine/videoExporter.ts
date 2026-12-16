import type { AnimationScene, AspectRatio } from '../types/animation';
import { renderSceneFrame } from './renderer2d';
import { synthesizeEmotionalVoiceBuffer } from './voiceEngine';

export interface VideoExportSettings {
  resolution: 720 | 1080 | 1440;
  fps: 24 | 30 | 60;
  quality: 'standard' | 'high' | 'ultra';
  musicVolume: number;
}

export const DEFAULT_EXPORT_SETTINGS: VideoExportSettings = {
  resolution: 1080,
  fps: 30,
  quality: 'high',
  musicVolume: 0.25,
};

export interface ExportResult {
  blob: Blob;
  url: string;
  extension: string;
  mimeType: string;
  width: number;
  height: number;
  duration: number;
  hasAudio: boolean;
  fps: number;
  quality: string;
}

export function getResolutionForAspectRatio(aspectRatio: AspectRatio): { width: number; height: number } {
  switch (aspectRatio) {
    case '9:16':
      return { width: 720, height: 1280 };
    case '1:1':
      return { width: 1080, height: 1080 };
    case '16:9':
    default:
      return { width: 1280, height: 720 };
  }
}

function pickSupportedMimeType(withAudio: boolean): { mimeType: string; extension: string } {
  const candidates = withAudio
    ? [
        { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
        { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
        { mimeType: 'video/webm', extension: 'webm' },
        { mimeType: 'video/mp4', extension: 'mp4' },
      ]
    : [
        { mimeType: 'video/webm;codecs=vp9', extension: 'webm' },
        { mimeType: 'video/webm;codecs=vp8', extension: 'webm' },
        { mimeType: 'video/webm', extension: 'webm' },
        { mimeType: 'video/mp4;codecs=avc1.42E01E', extension: 'mp4' },
        { mimeType: 'video/mp4', extension: 'mp4' },
      ];

  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: 'video/webm', extension: 'webm' };
}

export async function exportSceneToVideo(
  scene: AnimationScene,
  onProgress: (percent: number) => void,
  signal?: AbortSignal,
  settings: VideoExportSettings = DEFAULT_EXPORT_SETTINGS,
  backgroundAudioBuffer?: AudioBuffer | null
): Promise<ExportResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Video recording is not supported in this browser.');
  }

  let voiceAudioBuffer: AudioBuffer | null = null;
  if (scene.voiceover?.enabled && scene.voiceover.text.trim()) {
    onProgress(2);
    const synthesized = await synthesizeEmotionalVoiceBuffer(scene.voiceover, scene);
    if (signal?.aborted) {
      throw new Error('Export cancelled.');
    }
    if (synthesized) {
      voiceAudioBuffer = synthesized.buffer;
    }
  }

  const exportDuration = Math.max(
    scene.duration,
    voiceAudioBuffer ? Math.ceil(voiceAudioBuffer.duration + 0.3) : 0
  );

  return new Promise((resolve, reject) => {
    const edge = settings.resolution;
    const dimensions = scene.aspectRatio === '9:16'
      ? { width: edge, height: Math.round(edge * 16 / 9) }
      : scene.aspectRatio === '1:1'
        ? { width: edge, height: edge }
        : { width: Math.round(edge * 16 / 9), height: edge };
    const { width, height } = dimensions;
    const exportScene = exportDuration === scene.duration ? scene : { ...scene, duration: exportDuration };
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      reject(new Error('Unable to initialize offscreen 2D canvas.'));
      return;
    }

    const fps = settings.fps;
    const bitrates = { standard: 4_000_000, high: 8_000_000, ultra: 14_000_000 } as const;
    const hasAudio = Boolean(voiceAudioBuffer || backgroundAudioBuffer);
    const { mimeType, extension } = pickSupportedMimeType(hasAudio);

    renderSceneFrame(ctx, exportScene, 0, width, height, null);

    const canvasStream = canvas.captureStream(fps);
    const combinedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    let audioCtx: AudioContext | null = null;
    let audioSource: AudioBufferSourceNode | null = null;
    let musicSource: AudioBufferSourceNode | null = null;

    if (hasAudio) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new AudioCtx();
      const dest = audioCtx.createMediaStreamDestination();
      if (voiceAudioBuffer) {
        audioSource = audioCtx.createBufferSource();
        audioSource.buffer = voiceAudioBuffer;
        audioSource.connect(dest);
      }
      if (backgroundAudioBuffer) {
        musicSource = audioCtx.createBufferSource();
        musicSource.buffer = backgroundAudioBuffer;
        musicSource.loop = true;
        const musicGain = audioCtx.createGain();
        musicGain.gain.setValueAtTime(Math.max(0, Math.min(1, settings.musicVolume)), audioCtx.currentTime);
        musicGain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + exportDuration);
        musicSource.connect(musicGain);
        musicGain.connect(dest);
      }
      dest.stream.getAudioTracks().forEach((track) => combinedTracks.push(track));
    }

    const stream = new MediaStream(combinedTracks);
    const chunks: BlobPart[] = [];

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: bitrates[settings.quality],
        ...(hasAudio ? { audioBitsPerSecond: 128_000 } : {}),
      });
    } catch {
      recorder = new MediaRecorder(stream);
    }

    let rafId = 0;
    let settled = false;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      try {
        audioSource?.stop();
        musicSource?.stop();
      } catch {
        // Ignore if already stopped
      }
      audioCtx?.close().catch(() => {});
      stream.getTracks().forEach((t) => t.stop());
      canvasStream.getTracks().forEach((t) => t.stop());
    };

    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          if (!settled) {
            settled = true;
            cleanup();
            if (recorder.state !== 'inactive') {
              recorder.stop();
            }
            reject(new Error('Export cancelled.'));
          }
        },
        { once: true }
      );
    }

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        chunks.push(e.data);
      }
    };

    recorder.onerror = () => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(new Error('Video encoding encountered an error.'));
      }
    };

    recorder.onstop = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const actualMimeType = recorder.mimeType || mimeType;
      const actualExtension = actualMimeType.toLowerCase().includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(chunks, { type: actualMimeType });
      if (blob.size === 0) {
        reject(new Error('Recorded video was empty. Please try again.'));
        return;
      }
      const url = URL.createObjectURL(blob);
      onProgress(100);
      resolve({
        blob,
        url,
        extension: actualExtension,
        mimeType: actualMimeType,
        width,
        height,
        duration: exportDuration,
        hasAudio,
        fps,
        quality: settings.quality,
      });
    };

    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    recorder.start(100);
    audioSource?.start(0);
    musicSource?.start(0);

    const durationMs = exportDuration * 1000;
    const startTime = performance.now();

    const tick = (now: number) => {
      if (settled) return;
      const elapsedMs = now - startTime;
      const normalized = Math.min(1, elapsedMs / durationMs);

      renderSceneFrame(ctx, exportScene, normalized, width, height, null);
      onProgress(Math.min(99, Math.max(hasAudio ? 5 : 0, Math.round(normalized * 100))));

      if (normalized >= 1) {
        setTimeout(() => {
          if (!settled && recorder.state !== 'inactive') {
            recorder.stop();
          }
        }, 180);
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}

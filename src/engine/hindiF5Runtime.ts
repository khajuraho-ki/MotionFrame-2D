export interface HindiCloneProgress {
  stage: 'download' | 'load' | 'inference';
  percent: number;
  message: string;
}

export interface GenerateHindiCloneOptions {
  referenceFile: File;
  referenceText: string;
  text: string;
  onProgress?: (progress: HindiCloneProgress) => void;
}

type WorkerMessage =
  | { id: number; type: 'progress'; stage: HindiCloneProgress['stage']; percent: number; message: string }
  | { id: number; type: 'result'; audio: Float32Array; sampleRate: number }
  | { id: number; type: 'error'; message: string };

let requestId = 0;
let sharedWorker: Worker | null = null;
let activeRequest = false;

function getWorker(): Worker {
  if (sharedWorker) return sharedWorker;
  const worker = new Worker(new URL('./hindiF5Worker.ts', import.meta.url), { type: 'module' });
  sharedWorker = worker;
  return worker;
}

function resampleMonoTo24k(audio: AudioBuffer): Float32Array {
  const targetRate = 24000;
  const targetLength = Math.max(1, Math.round(audio.duration * targetRate));
  const mono = new Float32Array(audio.length);
  for (let channel = 0; channel < audio.numberOfChannels; channel++) {
    const source = audio.getChannelData(channel);
    for (let i = 0; i < source.length; i++) mono[i] += source[i] / audio.numberOfChannels;
  }
  if (audio.sampleRate === targetRate) return mono;
  const output = new Float32Array(targetLength);
  const ratio = audio.sampleRate / targetRate;
  for (let i = 0; i < targetLength; i++) {
    const position = i * ratio;
    const left = Math.floor(position);
    const right = Math.min(left + 1, mono.length - 1);
    const fraction = position - left;
    output[i] = mono[left] * (1 - fraction) + mono[right] * fraction;
  }
  return output;
}

function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const write = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  };
  write(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, 'WAVE');
  write(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, sample < 0 ? sample * 32768 : sample * 32767, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

export async function generateHindiVoiceClone(options: GenerateHindiCloneOptions): Promise<Blob> {
  if (typeof Worker === 'undefined') throw new Error('इस फोन का ब्राउज़र Web Worker सपोर्ट नहीं करता।');
  if (!('gpu' in navigator)) throw new Error('इस फोन के ब्राउज़र में WebGPU उपलब्ध नहीं है।');
  if (activeRequest) throw new Error('एक बार में एक ही voice generation चल सकती है।');

  const referenceText = options.referenceText.trim();
  const text = options.text.trim();
  if (!referenceText || !text) throw new Error('Reference audio का transcript और नया हिंदी text भरें।');

  const AudioContextCtor = window.AudioContext || (window as typeof window & { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const context = new AudioContextCtor();
  let referenceAudio: Float32Array;
  try {
    const encoded = await options.referenceFile.arrayBuffer();
    const decoded = await context.decodeAudioData(encoded);
    if (decoded.duration < 3 || decoded.duration > 12) {
      throw new Error('Reference recording 3 से 12 सेकंड की होनी चाहिए।');
    }
    referenceAudio = resampleMonoTo24k(decoded);
  } finally {
    await context.close().catch(() => undefined);
  }

  const worker = getWorker();
  const id = ++requestId;
  activeRequest = true;
  return new Promise<Blob>((resolve, reject) => {
    const onMessage = (event: MessageEvent<WorkerMessage>) => {
      const message = event.data;
      if (message.id !== id) return;
      if (message.type === 'progress') {
        options.onProgress?.({
          stage: message.stage,
          percent: message.percent,
          message: message.message,
        });
      } else if (message.type === 'result') {
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onError);
        activeRequest = false;
        resolve(encodeWav(message.audio, message.sampleRate));
      } else if (message.type === 'error') {
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onError);
        activeRequest = false;
        reject(new Error(message.message));
      }
    };
    const onError = (event: ErrorEvent) => {
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      worker.terminate();
      if (sharedWorker === worker) sharedWorker = null;
      activeRequest = false;
      reject(new Error(event.message || 'Hindi model worker में त्रुटि हुई।'));
    };
    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);
    try {
      worker.postMessage({
      id,
      type: 'generate',
      referenceAudio,
      referenceText,
      text,
      sampleRate: 24000,
      }, [referenceAudio.buffer as ArrayBuffer]);
    } catch (cause) {
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      activeRequest = false;
      reject(cause instanceof Error ? cause : new Error('Worker को audio नहीं भेज सके।'));
    }
  });
}

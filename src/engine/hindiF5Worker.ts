import * as ort from 'onnxruntime-web/webgpu';

const MODEL_BASE = 'https://huggingface.co/king46/F5-Hindi-onnx-fp16/resolve/main';
const CACHE_NAME = 'chuha-ai-f5-hindi-onnx-v1';


type WorkerRequest =
  | { id: number; type: 'generate'; referenceAudio: Float32Array; referenceText: string; text: string; sampleRate: number }
  | { id: number; type: 'dispose' };

type ProgressEvent = { id: number; type: 'progress'; stage: string; percent: number; message: string };
type ResultEvent = { id: number; type: 'result'; audio: Float32Array; sampleRate: number };
type ErrorEvent = { id: number; type: 'error'; message: string };

const scope = self as unknown as { postMessage: (message: unknown, transfer?: Transferable[]) => void; onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null; close: () => void };
let sessions: { preprocess?: ort.InferenceSession; transformer?: ort.InferenceSession; decoder?: ort.InferenceSession } = {};
let gpuDevice: { destroy: () => void } | null = null;
let vocab: Map<string, number> | null = null;
let loadingPromise: Promise<void> | null = null;

function sendProgress(id: number, stage: string, percent: number, message: string) {
  const event: ProgressEvent = { id, type: 'progress', stage, percent, message };
  scope.postMessage(event);
}

async function fetchCachedFile(id: number, name: string, basePercent: number, span: number): Promise<ArrayBuffer> {
  const url = `${MODEL_BASE}/${name}?download=true`;
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(url);
  if (cached) {
    sendProgress(id, 'download', basePercent + span, `${name} पहले से फोन में मौजूद है`);
    return cached.arrayBuffer();
  }

  const response = await fetch(url, { mode: 'cors', credentials: 'omit' });
  if (!response.ok || !response.body) throw new Error(`${name} डाउनलोड नहीं हुआ (HTTP ${response.status})`);
  const totalHeader = Number(response.headers.get('content-length')) || 0;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    if (part.value) {
      chunks.push(part.value);
      received += part.value.byteLength;
      const local = totalHeader > 0 ? Math.min(1, received / totalHeader) : 0;
      sendProgress(id, 'download', basePercent + span * local, `${name}: ${Math.round(received / 1_048_576)} MB डाउनलोड`);
    }
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  await cache.put(url, new Response(bytes.slice().buffer, {
    headers: { 'content-type': name.endsWith('.txt') ? 'text/plain; charset=utf-8' : 'application/octet-stream' },
  }));
  sendProgress(id, 'download', basePercent + span, `${name} डाउनलोड पूरा`);
  return bytes.buffer;
}

function ensureWebGpuFp16(): Promise<void> {
  return (async () => {
    const gpu = (navigator as WorkerNavigator & { gpu?: { requestAdapter: (options?: { powerPreference?: 'low-power' | 'high-performance' }) => Promise<{ features: { has: (feature: string) => boolean }; requestDevice: (options?: { requiredFeatures?: string[] }) => Promise<{ destroy: () => void }> } | null> }).gpu;
    if (!gpu) throw new Error('इस फोन के ब्राउज़र में WebGPU उपलब्ध नहीं है।');
    const adapter = await gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) throw new Error('इस फोन में समर्थित GPU adapter नहीं मिला।');
    if (!adapter.features.has('shader-f16')) {
      throw new Error('इस फोन का GPU FP16 मॉडल नहीं चला सकता। मॉडल डाउनलोड नहीं किया गया।');
    }
    if (gpuDevice) return;
    gpuDevice = await adapter.requestDevice({ requiredFeatures: ['shader-f16'] });
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = false;
  })();
}

async function loadVocabulary(id: number): Promise<void> {
  if (vocab) return;
  const vocabBuffer = await fetchCachedFile(id, 'vocab.txt', 0, 0);
  const vocabText = new TextDecoder().decode(vocabBuffer);
  vocab = new Map<string, number>();
  vocabText.replace(/^\\uFEFF/, '').split(/\\r?\\n/).forEach((char, index) => {
    if (char.length > 0) vocab!.set(char, index);
  });
}

async function loadModels(id: number): Promise<void> {
  if (sessions.preprocess && sessions.transformer && sessions.decoder && vocab) return;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    await Promise.all(Object.values(sessions).map((session) => session?.release()));
    sessions = {};
    await ensureWebGpuFp16();
    await loadVocabulary(id);
    const options: ort.InferenceSession.SessionOptions = {
      executionProviders: [{ name: 'webgpu', device: gpuDevice as any, powerPreference: 'high-performance' }],
      graphOptimizationLevel: 'all',
      executionMode: 'sequential',
      enableMemPattern: true,
      enableCpuMemArena: true,
    };
    // Download and create one session at a time. Holding all three 382 MiB graphs
    // in JS memory simultaneously can exhaust mobile RAM before GPU allocation.
    sendProgress(id, 'load', 90, 'हिंदी मॉडल फोन की मेमोरी में लोड हो रहा है…');
    let graphBytes: ArrayBuffer | null = await fetchCachedFile(id, 'F5_Preprocess.onnx', 10, 80 / 3);
    sessions.preprocess = await ort.InferenceSession.create(graphBytes, options);
    graphBytes = null;
    graphBytes = await fetchCachedFile(id, 'F5_Transformer.onnx', 10 + 80 / 3, 80 / 3);
    sessions.transformer = await ort.InferenceSession.create(graphBytes, options);
    graphBytes = null;
    graphBytes = await fetchCachedFile(id, 'F5_Decode.onnx', 10 + (160 / 3), 80 / 3);
    sessions.decoder = await ort.InferenceSession.create(graphBytes, options);
    graphBytes = null;
    sendProgress(id, 'load', 100, 'हिंदी ONNX मॉडल लोड हो गया।');
  })();

  try { await loadingPromise; } finally { loadingPromise = null; }
}

function float32ToFloat16(source: Float32Array): Uint16Array {
  const result = new Uint16Array(source.length);
  const scratch = new DataView(new ArrayBuffer(4));
  for (let i = 0; i < source.length; i++) {
    const value = source[i];
    scratch.setFloat32(0, value, false);
    const bits = scratch.getUint32(0, false);
    const sign = (bits >>> 16) & 0x8000;
    let exponent = ((bits >>> 23) & 0xff) - 127 + 15;
    let mantissa = bits & 0x7fffff;
    if (exponent <= 0) {
      if (exponent < -10) { result[i] = sign; continue; }
      mantissa = (mantissa | 0x800000) >>> (1 - exponent);
      result[i] = sign | ((mantissa + 0x1000) >>> 13);
    } else if (exponent >= 31) {
      result[i] = sign | 0x7c00 | (mantissa ? 0x0200 : 0);
    } else {
      result[i] = sign | (exponent << 10) | ((mantissa + 0x1000) >>> 13);
    }
  }
  return result;
}

function toFloat16Tensor(tensor: ort.Tensor): ort.Tensor {
  if (tensor.type === 'float16') return tensor;
  const data = tensor.data as Float32Array;
  return new ort.Tensor('float16', float32ToFloat16(data), [...tensor.dims]);
}

function tokenize(text: string): Int32Array {
  if (!vocab) throw new Error('हिंदी शब्द-सूची लोड नहीं हुई।');
  const normalized = text.normalize('NFC').replace(/\\s+/g, ' ');
  const unknown = Array.from(new Set(Array.from(normalized).filter((char) => char !== ' ' && !vocab!.has(char))));
  if (unknown.length) throw new Error(`इस मॉडल में ये अक्षर उपलब्ध नहीं हैं: ${unknown.join(' ')}। कृपया समर्थित हिंदी अक्षर इस्तेमाल करें।`);
  // The published reference runtime maps spaces absent from vocab.txt to token 0.
  return Int32Array.from(Array.from(normalized, (char) => char === ' ' ? (vocab!.get(char) ?? 0) : vocab!.get(char)!));
}

function rms(samples: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / Math.max(1, samples.length));
}

function normalizeReference(samples: Float32Array): Int16Array {
  const currentRms = rms(samples);
  const gain = currentRms > 1e-6 ? Math.min(8, 0.1 / currentRms) : 1;
  const out = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const value = Math.max(-1, Math.min(1, samples[i] * gain));
    out[i] = value < 0 ? Math.round(value * 32768) : Math.round(value * 32767);
  }
  return out;
}

async function runInference(id: number, referenceAudio: Float32Array, referenceText: string, text: string): Promise<Float32Array> {
  const refRms = rms(referenceAudio);
  if (refRms < 0.008) throw new Error('Reference recording बहुत धीमी है। साफ आवाज़ में दोबारा रिकॉर्ड करें।');
  if (referenceAudio.length / 24000 < 3 || referenceAudio.length / 24000 > 12) {
    throw new Error('Reference voice 3 से 12 सेकंड की होनी चाहिए।');
  }

  const refText = referenceText.trim().normalize('NFC').replace(/\\s+/g, ' ');
  const genText = text.trim().normalize('NFC').replace(/\\s+/g, ' ');
  if (!refText || !genText) throw new Error('Reference transcript और नया हिंदी text दोनों भरें।');
  await ensureWebGpuFp16();
  await loadVocabulary(id);
  const combinedTokens = tokenize(`${refText} ${genText}`);
  await loadModels(id);
  const { preprocess, transformer, decoder } = sessions;
  if (!preprocess || !transformer || !decoder) throw new Error('हिंदी मॉडल तैयार नहीं है।');
  const refAudioLen = Math.trunc(referenceAudio.length / 256);
  const duration = refAudioLen + Math.trunc(((refAudioLen / (refText.length + 1)) * genText.length));
  const audioTensor = new ort.Tensor('int16', normalizeReference(referenceAudio), [1, 1, referenceAudio.length]);
  const textTensor = new ort.Tensor('int32', combinedTokens, [1, combinedTokens.length]);
  const durationTensor = new ort.Tensor('int64', new BigInt64Array([BigInt(duration)]), [1]);

  sendProgress(id, 'inference', 0, 'Reference voice और हिंदी text तैयार हो रहा है…');
  const preInputs: Record<string, ort.Tensor> = {
    [preprocess.inputNames[0]]: audioTensor,
    [preprocess.inputNames[1]]: textTensor,
    [preprocess.inputNames[2]]: durationTensor,
  };
  const preOutputs = await preprocess.run(preInputs);
  const output = (index: number) => preOutputs[preprocess.outputNames[index]];
  let noise = output(0);
  let ropeCosQ = output(1);
  let ropeSinQ = output(2);
  let ropeCosK = output(3);
  let ropeSinK = output(4);
  let catMelText = output(5);
  let catMelTextDrop = output(6);
  const refSignalLen = output(7);
  noise = toFloat16Tensor(noise);
  ropeCosQ = toFloat16Tensor(ropeCosQ);
  ropeSinQ = toFloat16Tensor(ropeSinQ);
  ropeCosK = toFloat16Tensor(ropeCosK);
  ropeSinK = toFloat16Tensor(ropeSinK);
  catMelText = toFloat16Tensor(catMelText);
  catMelTextDrop = toFloat16Tensor(catMelTextDrop);

  let timeStep = new ort.Tensor('int32', new Int32Array([0]), [1]);
  const nfeSteps = 16;
  for (let step = 0; step < nfeSteps - 1; step++) {
    const feeds: Record<string, ort.Tensor> = {
      [transformer.inputNames[0]]: noise,
      [transformer.inputNames[1]]: ropeCosQ,
      [transformer.inputNames[2]]: ropeSinQ,
      [transformer.inputNames[3]]: ropeCosK,
      [transformer.inputNames[4]]: ropeSinK,
      [transformer.inputNames[5]]: catMelText,
      [transformer.inputNames[6]]: catMelTextDrop,
      [transformer.inputNames[7]]: timeStep,
    };
    const stepOutputs = await transformer.run(feeds);
    noise = stepOutputs[transformer.outputNames[0]];
    timeStep = stepOutputs[transformer.outputNames[1]] as ort.Tensor;
    sendProgress(id, 'inference', Math.round(((step + 1) / nfeSteps) * 85), `हिंदी आवाज़ बनाई जा रही है… ${step + 1}/${nfeSteps}`);
  }

  const noiseFloat = noise.type === 'float16'
    ? new ort.Tensor('float32', Float32Array.from(noise.data as Uint16Array, (v) => {
        const sign = (v & 0x8000) ? -1 : 1;
        const exp = (v >>> 10) & 0x1f;
        const frac = v & 0x3ff;
        if (exp === 0) return sign * Math.pow(2, -14) * (frac / 1024);
        if (exp === 31) return frac ? NaN : sign * Infinity;
        return sign * Math.pow(2, exp - 15) * (1 + frac / 1024);
      }), [...noise.dims])
    : noise;
  const decoded = await decoder.run({
    [decoder.inputNames[0]]: noiseFloat,
    [decoder.inputNames[1]]: refSignalLen,
  });
  const audioTensorOut = decoded[decoder.outputNames[0]];
  const raw = audioTensorOut.data as Int16Array | Float32Array;
  const audio = new Float32Array(raw.length);
  const isInt16 = audioTensorOut.type === 'int16';
  for (let i = 0; i < raw.length; i++) audio[i] = isInt16 ? (raw[i] as number) / 32767 : raw[i] as number;
  let peak = 0;
  for (let i = 0; i < audio.length; i++) peak = Math.max(peak, Math.abs(audio[i]));
  if (peak < 0.0001) throw new Error('मॉडल ने खाली audio बनाया। यह मॉडल/runtime इस डिवाइस पर सफल नहीं हुआ।');
  sendProgress(id, 'inference', 100, 'हिंदी आवाज़ तैयार है।');
  return audio;
}

scope.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  try {
    if (request.type === 'dispose') {
      await Promise.all(Object.values(sessions).map((session) => session?.release()));
      sessions = {};
      vocab = null;
      gpuDevice?.destroy();
      gpuDevice = null;
      scope.close();
      return;
    }
    const audio = await runInference(request.id, request.referenceAudio, request.referenceText, request.text);
    const result: ResultEvent = { id: request.id, type: 'result', audio, sampleRate: 24000 };
    scope.postMessage(result, [audio.buffer as ArrayBuffer]);
  } catch (error) {
    const response: ErrorEvent = { id: request.id, type: 'error', message: error instanceof Error ? error.message : 'Voice cloning failed.' };
    scope.postMessage(response);
  }
};

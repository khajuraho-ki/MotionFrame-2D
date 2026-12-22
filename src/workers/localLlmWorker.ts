/// <reference lib="webworker" />
import { env, pipeline, type TextGenerationPipeline } from '@huggingface/transformers';

env.allowLocalModels = false;
env.useBrowserCache = true;

const MODEL_ID = 'onnx-community/Qwen2.5-0.5B-Instruct';

let generatorPromise: Promise<TextGenerationPipeline> | null = null;
let activeDevice: 'webgpu' | 'wasm' = 'wasm';

interface WorkerMessage {
  id: string;
  type: 'warmup' | 'plan' | 'edit';
  prompt?: string;
}

// Compact one-shot prompt so Qwen2.5-0.5B responds 3x-5x faster with accurate flat JSON
const PLAN_SYSTEM_PROMPT = `Return ONLY compact JSON for a 2D animation shot. No markdown.
Keys: sceneEn (short English scene with people, uniform, pose, held items, place), ground (city|grass|hills|ocean|space|desert|floor), time (morning|day|evening|night), atmo (none|rain|snow|stars|sparkles|bubbles), callout (currency/stat text or ""), emotion (happy|sad|crying|angry|laughing|scared), style (cartoon|cinematic|anime|neon|vintage|storybook).
Example: {"sceneEn":"security guard standing beside booth outside office building","ground":"city","time":"day","atmo":"none","callout":"₹9,000 / महीना","emotion":"sad","style":"storybook"}`;

const EDIT_SYSTEM_PROMPT = `Return ONLY compact JSON edit command. No markdown.
Keys: cmd (short English edit), time (keep|morning|day|evening|night), atmo (keep|none|rain|snow|stars|sparkles), callout (new number/text or "").
Example: {"cmd":"make it night with light rain","time":"night","atmo":"rain","callout":"₹15,000 / महीना"}`;

async function detectDevice(): Promise<'webgpu' | 'wasm'> {
  try {
    const nav = self.navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } };
    if (nav?.gpu) {
      const adapter = await nav.gpu.requestAdapter();
      if (adapter) return 'webgpu';
    }
  } catch {
    // Fallback to WASM CPU
  }
  return 'wasm';
}

async function getGenerator(requestId: string): Promise<TextGenerationPipeline> {
  if (!generatorPromise) {
    generatorPromise = (async () => {
      activeDevice = await detectDevice();
      self.postMessage({
        id: requestId,
        type: 'status',
        status: 'loading',
        device: activeDevice,
        progress: 2,
      });

      const progressCallback = (info: { status?: string; progress?: number }) => {
        if (typeof info?.progress === 'number') {
          self.postMessage({
            id: requestId,
            type: 'progress',
            progress: Math.max(2, Math.min(99, Math.round(info.progress))),
            device: activeDevice,
          });
        }
      };

      try {
        const pipe = await pipeline('text-generation', MODEL_ID, {
          dtype: activeDevice === 'webgpu' ? 'q4f16' : 'q4',
          device: activeDevice,
          progress_callback: progressCallback,
        });
        return pipe as unknown as TextGenerationPipeline;
      } catch {
        activeDevice = 'wasm';
        const pipe = await pipeline('text-generation', MODEL_ID, {
          dtype: 'q4',
          device: 'wasm',
          progress_callback: progressCallback,
        });
        return pipe as unknown as TextGenerationPipeline;
      }
    })().catch((err) => {
      generatorPromise = null;
      throw err;
    });
  }
  return generatorPromise;
}

function extractTextFromOutput(output: unknown): string {
  const arr = Array.isArray(output) ? output : [output];
  const first = arr[0] as { generated_text?: unknown } | undefined;
  const gen = first?.generated_text;
  if (Array.isArray(gen)) {
    const last = gen[gen.length - 1] as { content?: string } | undefined;
    return typeof last?.content === 'string' ? last.content : '';
  }
  if (typeof gen === 'string') return gen;
  return '';
}

self.onmessage = async (event: MessageEvent<WorkerMessage>) => {
  const { id, type, prompt = '' } = event.data || {};
  if (!id || !type) return;

  try {
    const generator = await getGenerator(id);

    if (type === 'warmup') {
      self.postMessage({ id, type: 'result', data: { ready: true, device: activeDevice } });
      return;
    }

    self.postMessage({ id, type: 'status', status: 'generating', device: activeDevice, progress: 100 });

    const messages = [
      { role: 'system', content: type === 'edit' ? EDIT_SYSTEM_PROMPT : PLAN_SYSTEM_PROMPT },
      { role: 'user', content: prompt.slice(0, 280) },
    ];

    const output = await generator(messages, {
      max_new_tokens: type === 'edit' ? 75 : 150,
      do_sample: false,
      return_full_text: false,
      use_cache: true,
    });

    const text = extractTextFromOutput(output);
    self.postMessage({ id, type: 'result', data: { text, device: activeDevice } });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Browser AI failed to run.';
    self.postMessage({ id, type: 'error', error: msg });
  }
};

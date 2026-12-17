import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { BookOpen, Download, Trash2, X } from 'lucide-react';
import {
  clearLearningExamples,
  exportLearningExamples,
  type LearningCategory,
  type LearningExample,
} from '../engine/learningEngine';

interface LearningPanelProps {
  isOpen: boolean;
  examples: LearningExample[];
  currentPrompt: string;
  onClose: () => void;
  onSave: (entry: Omit<LearningExample, 'id' | 'createdAt'>) => void;
  onClear: () => void;
}

const CATEGORY_LABELS: Record<LearningCategory, string> = {
  'missing-character': 'Character missing',
  'missing-object': 'Object missing',
  'wrong-action': 'Wrong action',
  'wrong-position': 'Wrong position / layout',
  timing: 'Timing / sequence',
  style: 'Visual style',
  other: 'Other issue',
};

export function LearningPanel({
  isOpen, examples, currentPrompt, onClose, onSave, onClear,
}: LearningPanelProps) {
  const [prompt, setPrompt] = useState(currentPrompt);
  const [category, setCategory] = useState<LearningCategory>('wrong-action');
  const [problem, setProblem] = useState('');
  const [expected, setExpected] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (isOpen) setPrompt(currentPrompt);
  }, [isOpen, currentPrompt]);

  const stats = useMemo(() => examples.reduce<Record<string, number>>((acc, item) => {
    acc[item.category] = (acc[item.category] || 0) + 1;
    return acc;
  }, {}), [examples]);

  if (!isOpen) return null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!prompt.trim() || !problem.trim() || !expected.trim()) return;
    onSave({ prompt: prompt.trim(), category, problem: problem.trim(), expected: expected.trim() });
    setProblem('');
    setExpected('');
    setNotice('Correction saved in this browser. It will be used as learning data for future improvements.');
  };

  const download = () => {
    const blob = new Blob([exportLearningExamples(examples)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'motionframe-learning-data.json';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Learning memory">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-[#151923] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-[#FF856B]" />
            <div>
              <h2 className="font-semibold text-white">Learning Memory</h2>
              <p className="text-xs text-slate-400">Teach MotionFrame what went wrong and what you expected.</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white" aria-label="Close learning panel"><X className="h-4 w-4" /></button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          <div className="rounded-lg bg-[#0B0D12] p-3"><div className="text-xl font-semibold text-white">{examples.length}</div><div className="text-xs text-slate-400">Saved corrections</div></div>
          <div className="rounded-lg bg-[#0B0D12] p-3"><div className="text-xl font-semibold text-white">{Object.keys(stats).length}</div><div className="text-xs text-slate-400">Issue types</div></div>
          <div className="col-span-2 rounded-lg bg-[#0B0D12] p-3 sm:col-span-1"><div className="text-xl font-semibold text-white">100</div><div className="text-xs text-slate-400">Local history limit</div></div>
        </div>

        <form onSubmit={submit} className="space-y-3 rounded-xl border border-white/8 bg-[#10131B] p-4">
          <label className="block text-xs font-medium text-slate-300">Prompt that produced the problem</label>
          <textarea value={prompt} onChange={e => setPrompt(e.target.value)} rows={2} className="w-full rounded-lg border border-white/10 bg-[#0B0D12] p-2.5 text-sm text-white outline-none focus:border-[#FF5A36]" placeholder="Paste the original prompt..." />
          <label className="block text-xs font-medium text-slate-300">What went wrong?</label>
          <select value={category} onChange={e => setCategory(e.target.value as LearningCategory)} className="w-full rounded-lg border border-white/10 bg-[#0B0D12] p-2.5 text-sm text-white">
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <textarea value={problem} onChange={e => setProblem(e.target.value)} rows={2} className="w-full rounded-lg border border-white/10 bg-[#0B0D12] p-2.5 text-sm text-white outline-none focus:border-[#FF5A36]" placeholder="Example: The boy did not appear in the video." />
          <label className="block text-xs font-medium text-slate-300">What should have happened?</label>
          <textarea value={expected} onChange={e => setExpected(e.target.value)} rows={2} className="w-full rounded-lg border border-white/10 bg-[#0B0D12] p-2.5 text-sm text-white outline-none focus:border-[#FF5A36]" placeholder="Example: Keep the boy visible and show him walking toward the mango tree." />
          {notice && <p className="text-xs text-emerald-300">{notice}</p>}
          <button type="submit" disabled={!prompt.trim() || !problem.trim() || !expected.trim()} className="w-full rounded-lg bg-[#FF5A36] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40">Save correction</button>
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">Recent learning examples</h3>
          <div className="flex gap-2">
            <button onClick={download} disabled={!examples.length} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 hover:bg-white/5 disabled:opacity-40"><Download className="h-3.5 w-3.5" /> Export data</button>
            <button onClick={() => { if (window.confirm('Delete all saved learning examples from this browser?')) { onClear(); setNotice('Learning examples cleared.'); } }} disabled={!examples.length} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/20 px-3 py-2 text-xs text-rose-300 hover:bg-rose-500/10 disabled:opacity-40"><Trash2 className="h-3.5 w-3.5" /> Clear</button>
          </div>
        </div>
        <div className="mt-2 space-y-2">
          {examples.slice(0, 5).map(item => (
            <div key={item.id} className="rounded-lg border border-white/8 bg-[#10131B] p-3">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-medium text-[#FF9A83]">{CATEGORY_LABELS[item.category]}</span><span className="text-[10px] text-slate-500">{new Date(item.createdAt).toLocaleDateString()}</span></div>
              <p className="text-xs text-slate-300">Prompt: {item.prompt}</p>
              <p className="mt-1 text-xs text-rose-300">Problem: {item.problem}</p>
              <p className="mt-1 text-xs text-emerald-300">Expected: {item.expected}</p>
            </div>
          ))}
          {!examples.length && <p className="rounded-lg border border-dashed border-white/10 p-4 text-center text-xs text-slate-500">No corrections saved yet. Add the first example above.</p>}
        </div>
        <p className="mt-4 text-[11px] leading-relaxed text-slate-500">Privacy: examples stay in this browser's local storage. They are not uploaded to a server or used to train a model yet. Export them to back them up or share them for the next engine improvement stage.</p>
      </div>
    </div>
  );
}

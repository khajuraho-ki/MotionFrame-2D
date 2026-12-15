import { Trash2, X } from 'lucide-react';
import type { AnimationScene, SavedProject } from '../types/animation';

interface TemplatesDrawerProps {
  isOpen: boolean;
  activeTab: 'templates' | 'saved';
  presets: AnimationScene[];
  savedProjects: SavedProject[];
  onClose: () => void;
  onSelectScene: (scene: AnimationScene) => void;
  onDeleteSaved: (id: string) => void;
}

export function TemplatesDrawer({
  isOpen,
  activeTab,
  presets,
  savedProjects,
  onClose,
  onSelectScene,
  onDeleteSaved,
}: TemplatesDrawerProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[82vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-white/10 bg-[#13161F] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="font-display text-base font-semibold text-white">
            {activeTab === 'templates' ? 'Starter 2D Animation Scenes' : 'Saved 2D Projects'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close library"
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-6">
          {activeTab === 'templates' ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onSelectScene({ ...preset, id: `scene_${Date.now()}`, updatedAt: Date.now() });
                    onClose();
                  }}
                  className="group flex flex-col justify-between rounded-lg border border-white/10 bg-[#0B0D12] p-4 text-left transition-colors hover:border-[#FF5A36]/60"
                >
                  <div>
                    <div
                      className="mb-3 h-24 w-full rounded-md border border-white/10"
                      style={{
                        background: `linear-gradient(to bottom, ${preset.environment.skyTop}, ${preset.environment.skyBottom})`,
                      }}
                    />
                    <div className="font-display text-sm font-semibold text-white group-hover:text-[#FF856B]">
                      {preset.title}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                      {preset.prompt}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center gap-2 text-xs text-slate-500 font-mono-tabular">
                    <span>{preset.duration}s</span>
                    <span aria-hidden="true">·</span>
                    <span>{preset.layers.length} layers</span>
                    <span aria-hidden="true">·</span>
                    <span>{preset.aspectRatio}</span>
                  </div>
                </button>
              ))}
            </div>
          ) : savedProjects.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-slate-300">No saved animations yet.</p>
              <p className="mt-1 text-xs text-slate-500">
                Any scene you generate or animate is automatically saved here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/8 rounded-lg border border-white/10 bg-[#0B0D12]">
              {savedProjects.map((proj) => (
                <div
                  key={proj.id}
                  className="flex items-center justify-between gap-4 px-4 py-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectScene(proj.scene);
                      onClose();
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="truncate text-sm font-medium text-white hover:text-[#FF856B]">
                      {proj.scene.title}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-slate-400">
                      {proj.scene.prompt}
                    </div>
                  </button>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs text-slate-500 font-mono-tabular">
                      {proj.scene.duration}s · {proj.scene.aspectRatio}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteSaved(proj.id)}
                      aria-label={`Delete ${proj.scene.title}`}
                      className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-white/5 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

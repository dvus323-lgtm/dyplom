import { Music2, Play, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { deleteGeneration, getHistory } from '../api';
import type { Generation } from '../types';
import { EMOTION_LABELS } from '../types';

interface Props {
  refreshKey: number;
  activeId: string | null;
  onSelect: (generation: Generation) => void;
}

export function HistoryGallery({ refreshKey, activeId, onSelect }: Props) {
  const [items, setItems] = useState<Generation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getHistory();
      setItems(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося завантажити історію');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const handleDelete = async (id: string) => {
    try {
      await deleteGeneration(id);
      setItems((prev) => prev.filter((g) => g.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не вдалося видалити');
    }
  };

  return (
    <section className="glass rounded-2xl p-6 md:p-8">
      <header className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Історія генерацій</h2>
        <span className="text-xs text-text-secondary">
          {items.length > 0 && `${items.length} ${items.length === 1 ? 'трек' : 'треків'}`}
        </span>
      </header>

      {error && (
        <p className="mb-3 text-sm text-warning">{error}</p>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-xl border border-border bg-background/40"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <Music2 size={42} className="text-text-secondary/60" />
          <p className="text-sm text-text-secondary">
            Ще немає генерацій. Створіть свою першу мелодію!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((g) => {
            const info = EMOTION_LABELS[g.emotion_profile.emotion_label] ?? {
              emoji: '🎵',
              label: g.emotion_profile.emotion_label,
            };
            const isActive = g.id === activeId;
            return (
              <div
                key={g.id}
                className={`group flex flex-col gap-3 rounded-xl border p-4 transition-all ${
                  isActive
                    ? 'border-accent bg-accent/10'
                    : 'border-border bg-background/40 hover:border-accent/50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl" aria-hidden>
                      {info.emoji}
                    </span>
                    <div>
                      <div className="text-sm font-semibold">{info.label}</div>
                      <div className="text-xs text-text-secondary">
                        {new Date(g.created_at).toLocaleString('uk-UA', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(g.id)}
                    className="rounded-md p-1.5 text-text-secondary opacity-0 transition-all hover:bg-warning/10 hover:text-warning group-hover:opacity-100"
                    aria-label="Видалити"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[10px] uppercase tracking-wider text-text-secondary">
                  <span className="rounded-full border border-border px-2 py-0.5">
                    {g.emotion_profile.key}
                  </span>
                  <span className="rounded-full border border-border px-2 py-0.5">
                    {g.emotion_profile.tempo_bpm} BPM
                  </span>
                  <span className="rounded-full border border-border px-2 py-0.5">
                    {g.emotion_profile.instrument}
                  </span>
                </div>

                {g.emotion_profile.mood_tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {g.emotion_profile.mood_tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-accent/10 px-2 py-0.5 text-[10px] text-accent-glow"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onSelect(g)}
                  className="mt-auto inline-flex items-center justify-center gap-2 rounded-lg border border-accent/40 bg-accent/10 px-3 py-1.5 text-xs font-medium text-accent-glow transition-colors hover:bg-accent/20"
                >
                  <Play size={12} fill="currentColor" />
                  Відтворити
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

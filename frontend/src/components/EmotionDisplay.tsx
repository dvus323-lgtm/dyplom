import {
  Activity,
  Clock,
  Gauge,
  Music,
  Music2,
  Tag,
} from 'lucide-react';
import type { EmotionProfile } from '../types';
import { DYNAMICS_LABELS, EMOTION_LABELS, INSTRUMENT_LABELS } from '../types';

interface Props {
  profile: EmotionProfile;
}

interface ParamCard {
  icon: typeof Music2;
  label: string;
  value: string;
}

export function EmotionDisplay({ profile }: Props) {
  const xPct = ((profile.valence + 1) / 2) * 100;
  const yPct = (1 - profile.arousal) * 100;
  const labelInfo = EMOTION_LABELS[profile.emotion_label] ?? {
    emoji: '🎵',
    label: profile.emotion_label,
  };

  const params: ParamCard[] = [
    { icon: Gauge, label: 'Темп', value: `${profile.tempo_bpm} BPM` },
    { icon: Music2, label: 'Тональність', value: profile.key },
    { icon: Clock, label: 'Розмір', value: profile.time_signature },
    {
      icon: Activity,
      label: 'Динаміка',
      value: DYNAMICS_LABELS[profile.dynamics] ?? profile.dynamics,
    },
    {
      icon: Music,
      label: 'Інструмент',
      value: INSTRUMENT_LABELS[profile.instrument] ?? profile.instrument,
    },
    {
      icon: Tag,
      label: 'Емоція',
      value: `${labelInfo.emoji} ${labelInfo.label}`,
    },
  ];

  return (
    <section className="glass animate-fade-up rounded-2xl p-6 md:p-8">
      <header className="mb-6 flex items-center gap-3">
        <span className="text-3xl" aria-hidden>
          {labelInfo.emoji}
        </span>
        <div>
          <h2 className="text-lg font-semibold">Емоційний профіль</h2>
          <p className="text-xs uppercase tracking-wider text-text-secondary">
            {labelInfo.label}
          </p>
        </div>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-border bg-background/60">
            <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 text-[10px] uppercase tracking-wider text-text-secondary/50">
              <div className="flex items-start justify-start p-2">Злість/Страх</div>
              <div className="flex items-start justify-end p-2">Радість/Збудження</div>
              <div className="flex items-end justify-start p-2">Смуток</div>
              <div className="flex items-end justify-end p-2">Спокій</div>
            </div>

            <div
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(108,99,255,0.10) 1px, transparent 1px), linear-gradient(to bottom, rgba(108,99,255,0.10) 1px, transparent 1px)',
                backgroundSize: '25% 25%',
              }}
            />

            <div className="absolute left-1/2 top-0 h-full w-px bg-border/80" />
            <div className="absolute top-1/2 left-0 h-px w-full bg-border/80" />

            <div
              className="absolute"
              style={{
                left: `${xPct}%`,
                top: `${yPct}%`,
                transform: 'translate(-50%, -50%)',
              }}
            >
              <div className="relative h-4 w-4">
                <span className="absolute inset-0 rounded-full bg-accent shadow-[0_0_18px_rgba(108,99,255,0.9)]" />
                <span className="absolute inset-0 rounded-full bg-accent animate-pulse-ring" />
              </div>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-text-secondary">
            <span>Валентність: {profile.valence.toFixed(2)}</span>
            <span className="text-right">Збудження: {profile.arousal.toFixed(2)}</span>
            <span>← Негативна / Позитивна →</span>
            <span className="text-right">↓ Спокій / Збудження ↑</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 self-start">
          {params.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.label}
                className="rounded-xl border border-border bg-background/40 p-3"
              >
                <div className="mb-1 flex items-center gap-2 text-xs uppercase tracking-wider text-text-secondary">
                  <Icon size={12} />
                  {p.label}
                </div>
                <div className="text-sm font-semibold">{p.value}</div>
              </div>
            );
          })}
        </div>
      </div>

      {profile.description && (
        <p className="mt-6 text-sm italic text-text-secondary">
          {profile.description}
        </p>
      )}

      {profile.mood_tags.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {profile.mood_tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs text-accent-glow"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

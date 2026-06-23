import { Music } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EmotionDisplay } from './components/EmotionDisplay';
import { HistoryGallery } from './components/HistoryGallery';
import { InputPanel } from './components/InputPanel';
import { MusicPlayer } from './components/MusicPlayer';
import { SheetMusic } from './components/SheetMusic';
import { useGenerate } from './hooks/useGenerate';

export default function App() {
  const { status, result, error, generate, reset, setResult } = useGenerate();
  const [historyKey, setHistoryKey] = useState(0);

  useEffect(() => {
    if (status === 'done' && result) {
      setHistoryKey((k) => k + 1);
    }
  }, [status, result]);

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8 flex items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/15 text-accent-glow shadow-lg shadow-accent/20">
          <Music size={22} />
        </span>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">MoodMelody</h1>
          <p className="text-sm text-text-secondary">Музика з ваших емоцій</p>
        </div>
      </header>

      <main className="flex flex-col gap-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <InputPanel
            status={status}
            error={error}
            onGenerate={generate}
            onReset={reset}
          />
          {result ? (
            <EmotionDisplay profile={result.emotion_profile} />
          ) : (
            <PlaceholderCard />
          )}
        </div>

        {result && (
          <>
            <MusicPlayer
              key={`player-${result.id}`}
              audioUrl={result.audio_url}
              durationSeconds={result.duration_seconds}
            />
            <SheetMusic
              key={`sheet-${result.id}`}
              abcNotation={result.abc_notation}
            />
          </>
        )}

        <HistoryGallery
          refreshKey={historyKey}
          activeId={result?.id ?? null}
          onSelect={(g) => {
            setResult(g);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      </main>

      <footer className="mt-10 border-t border-border/60 pt-4 text-center text-xs text-text-secondary">
        Дипломна робота · MoodMelody · {new Date().getFullYear()}
      </footer>
    </div>
  );
}

function PlaceholderCard() {
  return (
    <section className="glass flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-2xl p-8 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 text-accent-glow">
        <Music size={26} />
      </div>
      <h2 className="text-base font-semibold">Тут зʼявиться емоційний профіль</h2>
      <p className="max-w-xs text-sm text-text-secondary">
        Опишіть настрій, оберіть емоцію або завантажте фото — і MoodMelody зіграє вам мелодію.
      </p>
    </section>
  );
}

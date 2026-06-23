import { Download, Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import WaveSurfer from 'wavesurfer.js';

interface Props {
  audioUrl: string;
  durationSeconds: number;
}

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function MusicPlayer({ audioUrl, durationSeconds }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const wavesurferRef = useRef<WaveSurfer | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(durationSeconds);

  useEffect(() => {
    if (!containerRef.current) return;

    const ws = WaveSurfer.create({
      container: containerRef.current,
      waveColor: '#4B5563',
      progressColor: '#6C63FF',
      cursorColor: '#8B5CF6',
      barWidth: 2,
      barGap: 1,
      barRadius: 2,
      height: 90,
      normalize: true,
      url: audioUrl,
    });

    wavesurferRef.current = ws;
    setIsReady(false);
    setIsPlaying(false);
    setCurrentTime(0);

    ws.on('ready', () => {
      setIsReady(true);
      setDuration(ws.getDuration() || durationSeconds);
    });
    ws.on('play', () => setIsPlaying(true));
    ws.on('pause', () => setIsPlaying(false));
    ws.on('finish', () => setIsPlaying(false));
    ws.on('audioprocess', (t) => setCurrentTime(t));
    ws.on('seeking', (t) => setCurrentTime(t));

    return () => {
      ws.destroy();
      wavesurferRef.current = null;
    };
  }, [audioUrl, durationSeconds]);

  const togglePlay = () => {
    const ws = wavesurferRef.current;
    if (!ws || !isReady) return;
    ws.playPause();
  };

  return (
    <section className="glass animate-fade-up rounded-2xl p-6 md:p-8">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Аудіо</h2>
        <a
          href={audioUrl}
          download
          className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:border-accent/60 hover:text-text"
        >
          <Download size={14} />
          MP3
        </a>
      </div>

      <div className="relative rounded-xl border border-border bg-background/40 p-4">
        <div ref={containerRef} className={isReady ? '' : 'opacity-0'} />
        {!isReady && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="flex h-12 items-end gap-1.5">
              {[0, 1, 2, 3, 4].map((i) => (
                <span
                  key={i}
                  className="block w-1.5 origin-bottom rounded-full bg-accent"
                  style={{
                    height: '100%',
                    animation: 'eq-bar 0.9s ease-in-out infinite',
                    animationDelay: `${i * 0.1}s`,
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center gap-4">
        <button
          type="button"
          onClick={togglePlay}
          disabled={!isReady}
          className={`flex h-14 w-14 items-center justify-center rounded-full text-white transition-all ${
            isReady
              ? 'bg-accent shadow-lg shadow-accent/40 hover:bg-accent-glow'
              : 'cursor-not-allowed bg-border/50'
          }`}
          aria-label={isPlaying ? 'Пауза' : 'Грати'}
        >
          {isPlaying ? (
            <Pause size={22} fill="currentColor" />
          ) : (
            <Play size={22} fill="currentColor" className="translate-x-0.5" />
          )}
        </button>
        <div className="flex flex-col font-mono text-sm tabular-nums">
          <span className="text-text">
            {formatTime(currentTime)}
            <span className="text-text-secondary"> / {formatTime(duration)}</span>
          </span>
          <span className="text-xs text-text-secondary">
            {isReady ? 'Готово до відтворення' : 'Завантаження…'}
          </span>
        </div>
      </div>
    </section>
  );
}

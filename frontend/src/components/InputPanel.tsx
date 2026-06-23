import { useRef, useState } from 'react';
import { ImagePlus, Sparkles, Smile, X, Type } from 'lucide-react';
import type {
  GenerateRequest,
  GenerationStatus,
  InputMode,
} from '../types';
import { EMOTIONS } from '../types';
import { ProgressSteps } from './ProgressSteps';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface Props {
  status: GenerationStatus;
  error: string | null;
  onGenerate: (request: GenerateRequest) => void;
  onReset: () => void;
}

const TABS: Array<{ id: InputMode; label: string; icon: typeof Type }> = [
  { id: 'text', label: 'Текст', icon: Type },
  { id: 'emotion', label: 'Емоція', icon: Smile },
  { id: 'image', label: 'Фото', icon: ImagePlus },
];

const STATUS_HINT: Record<GenerationStatus, string> = {
  idle: 'Згенерувати мелодію',
  analyzing: 'Аналізуємо емоцію…',
  composing: 'Складаємо мелодію…',
  synthesizing: 'Синтезуємо звук…',
  done: 'Згенерувати ще',
  error: 'Спробувати знову',
};

function readImageAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',', 2)[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(reader.error ?? new Error('File read error'));
    reader.readAsDataURL(file);
  });
}

export function InputPanel({ status, error, onGenerate, onReset }: Props) {
  const [mode, setMode] = useState<InputMode>('text');
  const [text, setText] = useState('');
  const [emotion, setEmotion] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const busy =
    status === 'analyzing' ||
    status === 'composing' ||
    status === 'synthesizing';

  const handleFile = async (file: File) => {
    setImageError(null);
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setImageError('Підтримуються тільки JPG, PNG або WebP.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setImageError('Файл більший за 5 МБ.');
      return;
    }
    try {
      const base64 = await readImageAsBase64(file);
      setImagePreview(URL.createObjectURL(file));
      setImageBase64(base64);
    } catch {
      setImageError('Не вдалося прочитати файл.');
    }
  };

  const clearImage = () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImagePreview(null);
    setImageBase64(null);
    setImageError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const canSubmit = (() => {
    if (busy) return false;
    if (mode === 'text') return text.trim().length > 0;
    if (mode === 'emotion') return emotion !== null;
    if (mode === 'image') return imageBase64 !== null;
    return false;
  })();

  const submit = () => {
    if (!canSubmit) return;
    if (status === 'error') onReset();

    if (mode === 'text') onGenerate({ text: text.trim() });
    else if (mode === 'emotion' && emotion) onGenerate({ emotion });
    else if (mode === 'image' && imageBase64)
      onGenerate({ image_base64: imageBase64 });
  };

  return (
    <section className="glass rounded-2xl p-6 md:p-8">
      <div className="flex items-center gap-2 rounded-xl bg-background/60 p-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = tab.id === mode;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all ${
                active
                  ? 'bg-accent text-white shadow-lg shadow-accent/30'
                  : 'text-text-secondary hover:text-text'
              }`}
            >
              <Icon size={16} />
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="mt-6 min-h-[180px]">
        {mode === 'text' && (
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Опишіть свій настрій або почуття… наприклад: «Сьогодні вранці йде дощ і я почуваюся меланхолійно»"
            rows={5}
            className="w-full resize-none rounded-xl border border-border bg-background/60 p-4 text-text placeholder:text-text-secondary/60 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
            disabled={busy}
          />
        )}

        {mode === 'emotion' && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {EMOTIONS.map((e) => {
              const active = emotion === e.key;
              return (
                <button
                  key={e.key}
                  type="button"
                  onClick={() => setEmotion(e.key)}
                  disabled={busy}
                  className={`flex flex-col items-center gap-2 rounded-xl border p-4 transition-all ${
                    active
                      ? 'border-accent bg-accent/10 shadow-lg shadow-accent/30'
                      : 'border-border bg-background/40 hover:border-accent/50'
                  }`}
                >
                  <span className="text-3xl" aria-hidden>
                    {e.emoji}
                  </span>
                  <span className="text-sm font-medium">{e.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {mode === 'image' && (
          <div className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_IMAGE_TYPES.join(',')}
              hidden
              onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
            />
            {!imagePreview ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) handleFile(file);
                }}
                className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-10 text-center transition-all ${
                  isDragging
                    ? 'border-accent bg-accent/10'
                    : 'border-border bg-background/40 hover:border-accent/40'
                }`}
              >
                <ImagePlus size={32} className="text-text-secondary" />
                <p className="font-medium">Перетягни фото або клацни</p>
                <p className="text-xs text-text-secondary">
                  JPG, PNG, WebP — до 5 МБ
                </p>
              </div>
            ) : (
              <div className="relative inline-block">
                <img
                  src={imagePreview}
                  alt="Превʼю"
                  className="max-h-[200px] rounded-xl border border-border"
                />
                <button
                  type="button"
                  onClick={clearImage}
                  className="absolute -right-2 -top-2 rounded-full bg-card p-1.5 text-text-secondary shadow ring-1 ring-border hover:text-text"
                  aria-label="Видалити фото"
                >
                  <X size={14} />
                </button>
              </div>
            )}
            {imageError && (
              <p className="text-sm text-warning">{imageError}</p>
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={submit}
        disabled={!canSubmit}
        className={`mt-6 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-base font-semibold transition-all ${
          canSubmit
            ? 'bg-accent text-white shadow-lg shadow-accent/40 hover:bg-accent-glow'
            : 'cursor-not-allowed bg-border/50 text-text-secondary'
        }`}
      >
        {busy ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
        ) : (
          <Sparkles size={18} />
        )}
        {STATUS_HINT[status]}
      </button>

      <ProgressSteps status={status} />

      {status === 'error' && error && (
        <div className="mt-4 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm text-warning">
          <p className="font-medium">Помилка генерації</p>
          <p className="mt-1 text-warning/90">{error}</p>
          <button
            type="button"
            onClick={onReset}
            className="mt-3 rounded-lg border border-warning/60 px-3 py-1.5 text-xs font-medium text-warning hover:bg-warning/10"
          >
            Спробувати знову
          </button>
        </div>
      )}
    </section>
  );
}

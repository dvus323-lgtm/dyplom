export interface EmotionProfile {
  emotion_label: string;
  valence: number;
  arousal: number;
  description: string;
  tempo_bpm: number;
  key: string;
  time_signature: string;
  dynamics: string;
  instrument: string;
  mood_tags: string[];
}

export interface Generation {
  id: string;
  emotion_profile: EmotionProfile;
  abc_notation: string;
  audio_url: string;
  duration_seconds: number;
  created_at: string;
}

export interface GenerateRequest {
  text?: string;
  emotion?: string;
  image_base64?: string;
}

export type InputMode = 'text' | 'emotion' | 'image';

export type GenerationStatus =
  | 'idle'
  | 'analyzing'
  | 'composing'
  | 'synthesizing'
  | 'done'
  | 'error';

export const EMOTIONS: ReadonlyArray<{
  key: string;
  emoji: string;
  label: string;
}> = [
  { key: 'joy', emoji: '☀️', label: 'Радість' },
  { key: 'sadness', emoji: '🌧️', label: 'Смуток' },
  { key: 'anger', emoji: '🔥', label: 'Злість' },
  { key: 'fear', emoji: '🌑', label: 'Страх' },
  { key: 'calm', emoji: '🌿', label: 'Спокій' },
  { key: 'excitement', emoji: '⚡', label: 'Збудження' },
  { key: 'surprise', emoji: '✨', label: 'Подив' },
  { key: 'disgust', emoji: '🌀', label: 'Відраза' },
];

export const EMOTION_LABELS: Record<string, { emoji: string; label: string }> =
  Object.fromEntries(
    EMOTIONS.map(({ key, emoji, label }) => [key, { emoji, label }]),
  );

export const INSTRUMENT_LABELS: Record<string, string> = {
  piano: 'Фортепіано',
  violin: 'Скрипка',
  flute: 'Флейта',
  guitar: 'Гітара',
  cello: 'Віолончель',
};

export const DYNAMICS_LABELS: Record<string, string> = {
  pp: 'pianissimo (pp)',
  p: 'piano (p)',
  mp: 'mezzo-piano (mp)',
  mf: 'mezzo-forte (mf)',
  f: 'forte (f)',
  ff: 'fortissimo (ff)',
};

# Frontend Specification — MoodMelody

## Tech Stack

- **React 18** + **TypeScript** + **Vite**
- **Tailwind CSS** — utility-first styling
- **wavesurfer.js** — audio waveform visualization
- **abcjs** — render ABC notation as sheet music in the browser
- **axios** — HTTP client with typed responses
- **lucide-react** — icons

### package.json dependencies
```json
{
  "dependencies": {
    "react": "^18.3.0",
    "react-dom": "^18.3.0",
    "axios": "^1.7.0",
    "wavesurfer.js": "^7.7.0",
    "abcjs": "^6.4.0",
    "lucide-react": "^0.395.0"
  },
  "devDependencies": {
    "typescript": "^5.4.0",
    "vite": "^5.2.0",
    "@vitejs/plugin-react": "^4.3.0",
    "tailwindcss": "^3.4.0",
    "autoprefixer": "^10.4.0",
    "@types/react": "^18.3.0",
    "@types/react-dom": "^18.3.0"
  }
}
```

---

## Visual Design

### Color Palette (Tailwind custom config)
```js
// tailwind.config.js
colors: {
  background: '#0D0F14',
  surface: '#161923',
  card: '#1E2435',
  border: '#2A3347',
  accent: '#6C63FF',       // purple — primary brand
  'accent-glow': '#8B5CF6',
  success: '#10B981',
  warning: '#F59E0B',
  muted: '#6B7280',
  text: '#E8ECF4',
  'text-secondary': '#9AA3B5',
}
```

### Overall Aesthetic
Dark theme. Glassmorphism cards with subtle borders.
The main feel should be: professional music app, not a generic form.
Use subtle gradient backgrounds on cards. The waveform visualization and
sheet music renderer are the visual centerpieces — give them space.

---

## 1. types.ts

```typescript
export interface EmotionProfile {
  emotion_label: string;
  valence: number;           // -1.0 to 1.0
  arousal: number;           // 0.0 to 1.0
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
  | 'analyzing'      // LLM analyzing emotion
  | 'composing'      // LLM generating ABC
  | 'synthesizing'   // FluidSynth rendering audio
  | 'done'
  | 'error';
```

---

## 2. api.ts

```typescript
import axios from 'axios';
import type { Generation, GenerateRequest } from './types';

const api = axios.create({ baseURL: 'http://localhost:8000' });

export const generateMusic = (request: GenerateRequest): Promise<Generation> =>
  api.post<Generation>('/api/generate', request).then(r => r.data);

export const getHistory = (): Promise<Generation[]> =>
  api.get<Generation[]>('/api/history').then(r => r.data);

export const deleteGeneration = (id: string): Promise<void> =>
  api.delete(`/api/history/${id}`).then(() => undefined);
```

---

## 3. hooks/useGenerate.ts

Central state machine for the generation flow.

```typescript
export function useGenerate() {
  const [status, setStatus] = useState<GenerationStatus>('idle');
  const [result, setResult] = useState<Generation | null>(null);
  const [error, setError] = useState<string | null>(null);

  const generate = async (request: GenerateRequest) => {
    setStatus('analyzing');
    setError(null);
    setResult(null);

    try {
      // Simulate status progression for UX
      // Real status comes from response time
      const statusTimer = setTimeout(() => setStatus('composing'), 1500);
      const statusTimer2 = setTimeout(() => setStatus('synthesizing'), 3000);

      const generation = await generateMusic(request);

      clearTimeout(statusTimer);
      clearTimeout(statusTimer2);
      setResult(generation);
      setStatus('done');
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Generation failed');
    }
  };

  const reset = () => {
    setStatus('idle');
    setResult(null);
    setError(null);
  };

  return { status, result, error, generate, reset };
}
```

---

## 4. components/InputPanel.tsx

### Layout
Three tabs at the top: "Текст" | "Емоція" | "Фото"
Active tab shows its input form. Generate button at the bottom.

### Text Tab
Large textarea (min 4 rows), placeholder:
`"Опишіть свій настрій або почуття... наприклад: 'Сьогодні вранці йде дощ і я почуваюся меланхолійно'"`

### Emotion Tab
Grid of 8 emotion buttons with emoji and Ukrainian labels:

| Emotion key | Emoji | Label |
|-------------|-------|-------|
| joy         | ☀️    | Радість |
| sadness     | 🌧️   | Смуток |
| anger       | 🔥    | Злість |
| fear        | 🌑    | Страх |
| calm        | 🌿    | Спокій |
| excitement  | ⚡    | Збудження |
| surprise    | ✨    | Подив |
| disgust     | 🌀    | Відраза |

Selected emotion gets accent border + glow. Only one can be selected at a time.

### Image Tab
Drag-and-drop zone + click-to-upload.
Show image preview after upload (max 200px height).
Convert to base64 on the client before sending.
Accept: `image/jpeg, image/png, image/webp` only.
Max size: 5MB. Show error if exceeded.

### Generate Button
Full-width, accent background.
Shows loading spinner + status text when `status !== 'idle'`:
- 'analyzing' → "Аналізуємо емоцію..."
- 'composing' → "Складаємо мелодію..."
- 'synthesizing' → "Синтезуємо звук..."

Disable button when status is not 'idle'.

---

## 5. components/EmotionDisplay.tsx

### Purpose
Shows how the system understood the emotion. This is the "explainability" component
that gives academic credibility to the project.

### Layout (two columns)

**Left column — Valence/Arousal grid:**

A 2D scatter plot (pure CSS/SVG, no library needed):
- X-axis: Valence (-1 to +1), labeled "Негативна ← → Позитивна"
- Y-axis: Arousal (0 to 1), labeled "Спокійна ↑ Збуджена"
- Four quadrants with light labels: "Злість/Страх" | "Радість/Збудження" / "Смуток/Депресія" | "Спокій/Задоволення"
- Animated dot at the detected (valence, arousal) position with pulse ring
- Background: subtle grid lines

**Right column — Musical Parameters:**

Two-column grid of parameter cards:

```
┌─────────────┐ ┌─────────────┐
│ Темп        │ │ Тональність │
│ 120 BPM     │ │ A мінор     │
└─────────────┘ └─────────────┘
┌─────────────┐ ┌─────────────┐
│ Розмір      │ │ Динаміка    │
│ 4/4         │ │ piano (p)   │
└─────────────┘ └─────────────┘
┌─────────────┐ ┌─────────────┐
│ Інструмент  │ │ Настрій     │
│ Скрипка     │ │ меланхолія  │
└─────────────┘ └─────────────┘
```

Below parameters: `emotion_profile.description` in italic gray text.

### Mood Tags
Row of pill badges below, each with accent background.

---

## 6. components/MusicPlayer.tsx

### Purpose
Audio player with waveform visualization. The visual centerpiece of the app.

### Waveform Setup (wavesurfer.js v7)

```typescript
import WaveSurfer from 'wavesurfer.js';

// Init in useEffect after audio_url is available
const ws = WaveSurfer.create({
  container: waveformRef.current,
  waveColor: '#4B5563',
  progressColor: '#6C63FF',
  cursorColor: '#8B5CF6',
  barWidth: 2,
  barGap: 1,
  barRadius: 2,
  height: 80,
  normalize: true,
  url: `http://localhost:8000${audio_url}`,
});
```

### Controls
- Play/Pause button (large, centered, accent colored)
- Current time / total duration display
- Download button — `<a href={fullAudioUrl} download>` with MP3 icon

### Loading State
While wavesurfer is loading the audio, show animated equalizer bars
(three bars animating up/down with CSS keyframes).

---

## 7. components/SheetMusic.tsx

### Purpose
Render the ABC notation as visual sheet music using abcjs.

### Implementation

```typescript
import abcjs from 'abcjs';

useEffect(() => {
  if (!containerRef.current || !abc_notation) return;

  abcjs.renderAbc(containerRef.current, abc_notation, {
    responsive: 'resize',
    staffwidth: containerRef.current.offsetWidth - 40,
    scale: 1.2,
    paddingtop: 10,
    paddingbottom: 10,
    paddingright: 20,
    paddingleft: 20,
    add_classes: true,
    jsPrint: false,
  });
}, [abc_notation]);
```

Apply CSS to make abcjs output match dark theme:
```css
.abcjs-container svg {
  fill: #E8ECF4;
  stroke: #E8ECF4;
}
```

Below the sheet music, show the raw ABC text in a collapsible `<details>` element
with monospace font — this is useful for the diploma demo.

---

## 8. components/HistoryGallery.tsx

### Purpose
Shows the last 20 generated pieces. Loads on mount via `getHistory()`.

### Layout
Horizontal scrollable row of cards (or a 3-column grid on wide screens).

### Each History Card
- Emotion emoji + label (large)
- Key + BPM badge row
- Mood tags (max 3 shown)
- "Відтворити" play button → clicking loads this generation into main player
- Delete button (trash icon) — calls `deleteGeneration(id)` then refetches

### Empty State
If no history: centered illustration (simple SVG music note) + text "Ще немає генерацій.
Створіть свою першу мелодію!"

---

## 9. App.tsx — Layout

```
┌──────────────────────────────────────────────────┐
│  🎵 MoodMelody          [subtle header/logo]      │
│  "Музика з ваших емоцій"                          │
├──────────────────────────────────────────────────┤
│                                                  │
│  ┌─────────────────┐  ┌─────────────────────┐   │
│  │   InputPanel    │  │   EmotionDisplay    │   │
│  │  (text/mood/img)│  │   (shown after gen) │   │
│  └─────────────────┘  └─────────────────────┘   │
│                                                  │
│  ┌───────────────────────────────────────────┐   │
│  │          MusicPlayer (waveform)           │   │
│  │          (shown after generation)         │   │
│  └───────────────────────────────────────────┘   │
│                                                  │
│  ┌───────────────────────────────────────────┐   │
│  │             SheetMusic (abcjs)            │   │
│  │          (shown after generation)         │   │
│  └───────────────────────────────────────────┘   │
│                                                  │
│  ┌───────────────────────────────────────────┐   │
│  │           HistoryGallery                  │   │
│  └───────────────────────────────────────────┘   │
└──────────────────────────────────────────────────┘
```

### Transitions
- EmotionDisplay, MusicPlayer, and SheetMusic slide in with fade+translate animation
  after generation completes (CSS transition, `opacity: 0 → 1`, `translateY(20px → 0)`)
- Use a single `result` state: when null → show only InputPanel; when set → show all sections
- Generation status shown as a progress indicator inside InputPanel (steps: Аналіз → Композиція → Синтез)

---

## 10. Loading / Status UX

### Progress Steps Component
Shown inside InputPanel while generating:

```
● Аналізуємо емоцію...     (step 1, animated dot)
○ Складаємо мелодію        (step 2, grey)
○ Синтезуємо звук          (step 3, grey)
```

Steps activate sequentially based on `status` state.
Each active step has a pulsing dot animation.

### Error State
Red card below InputPanel with error icon + message.
"Спробувати знову" button that calls `reset()`.

---

## 11. vite.config.ts

```typescript
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:8000',
      '/audio': 'http://localhost:8000',
    },
  },
});
```

With this proxy, all `/api` and `/audio` requests in development
go to the backend automatically — no CORS issues during dev.

Update `api.ts` to use relative URLs when proxy is configured:
```typescript
const api = axios.create({ baseURL: '' }); // empty = same origin via proxy
```

---

## 12. Responsive Behavior

- Mobile (< 768px): single column, InputPanel full width, components stack vertically
- Tablet (768px–1024px): InputPanel + EmotionDisplay side by side (50/50)
- Desktop (> 1024px): same as tablet but with more padding, max-width 1200px centered

Use Tailwind responsive prefixes: `md:grid-cols-2`, `lg:max-w-6xl`, etc.

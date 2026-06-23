# MoodMelody — як запустити проєкт

Веб-додаток, що генерує музику з тексту/настрою. Backend на Python (FastAPI + Gemini),
frontend на React (Vite).

## 1. Що треба встановити заздалегідь (Windows 10/11)

Тобі потрібні 4 програми: **Python**, **Node.js**, **FluidSynth**, **ffmpeg**.

### Найпростіший спосіб — через Chocolatey (рекомендовано)

Chocolatey ставить усе однією командою. Спочатку встанови сам Chocolatey:
відкрий **PowerShell від імені адміністратора** (правою кнопкою на «Пуск» →
*Windows PowerShell (адміністратор)*) і встав:

```powershell
Set-ExecutionPolicy Bypass -Scope Process -Force; `
[System.Net.ServicePointManager]::SecurityProtocol = 3072; `
iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))
```

Потім, у тому ж вікні адміністратора, встанови всі залежності:

```powershell
choco install -y python nodejs fluidsynth ffmpeg
```

Після встановлення **закрий і відкрий термінал заново** (щоб оновився PATH).

### Перевірка, що все встановилось

Відкрий звичайний PowerShell або CMD і виконай по черзі:

```powershell
python --version        # має бути 3.11 або вище
node --version          # має бути 18 або вище
fluidsynth --version
ffmpeg -version
```

Якщо якась команда пише «не розпізнано» — перезапусти термінал, а якщо не
допомогло, перевстанови саме цю програму.

### Альтернатива без Chocolatey

Якщо Chocolatey не хочеться — постав вручну:
- **Python**: https://www.python.org/downloads/ — під час інсталяції обовʼязково
  постав галочку **«Add Python to PATH»**.
- **Node.js**: https://nodejs.org (версія LTS).
- **FluidSynth**: завантаж zip з https://github.com/FluidSynth/fluidsynth/releases,
  розпакуй і додай теку `bin` у системну змінну PATH.
- **ffmpeg**: https://www.gyan.dev/ffmpeg/builds/ (бери *release full*), розпакуй
  і так само додай теку `bin` у PATH.

> FluidSynth і ffmpeg — обовʼязкові, без них синтез аудіо не працюватиме.

## 2. API-ключ Gemini

1. Зайди на https://aistudio.google.com/apikey і створи безкоштовний ключ.
2. У теці `backend/` скопіюй файл `.env.example` у `.env` (у PowerShell):
   ```powershell
   copy backend\.env.example backend\.env
   ```
3. Відкрий `backend\.env` у Блокноті і встав свій ключ у рядок `GEMINI_API_KEY=...`.

## 3. Запуск backend (PowerShell)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

> Якщо `.venv\Scripts\activate` пише помилку про політику виконання скриптів,
> виконай один раз: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` і повтори.

Backend підніметься на http://localhost:8000

## 4. Запуск frontend (у новому вікні терміналу)

```powershell
cd frontend
npm install
npm run dev
```

Відкрий у браузері: http://localhost:5173

## Перевірка, що все працює

Введи будь-яке слово (наприклад «joy»), натисни генерацію — за кілька секунд має
зʼявитися музика, нотний запис і програвач.

## Можливі проблеми

- **`fluidsynth executable not found`** — не встановлений FluidSynth (див. крок 1).
- **`Failed to encode MP3 (is ffmpeg installed?)`** — не встановлений ffmpeg.
- **Помилка про `GEMINI_API_KEY`** — не створив `backend/.env` або не вставив ключ (крок 2).
- **Файл `soundfonts/GeneralUser.sf2` відсутній** — це звуковий банк (~32 МБ), він має бути
  в архіві. Якщо його немає, завантаж GeneralUser GS і поклади в теку `soundfonts/`.

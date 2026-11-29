# MCQ Quiz

A clean, responsive Next.js + shadcn/ui web app for practicing subject-wise MCQs with interactive timers, Hardcore sudden-death mode, saved progress resume, streak celebrations, global Dreamlo leaderboards, and focus-lock proctoring.

- **Live Site (GitHub Pages):** [shadowamitendu.github.io/Quiz](https://shadowamitendu.github.io/Quiz/)

## Features

- **Subject & Topic Browser:** Loads subjects and modules from `public/quiz/manifest.json` (regenerated cleanly with `python generate_manifest.py`).
- **Simple shadcn/ui Interface:** Built on Tailwind CSS + Radix UI primitives (`Card`, `Button`, `Dialog`, `Progress`, `Select`, `Alert`, `Badge`) with light/dark theme toggle.
- **3 Quiz Modes + Question Limits:** Practice (untimed), Timed (`15s` / `30s` / `60s`), and Hardcore (`15s` sudden death), plus customizable question counts (`All`, `10`, `25`, `50`, `100`, `Custom`) and `localStorage` progress resume.
- **Focus-Lock Auto-Submit:** Clicking outside the quiz surface, switching tabs/minimizing, or losing window focus automatically submits the active quiz and opens the results summary.
- **Keyboard Shortcuts & Code Formatting:** `1–4` to answer, `S` to skip, `Space`/`Enter` for next question, and safe formatted inline/block code rendering.
- **Global Leaderboards:** Submit scores per topic & mode and explore rankings across subjects.

## Local Development

```bash
npm install
npm run dev
# http://localhost:3000
```

### Static Export (GitHub Pages)

```bash
NEXT_PUBLIC_BASE_PATH="/Quiz" npm run build
# Output written to ./out
```

Deployment runs automatically on push to `main` via [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml).

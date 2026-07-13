# Vidya ✨ — your AI study companion

Turn any PDF, web link, or YouTube video into clean study notes, flashcards,
quizzes, and a chat tutor that answers from **your own** material. Built for
students (CBSE & Kerala board content included), works great on phone and
desktop.

> _Vidya_ (विद्या) is Sanskrit for "knowledge."

![Next.js](https://img.shields.io/badge/Next.js-16-black)
![Supabase](https://img.shields.io/badge/Supabase-auth%20%2B%20db%20%2B%20storage-3ecf8e)
![Gemini](https://img.shields.io/badge/Google-Gemini-4285F4)
![License](https://img.shields.io/badge/license-MIT-blue)

## Features

- **📄 Upload anything** — PDFs, article links, even YouTube videos (reads the transcript).
- **📝 AI notes** — clean, structured Markdown notes with key terms bolded.
- **🃏 Flashcards** — one click builds a deck of flip-cards; keyboard-navigable.
- **🎯 Quizzes** — multiple-choice with instant feedback, explanations, and a score.
- **💬 AI chat tutor** — answers grounded in the material you uploaded to that subject.
- **🔊 Read-aloud voice** — notes and answers spoken by a natural AI voice.
- **🧑‍🏫 Whiteboard mode** — full-screen narrated lesson that walks through your notes.
- **📚 Textbook library** — one-click import of official NCERT / Kerala SCERT chapters and CBSE sample papers.
- **🍅 Study timer** — built-in Pomodoro + stopwatch.
- **📅 Spaced repetition** — reviews scheduled at 1/3/7/14/30/60-day intervals with reminders.
- **🔥 Study streak** — tracks consecutive days of studying.
- Dark cosmic theme with an animated video background.

## Tech stack

- **[Next.js](https://nextjs.org) 16** (App Router) + **React 19** + **TypeScript**
- **[Tailwind CSS](https://tailwindcss.com) 4**
- **[Supabase](https://supabase.com)** — authentication, Postgres database, file storage
- **[Google Gemini](https://ai.google.dev)** — all AI features, called only from server routes
- **[unpdf](https://github.com/unjs/unpdf)** for PDF text extraction, **[cheerio](https://cheerio.js.org)** for link extraction

All AI calls run in server-side API routes (`app/api/*`) so the Gemini key is
**never** shipped to the browser. Row Level Security ensures every user sees
only their own data.

## Getting started

### 1. Prerequisites

- [Node.js](https://nodejs.org) 20+ and npm
- A free [Supabase](https://supabase.com) project
- A free [Google Gemini API key](https://aistudio.google.com/app/apikey)

### 2. Install

```bash
git clone https://github.com/YOUR-USERNAME/vidya.git
cd vidya
npm install
```

### 3. Set up Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. In the **SQL Editor**, run [`supabase/schema.sql`](supabase/schema.sql) (creates all tables, security rules, and the storage bucket).
3. Then run [`supabase/migration-2-reviews.sql`](supabase/migration-2-reviews.sql) (adds spaced repetition).
4. *(Optional, easier testing)* Authentication → Providers → Email → turn **off** "Confirm email".

### 4. Configure environment variables

```bash
cp .env.example .env.local
```

Fill in `.env.local`:

| Variable | Where to find it |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API → anon/publishable key |
| `GEMINI_API_KEY` | [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey) |

> 🔒 `.env.local` is git-ignored. Never commit real keys.

### 5. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), create an account, add a
subject, and upload a PDF.

## Deploy

Works out of the box on [Vercel](https://vercel.com):

1. Push this repo to GitHub and import it in Vercel.
2. Add the three environment variables (from `.env.local`) in the Vercel project settings.
3. In Supabase → Authentication → URL Configuration, set the **Site URL** and add `https://your-app.vercel.app/**` to the redirect URLs.

## Notes

- The Gemini free tier has daily limits — heavy shared use may hit the cap until it resets.
- Scanned/image-only PDFs aren't supported (there's no text to extract). Use text-based PDFs.
- Textbook imports fetch from official government servers (NCERT / SCERT Kerala / CBSE), which are occasionally slow — the app retries automatically.

## License

[MIT](LICENSE) — free to use, modify, and share.

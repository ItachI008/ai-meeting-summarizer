# AI-Powered Meeting Notes Summarizer & Sharer

A minimal full-stack app that lets you upload a transcript, add a custom instruction, generate an AI summary, edit it, and email it to recipients.

## Tech Stack
- Frontend: plain HTML + vanilla JS (super basic per the brief)
- Backend: Node.js + Express
- AI Provider: Groq (OpenAI-compatible) or OpenAI; falls back to naive summarizer if no key
- Email: Resend API (recommended) or SMTP (Mailtrap/Gmail via SMTP)

## Quickstart
```bash
# Backend
cd server
npm install
cp .env.example .env  # add your keys
npm run dev    # starts http://localhost:8080

# Frontend
# Open web/index.html in a simple static server (e.g., VSCode Live Server).
```

## Deploy
- **Server:** Render, Railway, Fly.io, or Heroku. Add env vars and expose port 8080.
- **Web:** Vercel/Netlify as a static site; set API base to your server URL (or place behind the same origin via reverse proxy).

## Notes
- The `/api/summarize` endpoint accepts either multipart file (`transcriptFile`) or JSON text (`transcriptText`). It tries GROQ first if `GROQ_API_KEY` is set, then OpenAI, otherwise uses a naive on-server summarizer so the demo still works.
- The generated summary is editable on the page before sending.

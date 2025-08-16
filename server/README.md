# AI Meeting Summarizer — Server

## Endpoints
- `GET /api/health` – healthcheck
- `POST /api/summarize` – multipart/form-data (fields: `instruction`, optional `transcriptFile`) or JSON (`instruction`, `transcriptText`). Returns `{ summary }` (markdown).
- `POST /api/send-email` – JSON: `{ to: string|string[], subject: string, body: string(html) }`

## Run locally
```bash
cd server
npm install
cp .env.example .env   # fill keys
npm run dev
```

The server listens on `http://localhost:8080` by default.

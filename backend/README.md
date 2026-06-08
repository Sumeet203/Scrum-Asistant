# Scrum Summarizer Backend

Node.js + Express API that turns a meeting transcript into a structured sprint summary using Google Gemini via LangChain (`@langchain/google-genai`).

## Setup

```bash
cd backend
npm install
cp .env.example .env   # on Windows PowerShell: Copy-Item .env.example .env
```

Edit `.env` and set your Gemini key (get one free at https://aistudio.google.com/app/apikey):

```
GEMINI_API_KEY=your-gemini-key
PORT=3000
GEMINI_MODEL=gemini-2.5-flash-lite
```

## Run

```bash
npm start      # production
npm run dev    # auto-restart on file changes (Node 18+)
```

Server starts on `http://localhost:3000`.

## Endpoints

| Method | Path                 | Description                                  |
| ------ | -------------------- | -------------------------------------------- |
| GET    | `/health`            | Health check.                                |
| POST   | `/api/summarize`     | Body `{ transcript, title? }` -> sprint JSON.|
| GET    | `/api/sessions`      | List saved summaries (id, title, overview).  |
| GET    | `/api/sessions/:id`  | Full saved session (transcript + summary).   |

### Example

```bash
curl -X POST http://localhost:3000/api/summarize \
  -H "Content-Type: application/json" \
  -d '{"title":"Daily Standup","transcript":"Alice finished the login page. Bob is working on the payments API but is blocked on the staging database. We need to deploy the search feature today."}'
```

### Summary shape

```json
{
  "overview": "string",
  "inProgress": [{ "task": "", "owner": "" }],
  "completed": [{ "task": "", "owner": "" }],
  "toDo": [{ "task": "", "owner": "" }],
  "goingLive": [{ "task": "", "owner": "" }],
  "blockers": [{ "issue": "", "owner": "" }],
  "actionItems": ["string"]
}
```

## Storage

Sessions are appended to `data/sessions.json` (created on first save, git-ignored). Delete the file to reset history.

# Scrum Meeting Summarizer

A Chrome extension + Node backend that listens to your scrum/standup meeting, transcribes it live in the browser, and generates a structured **sprint summary dashboard**: what's in progress, what's completed, what still needs doing, what's going live, and any blockers.

```
Meeting audio -> Web Speech API (live transcript) -> Node backend -> Gemini (LangChain) -> Sprint dashboard
```

## Project layout

```
Scrum/
  backend/      Node.js + Express API (transcript -> Gemini via LangChain -> sprint JSON, history store)
  extension/    Chrome MV3 extension (capture, live transcript, dashboard, history)
```

## Quick start

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
# edit .env and add your GEMINI_API_KEY (free key: https://aistudio.google.com/app/apikey)
npm start
```

Leave it running at `http://localhost:3000`. See [backend/README.md](backend/README.md) for details.

### 2. Extension

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select the `extension/` folder.
4. Click the extension's toolbar icon to open the **side panel**.

## How to use

1. Open the side panel and enter a meeting title (optional).
2. Click **Start Listening** and allow microphone access when prompted.
3. Speak / let the meeting play; the live transcript fills in.
4. Click **Stop Listening**, then **Generate Summary**.
5. View the structured dashboard in the **Dashboard** tab; past meetings are saved under **History**.

If your backend runs somewhere other than `http://localhost:3000`, set the URL via the gear icon in the side panel.

## Audio capture: what works today

The extension transcribes with the browser's free **Web Speech API**, which listens to your **microphone**:

- In-room standups: the mic picks up everyone in the room. Works great.
- Remote calls (Zoom / Google Meet): works when the meeting audio plays through your **speakers** (so the mic can hear it). If everyone wears headphones, only your own voice is captured.

### Why not capture the meeting tab directly?

The Web Speech API can only transcribe the microphone; it cannot transcribe a captured tab `MediaStream`. The `tabCapture` permission is included so the audio stream can be grabbed, but turning that stream into text reliably requires a server-side speech-to-text engine.

### Phase 2 upgrade (server-side STT)

For accurate multi-speaker remote transcription:

1. Use `chrome.tabCapture.getMediaStreamId` in the side panel to capture the meeting tab's audio.
2. Stream/upload that audio to a new backend endpoint (e.g. `POST /api/transcribe`).
3. Run a speech-to-text model on the server (e.g. Google Cloud Speech-to-Text or OpenAI Whisper) and feed the resulting transcript into the existing `/api/summarize` flow.

The current architecture (extension produces a transcript -> backend summarizes) is designed so this swap only adds a transcription step without changing the summary/dashboard code.

## Requirements

- Google Chrome (Web Speech API + MV3 side panel).
- Node.js 18+ (for the backend's built-in `fetch`).
- A Google Gemini API key (free tier available at https://aistudio.google.com/app/apikey).

## Notes / limitations

- Web Speech API needs an internet connection and is Chrome-specific.
- Transcription accuracy depends on microphone quality and background noise.
- The Gemini key lives only on the backend and is never shipped in the extension.

import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import summarizeRouter from './routes/summarize.js';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'scrum-meeting-summarizer', time: new Date().toISOString() });
});

app.use('/api', summarizeRouter);

app.use((err, _req, res, _next) => {
  console.error('[error]', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Scrum summarizer backend listening on http://localhost:${PORT}`);
  if (!process.env.GEMINI_API_KEY) {
    console.warn('WARNING: GEMINI_API_KEY is not set. Summarization requests will fail until you add it to .env');
  }
});

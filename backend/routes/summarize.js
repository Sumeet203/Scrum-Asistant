import { Router } from 'express';

import { summarizeTranscript } from '../services/llm.js';
import { saveSession, listSessions, getSession } from '../services/store.js';

const router = Router();

router.post('/summarize', async (req, res, next) => {
  try {
    const { transcript, title } = req.body || {};
    if (!transcript || typeof transcript !== 'string' || transcript.trim().length < 10) {
      return res.status(400).json({ error: 'A non-empty transcript (at least 10 characters) is required.' });
    }

    const summary = await summarizeTranscript(transcript.trim(), title);
    const session = await saveSession({ title, transcript: transcript.trim(), summary });

    res.json({
      id: session.id,
      title: session.title,
      createdAt: session.createdAt,
      summary,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/sessions', async (_req, res, next) => {
  try {
    res.json(await listSessions());
  } catch (err) {
    next(err);
  }
});

router.get('/sessions/:id', async (req, res, next) => {
  try {
    const session = await getSession(req.params.id);
    if (!session) return res.status(404).json({ error: 'Session not found.' });
    res.json(session);
  } catch (err) {
    next(err);
  }
});

export default router;

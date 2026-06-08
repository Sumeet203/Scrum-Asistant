import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomUUID } from 'crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'sessions.json');

async function readAll() {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
}

async function writeAll(sessions) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(sessions, null, 2), 'utf-8');
}

export async function saveSession({ title, transcript, summary }) {
  const sessions = await readAll();
  const session = {
    id: randomUUID(),
    title: title || `Scrum ${new Date().toLocaleString()}`,
    createdAt: new Date().toISOString(),
    transcript,
    summary,
  };
  sessions.unshift(session);
  await writeAll(sessions);
  return session;
}

export async function listSessions() {
  const sessions = await readAll();
  return sessions.map(({ id, title, createdAt, summary }) => ({
    id,
    title,
    createdAt,
    overview: summary?.overview || '',
  }));
}

export async function getSession(id) {
  const sessions = await readAll();
  return sessions.find((s) => s.id === id) || null;
}

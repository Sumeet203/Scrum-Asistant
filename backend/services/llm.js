import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { z } from 'zod';

const taskSchema = z.object({
  task: z.string().describe('Short description of the task.'),
  owner: z.string().describe('Person responsible, or empty string if unknown.'),
});

const blockerSchema = z.object({
  issue: z.string().describe('Description of the blocker.'),
  owner: z.string().describe('Person affected/responsible, or empty string if unknown.'),
});

const summarySchema = z.object({
  overview: z.string().describe('A 1-3 sentence plain-text summary of the meeting.'),
  inProgress: z.array(taskSchema).describe('Tasks currently being worked on.'),
  completed: z.array(taskSchema).describe('Tasks that are finished/done.'),
  toDo: z.array(taskSchema).describe('Tasks that still need to be started.'),
  goingLive: z.array(taskSchema).describe('Tasks/features being released or deployed.'),
  blockers: z.array(blockerSchema).describe('Obstacles preventing progress.'),
  actionItems: z.array(z.string()).describe('Follow-up actions as plain strings.'),
});

const SYSTEM_PROMPT = `You are an assistant that turns a raw scrum/standup meeting transcript into a structured sprint summary.
The transcript may be noisy, contain filler words, or have speech-to-text errors. Infer intent sensibly.
Use "" for owner when the person is unknown. Do not invent tasks that were not mentioned.
If a category has nothing, return an empty array for it.`;

function buildUserPrompt(transcript, meetingTitle) {
  const title = meetingTitle ? `Meeting title: ${meetingTitle}\n\n` : '';
  return `${title}Transcript:\n"""\n${transcript}\n"""`;
}

function asTaskArray(value, ownerKey = 'owner') {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') {
        return ownerKey === 'owner' ? { task: item, owner: '' } : { issue: item, owner: '' };
      }
      if (item && typeof item === 'object') {
        if (ownerKey === 'owner') {
          return { task: String(item.task ?? item.title ?? '').trim(), owner: String(item.owner ?? '').trim() };
        }
        return { issue: String(item.issue ?? item.task ?? '').trim(), owner: String(item.owner ?? '').trim() };
      }
      return null;
    })
    .filter((item) => item && (item.task || item.issue));
}

function normalizeSummary(raw) {
  return {
    overview: typeof raw.overview === 'string' ? raw.overview.trim() : '',
    inProgress: asTaskArray(raw.inProgress),
    completed: asTaskArray(raw.completed),
    toDo: asTaskArray(raw.toDo),
    goingLive: asTaskArray(raw.goingLive),
    blockers: asTaskArray(raw.blockers, 'issue'),
    actionItems: Array.isArray(raw.actionItems)
      ? raw.actionItems.map((a) => String(a).trim()).filter(Boolean)
      : [],
  };
}

export async function summarizeTranscript(transcript, meetingTitle = '') {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured on the server.');
    err.status = 500;
    throw err;
  }

  const model = new ChatGoogleGenerativeAI({
    model: process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite',
    apiKey,
    temperature: 0.2,
  });

  const structuredModel = model.withStructuredOutput(summarySchema, { name: 'sprint_summary' });

  let result;
  try {
    result = await structuredModel.invoke([
      ['system', SYSTEM_PROMPT],
      ['human', buildUserPrompt(transcript, meetingTitle)],
    ]);
  } catch (err) {
    const wrapped = new Error(`Gemini request failed: ${err.message || err}`);
    wrapped.status = 502;
    throw wrapped;
  }

  return normalizeSummary(result);
}

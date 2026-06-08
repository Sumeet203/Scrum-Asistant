// Client for the Scrum Summarizer backend.

const DEFAULT_BASE_URL = 'http://localhost:3000';

export async function getBaseUrl() {
  try {
    const { backendUrl } = await chrome.storage.local.get('backendUrl');
    return backendUrl || DEFAULT_BASE_URL;
  } catch {
    return DEFAULT_BASE_URL;
  }
}

export async function setBaseUrl(url) {
  await chrome.storage.local.set({ backendUrl: url });
}

async function request(path, options = {}) {
  const base = await getBaseUrl();
  let response;
  try {
    response = await fetch(`${base}${path}`, options);
  } catch (err) {
    throw new Error(`Cannot reach backend at ${base}. Is the server running?`);
  }
  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text };
  }
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export function summarize(transcript, title) {
  return request('/api/summarize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transcript, title }),
  });
}

export function listSessions() {
  return request('/api/sessions');
}

export function getSession(id) {
  return request(`/api/sessions/${id}`);
}

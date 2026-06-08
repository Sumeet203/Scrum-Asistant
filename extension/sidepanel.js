import { Recognizer } from './lib/recognizer.js';
import { summarize, listSessions, getSession, getBaseUrl, setBaseUrl } from './lib/api.js';

const $ = (id) => document.getElementById(id);

const els = {
  recordBtn: $('recordBtn'),
  recordStatus: $('recordStatus'),
  transcript: $('transcript'),
  interim: $('interim'),
  clearBtn: $('clearBtn'),
  summarizeBtn: $('summarizeBtn'),
  meetingTitle: $('meetingTitle'),
  captureMsg: $('captureMsg'),
  dashboard: $('dashboard'),
  dashboardEmpty: $('dashboardEmpty'),
  dashTitle: $('dashTitle'),
  dashOverview: $('dashOverview'),
  dashDate: $('dashDate'),
  cards: $('cards'),
  historyList: $('historyList'),
  refreshHistory: $('refreshHistory'),
  settingsBtn: $('settingsBtn'),
  settingsPanel: $('settingsPanel'),
  backendUrl: $('backendUrl'),
  saveSettings: $('saveSettings'),
};

let finalTranscript = '';

const CARD_DEFS = [
  { key: 'inProgress', label: 'In Progress', color: '#3b82f6', field: 'task' },
  { key: 'completed', label: 'Completed', color: '#10b981', field: 'task' },
  { key: 'toDo', label: 'To Do', color: '#f59e0b', field: 'task' },
  { key: 'goingLive', label: 'Going Live', color: '#a855f7', field: 'task' },
  { key: 'blockers', label: 'Blockers', color: '#ef4444', field: 'issue' },
];

// ----- Transcript / recognition -----

const recognizer = new Recognizer({
  onFinal: (text) => {
    if (!text) return;
    finalTranscript += (finalTranscript ? ' ' : '') + text;
    els.transcript.textContent = finalTranscript;
    els.transcript.scrollTop = els.transcript.scrollHeight;
    els.interim.textContent = '';
    updateSummarizeState();
  },
  onInterim: (text) => {
    els.interim.textContent = text;
  },
  onStateChange: (listening) => setRecordingUI(listening),
  onError: (err) => showMessage(err.message, 'error'),
});

function setRecordingUI(listening) {
  if (listening) {
    els.recordBtn.textContent = 'Stop Listening';
    els.recordBtn.classList.add('recording');
    els.recordStatus.textContent = 'Listening...';
    els.recordStatus.className = 'status listening';
  } else {
    els.recordBtn.textContent = 'Start Listening';
    els.recordBtn.classList.remove('recording');
    els.recordStatus.textContent = 'Idle';
    els.recordStatus.className = 'status idle';
    els.interim.textContent = '';
  }
}

function updateSummarizeState() {
  els.summarizeBtn.disabled = finalTranscript.trim().length < 10;
}

async function toggleRecording() {
  if (!Recognizer.isSupported()) {
    showMessage('Web Speech API is not available in this browser. Use Chrome.', 'error');
    return;
  }
  if (recognizer.listening) {
    recognizer.stop();
    return;
  }
  // Prompt for microphone access up front so the panel can transcribe.
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
  } catch (err) {
    if (err.name === 'NotAllowedError' || err.name === 'SecurityError') {
      // The side panel cannot show the mic prompt; grant it from a normal tab once.
      chrome.tabs.create({ url: chrome.runtime.getURL('permission.html') });
      showMessage(
        'Opening a tab to enable the microphone. Click "Allow Microphone" there, then return and press Start Listening.',
        'info'
      );
      return;
    }
    const reason = {
      NotFoundError: 'No microphone was found. Plug one in or check your audio input device.',
      NotReadableError: 'The microphone is in use by another app. Close it and try again.',
    }[err.name] || `Microphone error: ${err.name || err.message || err}`;
    showMessage(reason, 'error');
    return;
  }
  clearMessage();
  recognizer.start();
}

// ----- Summarize -----

async function handleSummarize() {
  const transcript = finalTranscript.trim();
  if (transcript.length < 10) return;

  els.summarizeBtn.disabled = true;
  showMessage('Generating summary...', 'loading');

  try {
    const title = els.meetingTitle.value.trim();
    const result = await summarize(transcript, title);
    renderDashboard(result);
    switchTab('dashboard');
    showMessage('Summary ready. View it in the Dashboard tab.', 'info');
    loadHistory();
  } catch (err) {
    showMessage(err.message, 'error');
  } finally {
    updateSummarizeState();
  }
}

// ----- Dashboard rendering -----

function renderTaskList(items, field) {
  if (!items || items.length === 0) {
    return '<div class="empty">Nothing here.</div>';
  }
  const lis = items
    .map((item) => {
      const text = escapeHtml(item[field] || '');
      const owner = item.owner ? `<span class="owner">@${escapeHtml(item.owner)}</span>` : '';
      return `<li>${text}${owner}</li>`;
    })
    .join('');
  return `<ul>${lis}</ul>`;
}

function renderDashboard(result) {
  const summary = result.summary || result;
  els.dashTitle.textContent = result.title || 'Sprint Overview';
  els.dashOverview.textContent = summary.overview || 'No overview provided.';
  els.dashDate.textContent = result.createdAt
    ? new Date(result.createdAt).toLocaleString()
    : '';

  els.cards.innerHTML = CARD_DEFS.map((def) => {
    const items = summary[def.key] || [];
    return `
      <div class="card" style="display:flex">
        <div class="card-accent" style="background:${def.color}"></div>
        <div style="flex:1">
          <div class="card-head">
            <span>${def.label}</span>
            <span class="count">${items.length}</span>
          </div>
          ${renderTaskList(items, def.field)}
        </div>
      </div>`;
  }).join('');

  const actions = summary.actionItems || [];
  if (actions.length) {
    els.cards.innerHTML += `
      <div class="card" style="display:flex">
        <div class="card-accent" style="background:#64748b"></div>
        <div style="flex:1">
          <div class="card-head"><span>Action Items</span><span class="count">${actions.length}</span></div>
          <ul>${actions.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>
        </div>
      </div>`;
  }

  els.dashboardEmpty.classList.add('hidden');
  els.dashboard.classList.remove('hidden');
}

// ----- History -----

async function loadHistory() {
  try {
    const sessions = await listSessions();
    if (!sessions.length) {
      els.historyList.innerHTML = '<div class="empty-state">No saved meetings yet.</div>';
      return;
    }
    els.historyList.innerHTML = sessions
      .map(
        (s) => `
        <div class="history-item" data-id="${s.id}">
          <div class="title">${escapeHtml(s.title)}</div>
          <div class="overview">${escapeHtml(s.overview || 'No overview')}</div>
          <span class="muted">${new Date(s.createdAt).toLocaleString()}</span>
        </div>`
      )
      .join('');
    els.historyList.querySelectorAll('.history-item').forEach((el) => {
      el.addEventListener('click', () => openSession(el.dataset.id));
    });
  } catch (err) {
    els.historyList.innerHTML = `<div class="message error">${escapeHtml(err.message)}</div>`;
  }
}

async function openSession(id) {
  try {
    const session = await getSession(id);
    renderDashboard(session);
    switchTab('dashboard');
  } catch (err) {
    showMessage(err.message, 'error');
  }
}

// ----- Tabs / UI helpers -----

function switchTab(name) {
  document.querySelectorAll('.tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.tab === name);
  });
  document.querySelectorAll('.tab-panel').forEach((p) => {
    p.classList.toggle('active', p.id === `tab-${name}`);
  });
  if (name === 'history') loadHistory();
}

function showMessage(text, type) {
  els.captureMsg.textContent = text;
  els.captureMsg.className = `message ${type}`;
  els.captureMsg.classList.remove('hidden');
}

function clearMessage() {
  els.captureMsg.classList.add('hidden');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ----- Wire up events -----

els.recordBtn.addEventListener('click', toggleRecording);
els.summarizeBtn.addEventListener('click', handleSummarize);
els.clearBtn.addEventListener('click', () => {
  finalTranscript = '';
  els.transcript.textContent = '';
  els.interim.textContent = '';
  updateSummarizeState();
  clearMessage();
});
els.refreshHistory.addEventListener('click', loadHistory);

document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => switchTab(tab.dataset.tab));
});

els.settingsBtn.addEventListener('click', () => {
  els.settingsPanel.classList.toggle('hidden');
});
els.saveSettings.addEventListener('click', async () => {
  const url = els.backendUrl.value.trim().replace(/\/$/, '');
  if (url) {
    await setBaseUrl(url);
    els.settingsPanel.classList.add('hidden');
  }
});

(async function init() {
  els.backendUrl.value = await getBaseUrl();
  updateSummarizeState();
})();

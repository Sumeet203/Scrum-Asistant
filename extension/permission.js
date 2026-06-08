const grantBtn = document.getElementById('grantBtn');
const statusEl = document.getElementById('status');

function setStatus(text, type) {
  statusEl.textContent = text;
  statusEl.className = `message ${type}`;
  statusEl.classList.remove('hidden');
}

async function requestMic() {
  grantBtn.disabled = true;
  setStatus('Requesting microphone access...', 'loading');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    setStatus('Microphone access granted. You can close this tab and use the side panel now.', 'info');
    grantBtn.textContent = 'Granted';
  } catch (err) {
    grantBtn.disabled = false;
    const reason = {
      NotAllowedError:
        'Access was blocked. Click the camera/mic icon in the address bar (or chrome://settings/content/microphone) and allow it, then retry.',
      NotFoundError: 'No microphone was found. Connect one and retry.',
      NotReadableError: 'The microphone is in use by another app. Close it and retry.',
    }[err.name] || `Could not get microphone: ${err.name || err.message || err}`;
    setStatus(reason, 'error');
  }
}

grantBtn.addEventListener('click', requestMic);

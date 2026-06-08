// Thin wrapper around the browser Web Speech API (SpeechRecognition).
// Handles continuous listening, interim results, and auto-restart when the
// engine stops on its own (which Chrome does periodically).

export class Recognizer {
  constructor({ lang = 'en-US', onFinal, onInterim, onStateChange, onError } = {}) {
    this.lang = lang;
    this.onFinal = onFinal || (() => {});
    this.onInterim = onInterim || (() => {});
    this.onStateChange = onStateChange || (() => {});
    this.onError = onError || (() => {});

    this.recognition = null;
    this.listening = false;
    this._manualStop = false;
  }

  static isSupported() {
    return 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
  }

  start() {
    if (this.listening) return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      this.onError(new Error('Web Speech API is not supported in this browser.'));
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = this.lang;
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0].transcript;
        if (result.isFinal) {
          this.onFinal(text.trim());
        } else {
          interim += text;
        }
      }
      this.onInterim(interim.trim());
    };

    recognition.onerror = (event) => {
      // "no-speech" and "aborted" are routine; surface the rest.
      if (event.error && event.error !== 'no-speech' && event.error !== 'aborted') {
        this.onError(new Error(`Speech recognition error: ${event.error}`));
      }
    };

    recognition.onend = () => {
      // Chrome ends recognition periodically; restart unless the user stopped it.
      if (this._manualStop) {
        this.listening = false;
        this.onStateChange(false);
        return;
      }
      try {
        recognition.start();
      } catch {
        this.listening = false;
        this.onStateChange(false);
      }
    };

    this.recognition = recognition;
    this._manualStop = false;
    this.listening = true;
    try {
      recognition.start();
      this.onStateChange(true);
    } catch (err) {
      this.listening = false;
      this.onError(err);
    }
  }

  stop() {
    if (!this.recognition) return;
    this._manualStop = true;
    this.listening = false;
    try {
      this.recognition.stop();
    } catch {
      /* ignore */
    }
    this.onStateChange(false);
  }
}

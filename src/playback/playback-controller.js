/** Plays an ordered list of recorded-audio and browser-speech segments. */
export class PlaybackController {
  constructor() {
    this._generation = 0;
    this._paused = false;
    this._resumeWaiters = [];
    this._activeAudio = null;
    this._activeUtterance = null;
    this._finishActiveSegment = null;
    this._rejectActiveSegment = null;
  }

  playSequence(segments, { voiceName, rate, onComplete, onError }) {
    this.stop();
    this._paused = false;
    const generation = this._generation;

    this.runSequence(segments, { voiceName, rate, onComplete, onError }, generation);
  }

  async runSequence(segments, callbacks, generation) {
    try {
      for (const segment of segments) {
        await this.waitUntilResumed(generation);
        if (generation !== this._generation) return;

        if (segment.type === 'recording') {
          try {
            await this.playRecording(segment.blob, generation);
          } catch (error) {
            if (generation !== this._generation) return;
            if (!segment.fallbackText) throw error;
            await this.waitUntilResumed(generation);
            if (generation !== this._generation) return;
            await this.playSpeech(segment.fallbackText, callbacks, generation);
          }
        } else {
          await this.playSpeech(segment.text, callbacks, generation);
        }
      }

      if (generation === this._generation) callbacks.onComplete?.();
    } catch (error) {
      if (generation !== this._generation) return;
      this.stop();
      callbacks.onError?.(error);
    }
  }

  async waitUntilResumed(generation) {
    while (this._paused && generation === this._generation) {
      await new Promise((resolve) => this._resumeWaiters.push(resolve));
    }
  }

  playRecording(blob, generation) {
    return new Promise((resolve, reject) => {
      const audio = new Audio();
      const objectUrl = URL.createObjectURL(blob);
      let finished = false;

      const cleanup = () => {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        URL.revokeObjectURL(objectUrl);
        if (this._activeAudio === audio) this._activeAudio = null;
        this._finishActiveSegment = null;
        this._rejectActiveSegment = null;
      };

      const finish = (error = null) => {
        if (finished) return;
        finished = true;
        cleanup();
        if (error) reject(error);
        else resolve();
      };

      this._activeAudio = audio;
      this._finishActiveSegment = () => finish();
      this._rejectActiveSegment = finish;
      audio.addEventListener('ended', () => finish(), { once: true });
      audio.addEventListener('error', () => {
        finish(new Error('The uploaded WAV could not be played by this browser.'));
      }, { once: true });
      audio.src = objectUrl;

      if (this._paused || generation !== this._generation) {
        audio.pause();
        return;
      }

      audio.play()?.catch((error) => finish(error));
    });
  }

  playSpeech(text, { voiceName, rate }, generation) {
    if (!('speechSynthesis' in window)) {
      return Promise.reject(new Error('Text-to-speech is not supported by this browser.'));
    }

    return new Promise((resolve, reject) => {
      const utterance = new SpeechSynthesisUtterance(text);
      const voice = voiceName
        ? window.speechSynthesis.getVoices().find((item) => item.name === voiceName)
        : null;
      if (voice) utterance.voice = voice;
      utterance.rate = rate;

      let finished = false;
      const cleanup = () => {
        if (this._activeUtterance === utterance) this._activeUtterance = null;
        this._finishActiveSegment = null;
        this._rejectActiveSegment = null;
      };
      const finish = (error = null) => {
        if (finished) return;
        finished = true;
        cleanup();
        if (error) reject(error);
        else resolve();
      };

      this._activeUtterance = utterance;
      this._finishActiveSegment = () => finish();
      this._rejectActiveSegment = finish;
      utterance.onend = () => finish();
      utterance.onerror = (event) => {
        finish(new Error(`Speech playback failed${event.error ? `: ${event.error}` : '.'}`));
      };

      if (generation !== this._generation) {
        finish();
        return;
      }
      window.speechSynthesis.speak(utterance);
      if (this._paused) window.speechSynthesis.pause();
    });
  }

  pause() {
    this._paused = true;
    if (this._activeAudio) this._activeAudio.pause();
    else if ('speechSynthesis' in window) window.speechSynthesis.pause();
  }

  resume() {
    this._paused = false;
    for (const resolve of this._resumeWaiters.splice(0)) resolve();

    if (this._activeAudio) {
      this._activeAudio.play()?.catch((error) => this._rejectActiveSegment?.(error));
    } else if ('speechSynthesis' in window) {
      window.speechSynthesis.resume();
    }
  }

  stop() {
    this._generation += 1;
    this._paused = false;
    for (const resolve of this._resumeWaiters.splice(0)) resolve();
    this._finishActiveSegment?.();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }
}

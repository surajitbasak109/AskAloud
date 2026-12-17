import { sharedReset, emitComponentEvent } from './shared.js';

/** Playback, speed, voice, and progress controls. */
class PlaybackControls extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.innerHTML = `
      <style>
        ${sharedReset}
        :host { position: sticky; top: 0; z-index: 10; flex: none; font-family: system-ui, sans-serif; }
        .bar { background: #fff; border-radius: .8rem; box-shadow: 0 1px 3px rgba(0,0,0,.08); padding: .55rem .75rem; margin-bottom: .45rem; display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
        button { color: #fff; font-size: .85rem; font-weight: 600; padding: .4rem .75rem; border-radius: .45rem; border: 0; }
        .play { background: #16a34a; } .play:hover { background: #15803d; }
        .pause { background: #f59e0b; } .pause:hover { background: #d97706; }
        .stop { background: #e11d48; } .stop:hover { background: #be123c; }
        label { font-size: .8rem; display: flex; align-items: center; gap: .35rem; margin-left: .25rem; }
        input[type="range"] { width: 6rem; }
        .rate-value { width: 1.7rem; }
        select { border: 1px solid #cbd5e1; border-radius: .35rem; padding: .2rem .4rem; font: inherit; }
        .progress { margin-left: auto; font-size: .8rem; color: #64748b; font-weight: 600; }
      </style>
      <div class="bar">
        <button type="button" class="play">Play</button>
        <button type="button" class="pause">Pause</button>
        <button type="button" class="stop">Stop</button>
        <label>Speed
          <input class="rate" type="range" min="0.5" max="2" step="0.1" value="1" />
          <span class="rate-value">1x</span>
        </label>
        <label>Voice <select class="voice"></select></label>
        <span class="progress"></span>
      </div>
    `;
    this._playButton = this.shadowRoot.querySelector('.play');
    this._rateInput = this.shadowRoot.querySelector('.rate');
    this._rateValue = this.shadowRoot.querySelector('.rate-value');
    this._voiceSelect = this.shadowRoot.querySelector('.voice');
    this._progress = this.shadowRoot.querySelector('.progress');
  }

  connectedCallback() {
    this._playButton.addEventListener('click', () => emitComponentEvent(this, 'play'));
    this.shadowRoot.querySelector('.pause').addEventListener('click', () => emitComponentEvent(this, 'pause'));
    this.shadowRoot.querySelector('.pause').addEventListener('dblclick', () => emitComponentEvent(this, 'resume'));
    this.shadowRoot.querySelector('.stop').addEventListener('click', () => emitComponentEvent(this, 'stop'));
    this._rateInput.addEventListener('input', () => {
      const rate = Number.parseFloat(this._rateInput.value);
      this._rateValue.textContent = `${rate}x`;
      emitComponentEvent(this, 'rate-change', { rate });
    });
  }

  get voice() {
    return this._voiceSelect.value;
  }

  setVoices(voices) {
    this._voiceSelect.replaceChildren(new Option('Default', ''));
    for (const voice of voices) {
      this._voiceSelect.add(new Option(voice.name, voice.name));
    }
  }

  setPlaying(isPlaying) {
    this._playButton.textContent = isPlaying ? 'Playing…' : 'Play';
  }

  setProgress(text) {
    this._progress.textContent = text;
  }
}

customElements.define('playback-controls', PlaybackControls);

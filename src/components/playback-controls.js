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
        .bar { background: #fffdf5; border: 2px solid #26344b; border-radius: .8rem; box-shadow: 4px 4px 0 rgba(38,52,75,.25); padding: .38rem .6rem; margin-bottom: .45rem; display: flex; flex-wrap: wrap; align-items: center; gap: .4rem; }
        slot[name="actions"] { display: contents; }
        button { min-height: 2.1rem; color: #fff; font-size: .8rem; font-weight: 700; padding: .3rem .62rem; border-radius: .5rem; border: 2px solid #26344b; box-shadow: 2px 2px 0 #26344b; transition: transform .12s ease, box-shadow .12s ease, background .12s ease; }
        button:active { transform: translate(1px, 1px); box-shadow: 1px 1px 0 #26344b; }
        .play { background: #16a34a; } .play:hover { background: #15803d; }
        .pause { background: #facc15; color: #26344b; } .pause:hover { background: #fbbf24; }
        .stop { background: #f43f5e; } .stop:hover { background: #e11d48; }
        label { font-size: .76rem; display: flex; align-items: center; gap: .35rem; margin-left: .2rem; }
        input[type="range"] { width: 5.25rem; accent-color: #4f46e5; }
        .rate-value { width: 1.7rem; }
        select { max-width: 12rem; height: 2rem; border: 2px solid #26344b; border-radius: .45rem; padding: .15rem .4rem; background: #fff; font: inherit; }
        button:focus-visible, input:focus-visible, select:focus-visible { outline: 3px solid #a5b4fc; outline-offset: 2px; }
        .progress { margin-left: auto; font-size: .76rem; color: #64748b; font-weight: 600; }
        @media (pointer: coarse) { button { min-height: 2.75rem; } }
      </style>
      <div class="bar">
        <button type="button" class="play">Play</button>
        <button type="button" class="pause">Pause</button>
        <button type="button" class="stop">Stop</button>
        <label>Speed
          <input class="rate" type="range" aria-label="Speaking speed" min="0.5" max="2" step="0.1" value="1" />
          <span class="rate-value">1x</span>
        </label>
        <label>Voice <select class="voice"></select></label>
        <slot name="actions"></slot>
        <span class="progress" aria-hidden="true"></span>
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

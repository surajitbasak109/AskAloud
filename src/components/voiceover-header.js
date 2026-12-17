import { sharedReset, emitComponentEvent } from './shared.js';

/** App title, document metadata, and the load-example action. */
class VoiceoverHeader extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.innerHTML = `
      <style>
        ${sharedReset}
        header { background: #fff; box-shadow: 0 1px 2px rgba(0,0,0,.06); border-bottom: 1px solid #e2e8f0; }
        .inner { max-width: 72rem; margin: 0 auto; padding: 1rem; display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; }
        h1 { font: 700 1.25rem system-ui, sans-serif; color: #4338ca; margin: 0; }
        .meta { display: none; flex-direction: column; font: .875rem system-ui, sans-serif; color: #475569; }
        .meta.show { display: flex; }
        .title { font-weight: 600; color: #1e293b; font-size: 1rem; }
        .actions { margin-left: auto; display: flex; align-items: center; gap: .75rem; }
        .actions ::slotted(.questions-link) { color: #4338ca; font: 600 .875rem system-ui, sans-serif; text-decoration: none; padding: .5rem .25rem; }
        .actions ::slotted(.questions-link:hover) { color: #312e81; text-decoration: underline; }
        .sample { background: #e2e8f0; color: #334155; font: 500 .875rem system-ui, sans-serif; padding: .5rem 1rem; border-radius: .5rem; border: 0; }
        .sample:hover { background: #cbd5e1; }
      </style>
      <header>
        <div class="inner">
          <h1>Voiceover Reader</h1>
          <div class="meta">
            <span class="title"></span>
            <span class="author"></span>
          </div>
          <div class="actions">
            <slot name="actions"></slot>
            <button type="button" class="sample">Load Example</button>
          </div>
        </div>
      </header>
    `;
    this._metadata = this.shadowRoot.querySelector('.meta');
    this._title = this.shadowRoot.querySelector('.title');
    this._author = this.shadowRoot.querySelector('.author');
  }

  connectedCallback() {
    this.shadowRoot.querySelector('.sample').addEventListener('click', () => {
      emitComponentEvent(this, 'load-sample');
    });
  }

  setMeta(metadata = {}) {
    this._metadata.classList.toggle('show', Boolean(metadata.title || metadata.author));
    this._title.textContent = metadata.title || 'Untitled';
    this._author.textContent = metadata.author
      ? `by ${metadata.author}${metadata.date ? ` · ${metadata.date}` : ''}`
      : '';
  }
}

customElements.define('voiceover-header', VoiceoverHeader);

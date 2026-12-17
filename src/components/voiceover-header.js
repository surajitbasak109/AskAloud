import { sharedReset, emitComponentEvent } from './shared.js';
import './voiceover-logo.js';

/** App title, document metadata, and the load-example action. */
class VoiceoverHeader extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.innerHTML = `
      <style>
        ${sharedReset}
        header { background: #fffdf5; box-shadow: 0 4px 0 rgba(38,52,75,.18); border-bottom: 2px solid #26344b; }
        .inner { width: 100%; max-width: 1600px; margin: 0 auto; padding: 1rem; display: flex; flex-wrap: wrap; align-items: center; gap: 1rem; }
        @media (min-width: 1024px) and (max-width: 1199px) { .inner { width: 980px; } }
        h1 { display: inline-flex; align-items: center; gap: .55rem; font: 700 1.15rem system-ui, sans-serif; color: #4338ca; margin: 0; white-space: nowrap; }
        .home-link { display: inline-flex; align-items: center; gap: .55rem; border-radius: .45rem; color: inherit; text-decoration: none; }
        .home-link:hover { color: #312e81; }
        .home-link:focus-visible { outline: 3px solid #818cf8; outline-offset: 3px; }
        .meta { display: none; flex-direction: column; font: .875rem system-ui, sans-serif; color: #475569; }
        .meta.show { display: flex; }
        .title { font-weight: 600; color: #1e293b; font-size: 1rem; }
        .actions { margin-left: auto; display: flex; align-items: center; gap: .75rem; }
        .sample:focus-visible { outline: 3px solid #818cf8; outline-offset: 2px; }
        .sample { min-height: 2.5rem; background: #fff; color: #26344b; font: 700 .82rem/1 system-ui, sans-serif; padding: .45rem .75rem; border-radius: .5rem; border: 2px solid #26344b; box-shadow: 2px 2px 0 #26344b; }
        .sample:hover { background: #dff1ff; }
        .sample:active { transform: translate(1px,1px); box-shadow: 1px 1px 0 #26344b; }
      </style>
      <header>
        <div class="inner">
          <h1><a class="home-link" href="#/" aria-label="Voiceover Reader home"><voiceover-logo></voiceover-logo><span>Voiceover Reader</span></a></h1>
          <div class="meta" aria-live="polite" aria-atomic="true">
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

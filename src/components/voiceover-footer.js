import { emitComponentEvent, sharedReset } from './shared.js';
import './voiceover-logo.js';

/** Fixed app footer with brief guidance and question navigation. */
class VoiceoverFooter extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.innerHTML = `
      <style>
        ${sharedReset}
        :host { display: block; flex: none; position: sticky; bottom: 0; z-index: 20; font-family: system-ui, sans-serif; }
        footer { background: #fffdf5; border-top: 2px solid #26344b; box-shadow: 0 -4px 0 rgba(38,52,75,.2); }
        .inner { width: 100%; max-width: 1600px; min-height: 4rem; margin: 0 auto; padding: .55rem 1rem; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: .85rem; }
        @media (min-width: 1024px) and (max-width: 1199px) { .inner { width: 980px; } }
        .brand { display: flex; align-items: center; gap: .55rem; color: #312e81; font-size: .9rem; font-weight: 700; white-space: nowrap; }
        .tip { margin: 0; color: #64748b; font-size: .76rem; line-height: 1.4; }
        nav { display: flex; align-items: center; gap: .5rem; }
        nav[hidden] { display: none; }
        button { min-height: 2.35rem; display: inline-flex; align-items: center; justify-content: center; gap: .4rem; padding: .45rem .7rem; border: 2px solid #26344b; border-radius: .55rem; box-shadow: 2px 2px 0 #26344b; color: #fff; font: 700 .78rem system-ui, sans-serif; white-space: nowrap; transition: transform .12s ease, box-shadow .12s ease; }
        button[hidden] { display: none; }
        button:active { transform: translate(1px, 1px); box-shadow: 1px 1px 0 #26344b; }
        .previous { background: #f97316; }
        .previous:hover { background: #ea580c; }
        .next { background: #4f46e5; }
        .next:hover { background: #4338ca; }
        button:focus-visible { outline: 3px solid #a5b4fc; outline-offset: 2px; }
        svg { width: 1rem; height: 1rem; flex: none; }
        @media (max-width: 700px) {
          .inner { grid-template-columns: auto minmax(0, 1fr); gap: .35rem .6rem; padding: .5rem .75rem; }
          .brand voiceover-logo { width: 1.85rem; height: 1.85rem; }
          .tip { grid-column: 2; }
          nav { grid-column: 1 / -1; justify-content: flex-end; }
          nav[hidden] { display: none; }
          button { min-height: 2.5rem; }
        }
        @media (pointer: coarse) {
          button { min-height: 2.75rem; }
        }
      </style>
      <footer>
        <div class="inner">
          <div class="brand"><voiceover-logo large></voiceover-logo><span>Voiceover Reader</span></div>
          <p class="tip">Use ← / → to move between questions. Practice aloud with browser speech or your WAV recordings; export backups from Questions.</p>
          <nav aria-label="Question navigation" hidden>
            <button type="button" class="previous" aria-keyshortcuts="ArrowLeft" hidden>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
              <span>Previous Question</span>
            </button>
            <button type="button" class="next" aria-keyshortcuts="ArrowRight" hidden>
              <span>Next Question</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
            </button>
          </nav>
        </div>
      </footer>
    `;
    this._navigation = this.shadowRoot.querySelector('nav');
    this._previousButton = this.shadowRoot.querySelector('.previous');
    this._nextButton = this.shadowRoot.querySelector('.next');
  }

  connectedCallback() {
    this._previousButton.addEventListener('click', () => emitComponentEvent(this, 'previous'));
    this._nextButton.addEventListener('click', () => emitComponentEvent(this, 'next'));
  }

  setNavigation(index, total) {
    const hasConversation = total > 1 && index >= 0;
    const hidePrevious = !hasConversation || index === 0;
    const hideNext = !hasConversation || index === total - 1;
    const focusedElement = this.shadowRoot.activeElement;
    this._navigation.hidden = !hasConversation;
    this._previousButton.hidden = hidePrevious;
    this._nextButton.hidden = hideNext;

    if (focusedElement === this._previousButton && hidePrevious && !hideNext) {
      this._nextButton.focus();
    } else if (focusedElement === this._nextButton && hideNext && !hidePrevious) {
      this._previousButton.focus();
    }
  }
}

customElements.define('voiceover-footer', VoiceoverFooter);

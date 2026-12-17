import { sharedReset } from './shared.js';

/** Reusable SVG mark for the application header and footer. */
class VoiceoverLogo extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.innerHTML = `
      <style>
        ${sharedReset}
        :host { display: inline-flex; width: 2rem; height: 2rem; flex: none; }
        :host([large]) { width: 2.5rem; height: 2.5rem; }
        svg { display: block; width: 100%; height: 100%; }
      </style>
      <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">
        <rect x="1" y="1" width="38" height="38" rx="11" fill="#4f46e5" stroke="#26344b" stroke-width="2" />
        <path d="M8 20h3l2.2-6 4.2 13 4.1-18 4.2 22 3.1-11 2 4H33"
          fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    `;
  }
}

customElements.define('voiceover-logo', VoiceoverLogo);

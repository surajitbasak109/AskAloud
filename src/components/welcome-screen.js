import { sharedReset } from './shared.js';

/** Static instructions shown before a conversation is loaded. */
class WelcomeScreen extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.innerHTML = `
      <style>
        ${sharedReset}
        :host { font-family: system-ui, sans-serif; }
        section { background: #fffdf5; border: 2px solid #26344b; border-radius: 1rem; box-shadow: 6px 6px 0 rgba(38,52,75,.24); padding: 1.5rem; margin: .25rem 0 1.5rem; }
        h2 { font-size: 1.125rem; font-weight: 600; margin: 0 0 .5rem; }
        p { font-size: .875rem; color: #475569; margin: 0 0 1rem; line-height: 1.6; }
        code { background: #f1f5f9; padding: 0 .25rem; border-radius: .25rem; }
        .grid { display: grid; grid-template-columns: 1fr; gap: 1rem; font-size: .875rem; }
        @media (min-width: 768px) { .grid { grid-template-columns: 1fr 1fr; } }
        .question, .answer { border-radius: .75rem; padding: 1rem; }
        .question { background: #dff1ff; border: 2px solid #26344b; box-shadow: 3px 3px 0 #26344b; }
        .answer { background: #fff1bd; border: 2px solid #26344b; box-shadow: 3px 3px 0 #26344b; }
        .label { font-weight: 600; margin-bottom: .5rem; }
        .question .label { color: #1d4ed8; }
        .answer .label { color: #15803d; text-align: right; }
        .bubble { border-radius: .5rem; padding: .5rem .75rem; margin: 0; }
        .question .bubble { background: #fff; border: 2px solid #26344b; border-radius: .65rem .65rem .65rem .15rem; }
        .answer .bubble { background: #fff; border: 2px solid #26344b; border-radius: .65rem .65rem .15rem .65rem; text-align: right; }
      </style>
      <section>
        <h2>Welcome! Here's how a question and answer conversation looks</h2>
        <p>Upload a Markdown file with optional title, author, and date metadata. Put <code>&lt;!-- Q --&gt;</code> before each question and <code>&lt;!-- A --&gt;</code> before its answer, each on its own line. You can use Markdown formatting, lists, links, and fenced code blocks. Markers inside fenced code blocks do not split the conversation. Each question stays on the left while its answer scrolls on the right. Press Next Question to continue, or Play to hear the conversation.</p>
        <div class="grid">
          <div class="question"><div class="label">Question (fixed left)</div><p class="bubble">What is a voiceover reader?</p></div>
          <div class="answer"><div class="label">Answer (scrollable right)</div><p class="bubble">An app that reads a conversation aloud using text to speech. Scroll down, then continue to the next question.</p></div>
        </div>
      </section>
    `;
  }
}

customElements.define('voiceover-welcome', WelcomeScreen);

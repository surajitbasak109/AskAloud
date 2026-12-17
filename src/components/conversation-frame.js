import { sharedReset, emitComponentEvent } from './shared.js';
import highlightStyles from 'highlight.js/styles/github-dark.css?inline';
import './recording-control.js';

const markdownStyles = `
  .question-text ul, .answer-text ul { list-style: disc; padding-left: 1.5rem; margin: .5rem 0; }
  .question-text ol, .answer-text ol { list-style: decimal; padding-left: 1.5rem; margin: .5rem 0; }
  .question-text ul ul, .answer-text ul ul { list-style: circle; margin: .25rem 0; }
  .question-text li, .answer-text li { margin: .25rem 0; }
  .question-text p, .answer-text p { margin: .5rem 0; }
  .question-text h1, .answer-text h1 { font-size: 1.5rem; font-weight: 700; margin: .75rem 0 .5rem; }
  .question-text h2, .answer-text h2 { font-size: 1.25rem; font-weight: 700; margin: .75rem 0 .5rem; }
  .question-text h3, .answer-text h3 { font-size: 1.1rem; font-weight: 700; margin: .75rem 0 .5rem; }
  .question-text blockquote, .answer-text blockquote { border-left: 4px solid #94a3b8; padding-left: .75rem; color: #475569; margin: .5rem 0; }
  .question-text pre, .answer-text pre { border-radius: .5rem; overflow-x: auto; margin: .5rem 0; }
  .question-text pre code, .answer-text pre code { display: block; padding: .75rem; font-size: .875rem; }
  .question-text :not(pre) > code, .answer-text :not(pre) > code { background: #e2e8f0; padding: .1rem .35rem; border-radius: .25rem; font-size: .9em; }
  .question-text table, .answer-text table { border-collapse: collapse; margin: .5rem 0; }
  .question-text th, .answer-text th, .question-text td, .answer-text td { border: 1px solid #cbd5e1; padding: .35rem .6rem; }
  .question-text th, .answer-text th { background: #f1f5f9; font-weight: 600; }
`;

/** Displays one question and answer and emits a next event. */
class ConversationFrame extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.innerHTML = `
      <style>
        ${sharedReset}
        ${highlightStyles}
        :host { display: flex; min-height: 0; height: 100%; overflow: hidden; font-family: system-ui, sans-serif; }
        .layout { flex: 1; height: 100%; display: grid; grid-template-columns: 1fr; grid-template-rows: minmax(7rem, .32fr) minmax(0, .68fr); gap: .6rem; min-height: 0; overflow: hidden; }
        .layout > div:first-child { min-height: 0; overflow: hidden; }
        @media (min-width: 768px) { .layout { grid-template-columns: 2fr 3fr; grid-template-rows: minmax(0, 1fr); gap: .75rem; } }
        .question-card { background: #dbeafe; border: 1px solid #bfdbfe; border-radius: .85rem; padding: 1rem; height: 100%; overflow-y: auto; }
        .answer-column { display: flex; flex-direction: column; min-height: 0; height: 100%; overflow: hidden; }
        .answer-card { background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: .85rem; padding: 1rem; flex: 1; min-height: 0; overflow-y: auto; }
        .question-number, .answer-number { font-size: .75rem; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; margin-bottom: .5rem; }
        .question-number { color: #2563eb; }
        .answer-number { color: #16a34a; }
        .question-text, .answer-text { font-size: 1rem; line-height: 1.625; }
        ${markdownStyles}
        .navigation { display: flex; flex: none; gap: .6rem; margin-top: .5rem; }
        .navigation button { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: .5rem; background: #4f46e5; color: #fff; font-weight: 600; padding: .6rem .75rem; border-radius: .65rem; border: 0; }
        .navigation button[hidden] { display: none; }
        .navigation button:hover { background: #4338ca; }
        .navigation .previous { background: #f97316; color: #fff; }
        .navigation .previous:hover { background: #ea580c; }
        .navigation svg { width: 1rem; height: 1rem; flex: none; }
      </style>
      <div class="layout">
        <div><div class="question-card"><div class="question-number">Question 1</div><div class="question-text"></div><recording-control class="question-recording"></recording-control></div></div>
        <div class="answer-column">
          <div class="answer-card"><div class="answer-number">Answer 1</div><div class="answer-text"></div><recording-control class="answer-recording"></recording-control></div>
          <nav class="navigation" aria-label="Question navigation">
            <button type="button" class="previous">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
              <span>Previous Question</span>
            </button>
            <button type="button" class="next">
              <span>Next Question</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
            </button>
          </nav>
        </div>
      </div>
    `;
    this._questionNumber = this.shadowRoot.querySelector('.question-number');
    this._answerNumber = this.shadowRoot.querySelector('.answer-number');
    this._questionText = this.shadowRoot.querySelector('.question-text');
    this._answerText = this.shadowRoot.querySelector('.answer-text');
    this._answerCard = this.shadowRoot.querySelector('.answer-card');
    this._questionRecording = this.shadowRoot.querySelector('.question-recording');
    this._answerRecording = this.shadowRoot.querySelector('.answer-recording');
    this._previousButton = this.shadowRoot.querySelector('.previous');
    this._nextButton = this.shadowRoot.querySelector('.next');
    this._currentIndex = 0;
    this._documentId = null;
    this._recordings = [];
  }

  connectedCallback() {
    this._previousButton.addEventListener('click', () => emitComponentEvent(this, 'previous'));
    this._nextButton.addEventListener('click', () => emitComponentEvent(this, 'next'));
  }

  showFrame(index, total, questionHtml, answerHtml, documentId = null, recordings = []) {
    this._currentIndex = index;
    this._documentId = documentId;
    this._recordings = recordings;
    this._questionNumber.textContent = `Question ${index + 1}`;
    this._answerNumber.textContent = `Answer ${index + 1}`;
    this._questionText.innerHTML = questionHtml;
    this._answerText.innerHTML = answerHtml;
    this._answerCard.scrollTop = 0;
    this._previousButton.hidden = index === 0;
    this._nextButton.hidden = index === total - 1;
    this.updateRecordingControls();
  }

  setRecordings(documentId, recordings = []) {
    this._documentId = documentId;
    this._recordings = recordings;
    this.updateRecordingControls();
  }

  setRecordingSaving(questionIndex, role, isSaving) {
    if (questionIndex !== this._currentIndex) return;
    this.recordingControlFor(role).setSaving(isSaving);
  }

  stopRecordingPreviews() {
    this._questionRecording.stopPreview();
    this._answerRecording.stopPreview();
  }

  updateRecordingControls() {
    for (const role of ['question', 'answer']) {
      const control = this.recordingControlFor(role);
      const recording = this._recordings.find((item) => (
        item.questionIndex === this._currentIndex && item.role === role
      ));
      control.setContext(this._documentId, this._currentIndex, role);
      control.setRecording(recording || null);
    }
  }

  recordingControlFor(role) {
    return role === 'question' ? this._questionRecording : this._answerRecording;
  }
}

customElements.define('conversation-frame', ConversationFrame);

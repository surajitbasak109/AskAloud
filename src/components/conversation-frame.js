import { sharedReset } from './shared.js';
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
        .layout { flex: 1; height: 100%; display: grid; grid-template-columns: 1fr; grid-template-rows: minmax(7rem, .32fr) minmax(0, .68fr); gap: .6rem; min-height: 0; overflow: hidden; padding: .35rem .4rem .45rem; }
        .layout > div:first-child { min-height: 0; overflow: visible; }
        @media (min-width: 768px) { .layout { grid-template-columns: 2fr 3fr; grid-template-rows: minmax(0, 1fr); gap: .75rem; } }
        .question-card { background: linear-gradient(145deg, #eff8ff 0%, #dff1ff 100%); border: 2px solid #26344b; border-left: 7px solid #4f46e5; border-radius: 1.15rem .7rem 1.15rem .7rem; box-shadow: 5px 5px 0 rgba(38, 52, 75, .28); padding: 1rem; height: 100%; display: flex; flex-direction: column; overflow: hidden; transition: box-shadow .16s ease; }
        .question-card:hover { box-shadow: 7px 7px 0 rgba(38, 52, 75, .3); }
        .answer-column { display: flex; flex-direction: column; min-height: 0; height: 100%; overflow: visible; }
        .answer-card { background: linear-gradient(145deg, #fffbea 0%, #fff1bd 100%); border: 2px solid #26344b; border-left: 7px solid #f97316; border-radius: .7rem 1.15rem .7rem 1.15rem; box-shadow: 5px 5px 0 rgba(38, 52, 75, .28); padding: 1rem; flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden; transition: box-shadow .16s ease; }
        .answer-card:hover { box-shadow: 7px 7px 0 rgba(38, 52, 75, .3); }
        .question-content, .answer-content { flex: 1; min-height: 0; overflow-y: auto; padding-right: .2rem; }
        .question-card > recording-control, .answer-card > recording-control { flex: none; padding-top: .55rem; margin-top: .4rem; border-top: 2px solid #26344b; }
        .question-number, .answer-number { display: inline-flex; align-items: center; width: fit-content; font-size: .72rem; font-weight: 800; text-transform: uppercase; letter-spacing: .06em; margin: 0 0 .65rem; padding: .25rem .55rem; border: 2px solid #26344b; border-radius: .55rem .55rem .55rem .15rem; box-shadow: 2px 2px 0 #26344b; }
        .question-number { color: #26344b; background: #a9d9ff; }
        .answer-number { color: #26344b; background: #ffd66e; border-radius: .55rem .55rem .15rem .55rem; }
        .question-text, .answer-text { font-size: 1rem; line-height: 1.625; }
        ${markdownStyles}
      </style>
      <div class="layout">
        <div><section class="question-card" aria-labelledby="question-heading">
          <div class="question-content"><h2 class="question-number" id="question-heading">Question 1</h2><div class="question-text"></div></div>
          <recording-control class="question-recording"></recording-control>
        </section></div>
        <div class="answer-column">
          <section class="answer-card" aria-labelledby="answer-heading">
            <div class="answer-content"><h2 class="answer-number" id="answer-heading">Answer 1</h2><div class="answer-text"></div></div>
            <recording-control class="answer-recording"></recording-control>
          </section>
        </div>
      </div>
      <div class="sr-only" role="status" aria-live="polite" aria-atomic="true"></div>
    `;
    this._questionNumber = this.shadowRoot.querySelector('.question-number');
    this._answerNumber = this.shadowRoot.querySelector('.answer-number');
    this._questionText = this.shadowRoot.querySelector('.question-text');
    this._answerText = this.shadowRoot.querySelector('.answer-text');
    this._answerCard = this.shadowRoot.querySelector('.answer-card');
    this._frameAnnouncer = this.shadowRoot.querySelector('[role="status"]');
    this._questionRecording = this.shadowRoot.querySelector('.question-recording');
    this._answerRecording = this.shadowRoot.querySelector('.answer-recording');
    this._currentIndex = 0;
    this._documentId = null;
    this._recordings = [];
  }

  showFrame(index, total, questionHtml, answerHtml, documentId = null, recordings = []) {
    this._currentIndex = index;
    this._documentId = documentId;
    this._recordings = recordings;
    this._questionNumber.textContent = `Question ${index + 1}`;
    this._answerNumber.textContent = `Answer ${index + 1}`;
    this._frameAnnouncer.textContent = `Question ${index + 1} of ${total}`;
    this._questionText.innerHTML = questionHtml;
    this._answerText.innerHTML = answerHtml;
    this._answerCard.scrollTop = 0;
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

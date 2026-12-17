import { sharedReset } from './shared.js';
import './playback-controls.js';
import './conversation-frame.js';

/** Combines playback controls and the current conversation frame. */
class VoiceoverReader extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.innerHTML = `
      <style>
        ${sharedReset}
        :host { display: flex; flex: 1; flex-direction: column; font-family: system-ui, sans-serif; }
        :host([hidden]) { display: none; }
        playback-controls, conversation-frame { display: block; width: 100%; }
        conversation-frame { flex: 1; display: flex; flex-direction: column; }
      </style>
      <playback-controls></playback-controls>
      <conversation-frame></conversation-frame>
    `;
    this._controls = this.shadowRoot.querySelector('playback-controls');
    this._frame = this.shadowRoot.querySelector('conversation-frame');
  }

  get voice() {
    return this._controls.voice;
  }

  setVoices(voices) {
    this._controls.setVoices(voices);
  }

  setProgress(text) {
    this._controls.setProgress(text);
  }

  setPlaying(isPlaying) {
    this._controls.setPlaying(isPlaying);
  }

  showFrame(index, total, questionHtml, answerHtml, documentId = null, recordings = []) {
    this._frame.showFrame(index, total, questionHtml, answerHtml, documentId, recordings);
  }

  setRecordings(documentId, recordings) {
    this._frame.setRecordings(documentId, recordings);
  }

  setRecordingSaving(questionIndex, role, isSaving) {
    this._frame.setRecordingSaving(questionIndex, role, isSaving);
  }

  stopRecordingPreviews() {
    this._frame.stopRecordingPreviews();
  }
}

customElements.define('voiceover-reader', VoiceoverReader);

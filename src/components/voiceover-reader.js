import { sharedReset } from './shared.js';
import './playback-controls.js';
import './conversation-frame.js';
import './bulk-recording-import.js';

/** Combines playback controls and the current conversation frame. */
class VoiceoverReader extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.innerHTML = `
      <style>
        ${sharedReset}
        :host { display: flex; flex: 1; min-height: 0; flex-direction: column; overflow: hidden; font-family: system-ui, sans-serif; }
        :host([hidden]) { display: none; }
        playback-controls { display: block; flex: none; width: 100%; }
        bulk-recording-import { display: inline-block; flex: none; width: auto; }
        conversation-frame { display: flex; flex: 1; min-height: 0; width: 100%; overflow: hidden; }
      </style>
      <playback-controls>
        <bulk-recording-import slot="actions"></bulk-recording-import>
      </playback-controls>
      <conversation-frame></conversation-frame>
    `;
    this._controls = this.shadowRoot.querySelector('playback-controls');
    this._bulkImporter = this.shadowRoot.querySelector('bulk-recording-import');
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
    this._bulkImporter.setRecordings(recordings);
  }

  setRecordingContext(documentId, questionCount, recordings = []) {
    this._frame.setRecordings(documentId, recordings);
    this._bulkImporter.setContext(documentId, questionCount, recordings);
  }

  setRecordingSaving(questionIndex, role, isSaving) {
    this._frame.setRecordingSaving(questionIndex, role, isSaving);
  }

  stopRecordingPreviews() {
    this._frame.stopRecordingPreviews();
  }

  setBulkImporting(isImporting) {
    this._bulkImporter.setImporting(isImporting);
  }

  finishBulkImport(error = null) {
    if (error) this._bulkImporter.failImport(error);
    else this._bulkImporter.completeImport();
  }
}

customElements.define('voiceover-reader', VoiceoverReader);

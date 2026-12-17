import { sharedReset, emitComponentEvent } from './shared.js';

/** Uploads, previews, replaces, or removes one question/answer WAV recording. */
class RecordingControl extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.innerHTML = `
      <style>
        ${sharedReset}
        .controls { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; margin-top: 0; }
        .upload { display: inline-flex; align-items: center; gap: .4rem; border: 2px solid #26344b; border-radius: .5rem; box-shadow: 2px 2px 0 #26344b; padding: .35rem .6rem; background: #fff; color: #26344b; font: 700 .75rem system-ui, sans-serif; cursor: pointer; }
        .upload:hover { background: #fff1bd; }
        .upload:active { transform: translate(1px,1px); box-shadow: 1px 1px 0 #26344b; }
        input { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); }
        input:focus-visible + span { outline: 2px solid #4f46e5; outline-offset: 3px; }
        .filename { color: #64748b; font: .75rem system-ui, sans-serif; overflow-wrap: anywhere; }
        audio { display: block; width: min(100%, 22rem); height: 2rem; }
        audio[hidden] { display: none; }
        .preview-status { flex-basis: 100%; margin: 0; color: #be123c; font: .75rem system-ui, sans-serif; }
        .preview-status[hidden] { display: none; }
        .remove { border: 2px solid #be123c; border-radius: .45rem; padding: .25rem .5rem; background: #fff1f2; color: #9f1239; font: 700 .72rem system-ui, sans-serif; cursor: pointer; }
        .remove:hover { background: #ffe4e6; }
        button:disabled { cursor: wait; opacity: .65; }
      </style>
      <div class="controls">
        <label class="upload">
          <input type="file" accept=".wav,audio/wav,audio/x-wav" />
          <span class="upload-label">Upload WAV</span>
        </label>
        <span class="filename" role="status" aria-live="polite" aria-atomic="true">No recording</span>
        <audio controls preload="metadata" hidden></audio>
        <p class="preview-status" role="status" hidden></p>
        <button type="button" class="remove" hidden>Remove</button>
      </div>
    `;

    this._fileInput = this.shadowRoot.querySelector('input');
    this._uploadLabel = this.shadowRoot.querySelector('.upload-label');
    this._filename = this.shadowRoot.querySelector('.filename');
    this._audio = this.shadowRoot.querySelector('audio');
    this._previewStatus = this.shadowRoot.querySelector('.preview-status');
    this._removeButton = this.shadowRoot.querySelector('.remove');
    this._documentId = null;
    this._questionIndex = null;
    this._role = null;
    this._recordingUrl = null;
  }

  connectedCallback() {
    this._fileInput.addEventListener('change', () => {
      const file = this._fileInput.files[0];
      this._fileInput.value = '';
      if (!file) return;

      emitComponentEvent(this, 'recording-selected', {
        documentId: this._documentId,
        questionIndex: this._questionIndex,
        role: this._role,
        file,
      });
    });

    this._removeButton.addEventListener('click', () => {
      emitComponentEvent(this, 'recording-remove', {
        documentId: this._documentId,
        questionIndex: this._questionIndex,
        role: this._role,
      });
    });

    this._audio.addEventListener('error', () => {
      this._previewStatus.textContent = 'This WAV cannot be played by this browser.';
      this._previewStatus.hidden = false;
    });
    this._audio.addEventListener('canplay', () => {
      this._previewStatus.hidden = true;
    });
  }

  disconnectedCallback() {
    this.releasePreview();
  }

  setContext(documentId, questionIndex, role) {
    this._documentId = documentId;
    this._questionIndex = questionIndex;
    this._role = role;
    this._fileInput.disabled = !documentId;
    const roleName = role === 'question' ? 'question' : 'answer';
    this._uploadLabel.textContent = documentId
      ? `Upload ${roleName} WAV`
      : 'Save this document to add audio';
    this._fileInput.setAttribute('aria-label', `Upload ${roleName} WAV`);
    this._audio.setAttribute('aria-label', `${roleName} recording preview`);
    this._removeButton.setAttribute('aria-label', `Remove ${roleName} recording`);
  }

  setRecording(recording) {
    this.releasePreview();

    if (!recording) {
      this._filename.textContent = this._documentId ? 'No recording' : 'Save this document to attach a recording';
      this._audio.hidden = true;
      this._previewStatus.hidden = true;
      this._removeButton.hidden = true;
      return;
    }

    this._filename.textContent = recording.fileName;
    this._recordingUrl = URL.createObjectURL(recording.blob);
    this._audio.src = this._recordingUrl;
    this._audio.hidden = false;
    this._removeButton.hidden = false;
  }

  setSaving(isSaving) {
    this._fileInput.disabled = isSaving || !this._documentId;
    this._removeButton.disabled = isSaving;
    this._uploadLabel.textContent = isSaving ? 'Saving…' : 'Upload WAV';
  }

  stopPreview() {
    if (!this._audio.src) return;
    this._audio.pause();
    this._audio.currentTime = 0;
  }

  releasePreview() {
    this._audio.pause();
    this._audio.removeAttribute('src');
    this._audio.load();
    this._previewStatus.hidden = true;
    if (this._recordingUrl) URL.revokeObjectURL(this._recordingUrl);
    this._recordingUrl = null;
  }
}

customElements.define('recording-control', RecordingControl);

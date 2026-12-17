import { emitComponentEvent, sharedReset } from './shared.js';

/** Import and restore controls for portable conversation backup archives. */
class ConversationBackups extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.innerHTML = `
      <style>
        ${sharedReset}
        :host { font: .9rem system-ui, sans-serif; }
        .toolbar { display: flex; align-items: center; flex-wrap: wrap; gap: .65rem; margin: 0 0 1rem; }
        button { border: 2px solid #26344b; border-radius: .5rem; padding: .45rem .75rem; font-weight: 700; box-shadow: 2px 2px 0 #26344b; }
        .import { background: #c7e6ff; color: #26344b; }
        .confirm { background: #4f46e5; color: #fff; }
        .cancel { background: #fff; color: #475569; }
        .message { margin: 0; color: #64748b; font-size: .85rem; }
        .preview { border: 2px solid #26344b; background: #fff8db; box-shadow: 4px 4px 0 rgba(38,52,75,.22); border-radius: .75rem; padding: 1rem; margin-bottom: 1rem; }
        .preview[hidden] { display: none; }
        h3 { margin: 0 0 .4rem; font-size: 1rem; }
        p { margin: 0 0 .75rem; color: #475569; }
        .choices { display: flex; flex-wrap: wrap; gap: 1rem; margin: 0 0 .75rem; }
        label { display: flex; align-items: center; gap: .4rem; }
      </style>
      <div class="toolbar">
        <button type="button" class="import">Import backup</button>
        <input class="file" type="file" aria-label="Choose a Voiceover Reader backup ZIP" accept=".zip,.voiceover.zip,application/zip" hidden>
        <p class="message" role="status">Back up or restore a conversation with its WAV recordings.</p>
      </div>
      <section class="preview" hidden aria-live="polite">
        <h3>Review backup</h3>
        <p class="summary" role="status" aria-live="polite" aria-atomic="true"></p>
        <fieldset class="choices" hidden>
          <legend>This conversation already exists in this browser.</legend>
          <label><input type="radio" name="restore-mode" value="copy" checked> Keep both copies</label>
          <label><input type="radio" name="restore-mode" value="replace"> Replace the saved copy</label>
        </fieldset>
        <button type="button" class="confirm">Restore backup</button>
        <button type="button" class="cancel">Cancel</button>
      </section>
    `;
    this._file = this.shadowRoot.querySelector('.file');
    this._preview = this.shadowRoot.querySelector('.preview');
    this._summary = this.shadowRoot.querySelector('.summary');
    this._choices = this.shadowRoot.querySelector('.choices');
    this._message = this.shadowRoot.querySelector('.message');
    this._bundle = null;
  }

  connectedCallback() {
    this.shadowRoot.querySelector('.import').addEventListener('click', () => this._file.click());
    this._file.addEventListener('change', () => {
      const file = this._file.files?.[0];
      if (file) emitComponentEvent(this, 'archive-selected', { file });
      this._file.value = '';
    });
    this.shadowRoot.querySelector('.confirm').addEventListener('click', () => {
      const mode = this.shadowRoot.querySelector('input[name="restore-mode"]:checked')?.value || 'copy';
      emitComponentEvent(this, 'archive-restore', { bundle: this._bundle, mode });
    });
    this.shadowRoot.querySelector('.cancel').addEventListener('click', () => this.clearPreview());
  }

  showPreview(bundle, duplicate) {
    this._bundle = bundle;
    this._summary.textContent = `${bundle.document.title} · ${bundle.document.questionCount} questions · ${bundle.recordings.length} WAV recordings`;
    this._choices.hidden = !duplicate;
    this._preview.hidden = false;
    this._message.textContent = 'Check the backup details before restoring.';
  }

  clearPreview() {
    this._bundle = null;
    this._preview.hidden = true;
  }

  setStatus(message) {
    this._message.textContent = message;
  }
}

customElements.define('conversation-backups', ConversationBackups);

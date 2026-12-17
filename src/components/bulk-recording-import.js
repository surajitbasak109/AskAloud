import { sharedReset, emitComponentEvent } from './shared.js';

/** Matches a selected set of WAV files to question and answer positions. */
class BulkRecordingImport extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.innerHTML = `
      <style>
        ${sharedReset}
        :host { display: inline-block; width: auto; font-family: system-ui, sans-serif; }
        :host([hidden]) { display: none; }
        :host { flex: none; }
        .toolbar { display: flex; justify-content: flex-start; margin: 0; }
        .open { min-height: 2.1rem; border: 2px solid #26344b; border-radius: .5rem; box-shadow: 2px 2px 0 #26344b; padding: .3rem .6rem; background: #c7e6ff; color: #26344b; font: 700 .75rem system-ui, sans-serif; white-space: nowrap; }
        .open:hover { background: #a9d9ff; }
        .open:disabled { cursor: not-allowed; opacity: .55; }
        .open:focus-visible { outline: 3px solid #a5b4fc; outline-offset: 2px; }
        @media (pointer: coarse) { .open { min-height: 2.75rem; } }
        .file-input { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); }
        dialog { width: min(54rem, calc(100vw - 2rem)); max-height: min(85vh, 52rem); padding: 0; border: 3px solid #26344b; border-radius: 1rem; box-shadow: 8px 8px 0 rgba(15,23,42,.35); color: #1e293b; }
        dialog::backdrop { background: rgba(15,23,42,.55); }
        .dialog-content { display: flex; flex-direction: column; max-height: min(85vh, 52rem); padding: 1.5rem; }
        h2 { margin: 0 0 .4rem; font-size: 1.25rem; }
        .instructions { margin: 0 0 1rem; color: #64748b; font-size: .875rem; line-height: 1.5; }
        .summary { margin: 0 0 .75rem; color: #334155; font-size: .875rem; }
        .review-list { display: grid; gap: .5rem; overflow: auto; padding: .1rem .15rem .5rem 0; }
        .file-row { display: grid; grid-template-columns: minmax(10rem, 1fr) 9rem 7rem; align-items: center; gap: .6rem; padding: .65rem; border: 2px solid #26344b; border-radius: .6rem; background: #fff; box-shadow: 2px 2px 0 rgba(38,52,75,.18); }
        .file-name { overflow-wrap: anywhere; font-size: .8rem; }
        .map-field { display: grid; gap: .2rem; color: #64748b; font: 600 .7rem system-ui, sans-serif; }
        select, input[type="number"] { width: 100%; min-width: 0; border: 1px solid #cbd5e1; border-radius: .4rem; padding: .4rem; background: #fff; color: #1e293b; font: .8rem system-ui, sans-serif; }
        input[type="number"]:disabled { background: #f1f5f9; }
        .issues { margin: .5rem 0 0; color: #b45309; font-size: .8rem; }
        .errors { margin: .5rem 0 0; color: #be123c; font-size: .8rem; }
        .dialog-actions { display: flex; justify-content: flex-end; gap: .6rem; margin-top: 1rem; padding-top: 1rem; border-top: 1px solid #e2e8f0; }
        .dialog-actions button { border: 0; border-radius: .5rem; padding: .6rem .9rem; font-weight: 600; }
        .cancel { background: #f1f5f9; color: #334155; }
        .import { background: #4f46e5; color: #fff; }
        .import:hover { background: #4338ca; }
        .import:disabled { cursor: not-allowed; opacity: .55; }
        @media (max-width: 560px) {
          .file-row { grid-template-columns: 1fr 1fr; }
          .file-name { grid-column: 1 / -1; }
        }
      </style>
      <div class="toolbar">
        <button type="button" class="open" disabled>Import WAV set</button>
        <input class="file-input" type="file" aria-label="Select a set of WAV recordings" accept=".wav,audio/wav,audio/x-wav" multiple />
      </div>
      <dialog aria-labelledby="bulk-import-title" aria-describedby="bulk-import-instructions">
        <div class="dialog-content">
          <h2 id="bulk-import-title">Review WAV file matches</h2>
          <p class="instructions" id="bulk-import-instructions">Names like <code>question-001.wav</code> and <code>answer-001.wav</code> are matched automatically. Check each question number and role before importing. Choose “Skip” to leave a file out.</p>
          <p class="summary" role="status"></p>
          <div class="review-list"></div>
          <p class="issues" hidden></p>
          <p class="errors" role="alert" hidden></p>
          <div class="dialog-actions">
            <button type="button" class="cancel">Cancel</button>
            <button type="button" class="import" disabled>Import recordings</button>
          </div>
        </div>
      </dialog>
    `;

    this._documentId = null;
    this._questionCount = 0;
    this._existingRecordings = [];
    this._files = [];
    this._importing = false;
    this._fileInput = this.shadowRoot.querySelector('.file-input');
    this._openButton = this.shadowRoot.querySelector('.open');
    this._dialog = this.shadowRoot.querySelector('dialog');
    this._summary = this.shadowRoot.querySelector('.summary');
    this._reviewList = this.shadowRoot.querySelector('.review-list');
    this._issues = this.shadowRoot.querySelector('.issues');
    this._errors = this.shadowRoot.querySelector('.errors');
    this._importButton = this.shadowRoot.querySelector('.import');
  }

  connectedCallback() {
    this._openButton.addEventListener('click', () => this._fileInput.click());
    this._fileInput.addEventListener('change', () => this.handleFileSelection());
    this.shadowRoot.querySelector('.cancel').addEventListener('click', () => this._dialog.close());
    this._importButton.addEventListener('click', () => this.importSelectedFiles());
  }

  setContext(documentId, questionCount, recordings = []) {
    this._documentId = documentId;
    this._questionCount = questionCount;
    this._existingRecordings = recordings;
    this._openButton.disabled = !documentId || questionCount < 1 || this._importing;
  }

  setRecordings(recordings) {
    this._existingRecordings = recordings;
    if (this._files.length) this.updateReviewSummary();
  }

  setImporting(isImporting) {
    this._importing = isImporting;
    this._openButton.disabled = !this._documentId || this._questionCount < 1 || isImporting;
    this._importButton.disabled = isImporting || !this.getValidation().valid;
    this._importButton.textContent = isImporting ? 'Importing…' : 'Import recordings';
  }

  completeImport() {
    this.setImporting(false);
    this._dialog.close();
    this._files = [];
    this._fileInput.value = '';
  }

  handleFileSelection() {
    const selectedFiles = Array.from(this._fileInput.files);
    this._fileInput.value = '';
    if (!selectedFiles.length) return;

    this._files = this.suggestMatches(selectedFiles);
    this.renderFileRows();
    this.updateReviewSummary();
    this._dialog.showModal();
  }

  suggestMatches(files) {
    const usedSlots = new Set();

    return files.map((file) => {
      const wavFile = /\.wav$/i.test(file.name);
      const match = file.name.match(/^(question|answer)-(\d+)\.wav$/i);
      if (!wavFile) {
        return { file, role: '', questionNumber: '', note: 'Not a WAV file.' };
      }
      if (!match) {
        return { file, role: '', questionNumber: '', note: 'Name not recognized; assign manually or skip.' };
      }

      const role = match[1].toLowerCase();
      const questionNumber = Number(match[2]);
      if (!Number.isInteger(questionNumber) || questionNumber < 1 || questionNumber > this._questionCount) {
        return { file, role, questionNumber: String(questionNumber), note: 'Question number is outside this document.' };
      }

      const slotKey = `${questionNumber}:${role}`;
      if (usedSlots.has(slotKey)) {
        return { file, role: '', questionNumber: '', note: 'Duplicate automatic match; assign this file elsewhere or skip it.' };
      }

      usedSlots.add(slotKey);
      return { file, role, questionNumber: String(questionNumber), note: '' };
    });
  }

  renderFileRows() {
    this._reviewList.replaceChildren();

    this._files.forEach((entry, index) => {
      const row = window.document.createElement('div');
      const fileName = window.document.createElement('span');
      const roleSelect = window.document.createElement('select');
      const questionNumber = window.document.createElement('input');
      const roleLabel = window.document.createElement('label');
      const roleCaption = window.document.createElement('span');
      const numberLabel = window.document.createElement('label');
      const numberCaption = window.document.createElement('span');

      row.className = 'file-row';
      fileName.className = 'file-name';
      fileName.textContent = entry.file.name;

      roleSelect.setAttribute('aria-label', `Role for ${entry.file.name}`);
      roleSelect.add(new Option('Skip file', ''));
      roleSelect.add(new Option('Question', 'question'));
      roleSelect.add(new Option('Answer', 'answer'));
      roleSelect.value = entry.role;
      roleSelect.addEventListener('change', () => {
        this._files[index].role = roleSelect.value;
        this._files[index].note = '';
        questionNumber.disabled = !roleSelect.value;
        this.updateReviewSummary();
      });

      questionNumber.type = 'number';
      questionNumber.min = '1';
      questionNumber.max = String(this._questionCount);
      questionNumber.step = '1';
      questionNumber.value = entry.questionNumber;
      questionNumber.disabled = !entry.role;
      questionNumber.setAttribute('aria-label', `Question number for ${entry.file.name}`);
      questionNumber.addEventListener('input', () => {
        this._files[index].questionNumber = questionNumber.value;
        this._files[index].note = '';
        this.updateReviewSummary();
      });

      roleLabel.className = 'map-field';
      roleCaption.textContent = 'Use as';
      roleLabel.append(roleCaption, roleSelect);
      numberLabel.className = 'map-field';
      numberCaption.textContent = 'Question #';
      numberLabel.append(numberCaption, questionNumber);
      row.append(fileName, roleLabel, numberLabel);
      this._reviewList.append(row);
    });
  }

  getValidation() {
    const assignments = [];
    const errors = [];
    const assignedSlots = new Set();
    const usedFileIndexes = new Set();

    this._files.forEach((entry, fileIndex) => {
      if (!entry.role) return;
      if (!/\.wav$/i.test(entry.file.name)) {
        errors.push(`${entry.file.name} is not a WAV file.`);
        return;
      }

      const questionNumber = Number(entry.questionNumber);
      if (!Number.isInteger(questionNumber) || questionNumber < 1 || questionNumber > this._questionCount) {
        errors.push(`${entry.file.name} needs a question number from 1 to ${this._questionCount}.`);
        return;
      }

      const slotKey = `${questionNumber}:${entry.role}`;
      if (assignedSlots.has(slotKey)) {
        errors.push(`More than one file is assigned to ${entry.role} ${questionNumber}.`);
        return;
      }

      assignedSlots.add(slotKey);
      usedFileIndexes.add(fileIndex);
      assignments.push({
        file: entry.file,
        role: entry.role,
        questionIndex: questionNumber - 1,
      });
    });

    const replacedCount = assignments.filter((assignment) => this._existingRecordings.some((recording) => (
      recording.questionIndex === assignment.questionIndex && recording.role === assignment.role
    ))).length;
    const availableSlots = new Set([
      ...this._existingRecordings.map((recording) => `${recording.questionIndex + 1}:${recording.role}`),
      ...assignedSlots,
    ]);

    return {
      assignments,
      errors,
      unmatchedCount: this._files.length - usedFileIndexes.size,
      textToSpeechCount: (this._questionCount * 2) - availableSlots.size,
      replacedCount,
      valid: assignments.length > 0 && errors.length === 0,
    };
  }

  updateReviewSummary() {
    const validation = this.getValidation();
    this._summary.textContent = `${validation.assignments.length} matched · ${validation.unmatchedCount} unmatched file(s) · ${validation.textToSpeechCount} part(s) will use text-to-speech`;
    if (validation.replacedCount) {
      this._summary.textContent += ` · ${validation.replacedCount} existing recording(s) will be replaced`;
    }

    this._issues.hidden = !this._files.some((entry) => entry.note);
    this._issues.textContent = this._files
      .filter((entry) => entry.note)
      .map((entry) => `${entry.file.name}: ${entry.note}`)
      .join(' ');
    this._errors.hidden = validation.errors.length === 0;
    this._errors.textContent = validation.errors.join(' ');
    this._importButton.disabled = this._importing || !validation.valid;
  }

  importSelectedFiles() {
    const validation = this.getValidation();
    this.updateReviewSummary();
    if (!validation.valid || !this._documentId) return;

    this.setImporting(true);
    emitComponentEvent(this, 'recordings-import', {
      documentId: this._documentId,
      recordings: validation.assignments,
    });
  }
}

customElements.define('bulk-recording-import', BulkRecordingImport);

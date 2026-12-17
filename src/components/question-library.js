import { sharedReset, emitComponentEvent } from './shared.js';

/** Lists saved Markdown documents and emits open/delete requests. */
class QuestionLibrary extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.innerHTML = `
      <style>
        ${sharedReset}
        :host { font-family: system-ui, sans-serif; }
        :host([hidden]) { display: none; }
        section { background: #fffdf5; border: 2px solid #26344b; border-radius: 1rem; box-shadow: 6px 6px 0 rgba(38,52,75,.24); padding: 1.5rem; }
        h2 { margin: 0 0 .5rem; font-size: 1.25rem; color: #1e293b; }
        .intro { margin: 0 0 1.25rem; color: #64748b; font-size: .9rem; }
        .storage-status { margin: 0 0 1rem; color: #64748b; font-size: .8rem; }
        .message { padding: 1rem; color: #64748b; background: #f8fafc; border-radius: .75rem; }
        .list { display: grid; gap: .75rem; }
        article { display: flex; flex-wrap: wrap; align-items: center; gap: .75rem; padding: 1rem; border: 2px solid #26344b; border-radius: .75rem; background: #fff; box-shadow: 3px 3px 0 rgba(38,52,75,.2); }
        .details { flex: 1; min-width: 12rem; }
        .title { margin: 0 0 .25rem; color: #1e293b; font-weight: 600; overflow-wrap: anywhere; }
        .summary { margin: 0; color: #64748b; font-size: .85rem; }
        button { border: 2px solid #26344b; border-radius: .5rem; padding: .45rem .75rem; font-weight: 700; box-shadow: 2px 2px 0 #26344b; }
        .open { background: #4f46e5; color: white; }
        .open:hover { background: #4338ca; }
        .delete { background: #f1f5f9; color: #475569; }
        .delete:hover { background: #e2e8f0; }
        .export { background: #ffedd5; color: #9a3412; }
        .export:hover { background: #fed7aa; }
      </style>
      <section aria-labelledby="saved-documents-title">
        <h2 id="saved-documents-title">Saved Questions</h2>
        <p class="intro">Your uploaded Markdown conversations are saved in this browser.</p>
        <conversation-backups></conversation-backups>
        <p class="intro">Exported ZIP backups contain the Markdown and WAV recordings. Store them on your device or personal cloud drive to keep a copy outside this browser.</p>
        <p class="storage-status" role="status"></p>
        <p class="message" role="status">Loading saved questions…</p>
        <div class="list"></div>
      </section>
    `;
    this._message = this.shadowRoot.querySelector('.message');
    this._storageStatus = this.shadowRoot.querySelector('.storage-status');
    this._list = this.shadowRoot.querySelector('.list');
  }

  setLoading() {
    this._message.hidden = false;
    this._message.textContent = 'Loading saved questions…';
    this._list.replaceChildren();
  }

  setError(message) {
    this._message.hidden = false;
    this._message.textContent = message;
    this._list.replaceChildren();
  }

  setStorageStatus({ usage, quota, persisted }) {
    const usageText = Number.isFinite(usage) && Number.isFinite(quota)
      ? `Approximate storage: ${formatBytes(usage)} used of ${formatBytes(quota)}.`
      : 'Storage usage estimate is unavailable.';
    const persistenceText = persisted === true
      ? ' Persistent storage was granted by the browser; keep a separate backup for important files.'
      : persisted === false
        ? ' The browser may clear this data under storage pressure; keep original files somewhere safe.'
        : ' Persistent storage status is unavailable; keep original files somewhere safe.';

    this._storageStatus.textContent = usageText + persistenceText;
  }

  setDocuments(documents) {
    this._list.replaceChildren();
    this._message.hidden = documents.length > 0;
    this._message.textContent = documents.length
      ? ''
      : 'No saved questions yet. Upload a Markdown file and it will appear here.';

    for (const document of documents) {
      this._list.append(this.createDocumentRow(document));
    }
  }

  createDocumentRow(document) {
    const row = window.document.createElement('article');
    const details = window.document.createElement('div');
    const title = window.document.createElement('h3');
    const summary = window.document.createElement('p');
    const openButton = window.document.createElement('button');
    const exportButton = window.document.createElement('button');
    const deleteButton = window.document.createElement('button');
    const savedDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })
      .format(new Date(document.savedAt));

    details.className = 'details';
    title.className = 'title';
    title.textContent = document.title;
    summary.className = 'summary';
    summary.textContent = `${document.questionCount} questions · Saved ${savedDate}`;
    openButton.type = 'button';
    openButton.className = 'open';
    openButton.textContent = 'Open';
    openButton.setAttribute('aria-label', `Open ${document.title}`);
    openButton.addEventListener('click', () => {
      emitComponentEvent(this, 'open-document', { id: document.id });
    });
    exportButton.type = 'button';
    exportButton.className = 'export';
    exportButton.textContent = 'Export backup';
    exportButton.setAttribute('aria-label', `Export backup for ${document.title}`);
    exportButton.addEventListener('click', () => {
      emitComponentEvent(this, 'export-document', { id: document.id });
    });
    deleteButton.type = 'button';
    deleteButton.className = 'delete';
    deleteButton.textContent = 'Delete';
    deleteButton.setAttribute('aria-label', `Delete ${document.title}`);
    deleteButton.addEventListener('click', () => {
      emitComponentEvent(this, 'delete-document', { id: document.id });
    });

    details.append(title, summary);
    row.append(details, openButton, exportButton, deleteButton);
    return row;
  }
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} bytes`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(1)} ${units[unitIndex]}`;
}

customElements.define('question-library', QuestionLibrary);

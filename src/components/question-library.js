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
        section { background: #fff; border-radius: 1rem; box-shadow: 0 1px 3px rgba(0,0,0,.08); padding: 1.5rem; }
        h2 { margin: 0 0 .5rem; font-size: 1.25rem; color: #1e293b; }
        .intro { margin: 0 0 1.25rem; color: #64748b; font-size: .9rem; }
        .message { padding: 1rem; color: #64748b; background: #f8fafc; border-radius: .75rem; }
        .list { display: grid; gap: .75rem; }
        article { display: flex; flex-wrap: wrap; align-items: center; gap: .75rem; padding: 1rem; border: 1px solid #e2e8f0; border-radius: .75rem; }
        .details { flex: 1; min-width: 12rem; }
        .title { margin: 0 0 .25rem; color: #1e293b; font-weight: 600; overflow-wrap: anywhere; }
        .summary { margin: 0; color: #64748b; font-size: .85rem; }
        button { border: 0; border-radius: .5rem; padding: .55rem .9rem; font-weight: 600; }
        .open { background: #4f46e5; color: white; }
        .open:hover { background: #4338ca; }
        .delete { background: #f1f5f9; color: #475569; }
        .delete:hover { background: #e2e8f0; }
      </style>
      <section aria-labelledby="saved-documents-title">
        <h2 id="saved-documents-title">Saved Questions</h2>
        <p class="intro">Your uploaded Markdown conversations are saved in this browser.</p>
        <p class="message" role="status">Loading saved questions…</p>
        <div class="list"></div>
      </section>
    `;
    this._message = this.shadowRoot.querySelector('.message');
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
    openButton.addEventListener('click', () => {
      emitComponentEvent(this, 'open-document', { id: document.id });
    });
    deleteButton.type = 'button';
    deleteButton.className = 'delete';
    deleteButton.textContent = 'Delete';
    deleteButton.addEventListener('click', () => {
      emitComponentEvent(this, 'delete-document', { id: document.id });
    });

    details.append(title, summary);
    row.append(details, openButton, deleteButton);
    return row;
  }
}

customElements.define('question-library', QuestionLibrary);

import { sharedReset, emitComponentEvent } from './shared.js';

/** File picker UI. Emits the selected File for the application to process. */
class MarkdownUpload extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.innerHTML = `
      <style>
        ${sharedReset}
        label { display: inline-block; background: #4f46e5; color: #fff; font: 700 .875rem system-ui, sans-serif; padding: .45rem .8rem; border: 2px solid #26344b; border-radius: .55rem; box-shadow: 2px 2px 0 #26344b; cursor: pointer; }
        label:hover { background: #4338ca; }
        label:active { transform: translate(1px,1px); box-shadow: 1px 1px 0 #26344b; }
        input { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); }
        input:focus-visible + span { outline: 2px solid #1e293b; outline-offset: 3px; }
      </style>
      <label>
        <input type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" />
        <span>Upload Markdown</span>
      </label>
    `;
  }

  connectedCallback() {
    this.shadowRoot.querySelector('input').addEventListener('change', (event) => {
      const file = event.target.files[0];
      if (file) emitComponentEvent(this, 'file-selected', { file });
      event.target.value = '';
    });
  }
}

customElements.define('markdown-upload', MarkdownUpload);

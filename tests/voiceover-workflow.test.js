import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';

globalThis.window = {};
window.indexedDB = globalThis.indexedDB;

const sampleMarkdown = `---\ntitle: Backup test\n---\n\n<!-- Q -->\nQuestion one?\n\n<!-- A -->\nAnswer one.\n\n<!-- Q -->\nQuestion two?\n\n<!-- A -->\nAnswer two.`;

function openDatabase(version) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('voiceover-reader', version);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('documents')) {
        request.result.createObjectStore('documents', { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function makeWav(name, content = 'wav-data') {
  const payload = new TextEncoder().encode(content);
  const bytes = new Uint8Array(44 + payload.length);
  const view = new DataView(bytes.buffer);
  const writeText = (offset, text) => [...text].forEach((character, index) => {
    bytes[offset + index] = character.charCodeAt(0);
  });
  writeText(0, 'RIFF');
  view.setUint32(4, bytes.length - 8, true);
  writeText(8, 'WAVE');
  writeText(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 44100, true);
  view.setUint32(28, 88200, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeText(36, 'data');
  view.setUint32(40, payload.length, true);
  bytes.set(payload, 44);
  const file = new Blob([bytes], { type: 'audio/wav' });
  Object.defineProperty(file, 'name', { value: name });
  return file;
}

test('migrates v1 documents and restores backups atomically with their WAV mappings', async () => {
  const legacyDb = await openDatabase(1);
  const legacyTransaction = legacyDb.transaction('documents', 'readwrite');
  legacyTransaction.objectStore('documents').put({
    id: 'legacy-document',
    fileName: 'legacy.md',
    title: 'Legacy document',
    author: '',
    date: '',
    questionCount: 1,
    markdown: '<!-- Q -->\nOld question\n\n<!-- A -->\nOld answer',
    savedAt: new Date().toISOString(),
  });
  await new Promise((resolve, reject) => {
    legacyTransaction.oncomplete = resolve;
    legacyTransaction.onerror = () => reject(legacyTransaction.error);
  });
  legacyDb.close();

  const store = await import('../src/storage/document-store.js');
  const legacy = await store.getDocument('legacy-document');
  assert.equal(legacy.title, 'Legacy document');
  assert.equal((await store.listDocuments()).length, 1);

  const document = await store.saveDocument({
    fileName: 'backup-test.md',
    markdown: sampleMarkdown,
    metadata: { title: 'Backup test' },
    questionCount: 2,
  });
  await store.saveRecording({
    documentId: document.id,
    questionIndex: 1,
    role: 'answer',
    file: makeWav('answer-002.wav'),
  });
  await store.saveRecording({
    documentId: document.id,
    questionIndex: 0,
    role: 'question',
    file: makeWav('question-001.wav', 'first-version'),
  });
  await store.saveRecording({
    documentId: document.id,
    questionIndex: 0,
    role: 'question',
    file: makeWav('question-001.wav', 'replacement'),
  });
  assert.equal((await store.listRecordings(document.id)).length, 2);
  assert.equal((await store.getRecording(document.id, 0, 'question')).blob.size, 44 + 'replacement'.length);
  await store.deleteRecording(document.id, 0, 'question');
  assert.equal((await store.getRecording(document.id, 0, 'question')), null);

  const originalRecordings = await store.listRecordings(document.id);
  const { createConversationArchive, readConversationArchive } = await import('../src/storage/conversation-archive.js');
  const archiveBlob = await createConversationArchive(document, originalRecordings);
  const bundle = await readConversationArchive(archiveBlob);
  assert.equal(bundle.document.questionCount, 2);
  assert.equal(bundle.recordings[0].questionIndex, 1);
  assert.equal(bundle.recordings[0].role, 'answer');
  assert.equal(bundle.recordings[0].fileName, 'answer-002.wav');

  await store.importDocumentBundle({
    document: { ...bundle.document, id: 'restored-copy' },
    recordings: bundle.recordings,
  });
  assert.equal((await store.listRecordings('restored-copy')).length, 1);

  const replacement = {
    document: { ...bundle.document, id: document.id, title: 'Restored title' },
    recordings: [{
      ...bundle.recordings[0],
      questionIndex: 0,
      role: 'question',
      fileName: 'question-001.wav',
    }],
  };
  await store.importDocumentBundle({
    ...replacement,
    replaceDocumentId: document.id,
  });
  assert.equal((await store.getDocument(document.id)).title, 'Restored title');
  const replacedRecordings = await store.listRecordings(document.id);
  assert.equal(replacedRecordings.length, 1);
  assert.equal(replacedRecordings[0].questionIndex, 0);
  assert.equal(replacedRecordings[0].role, 'question');

  await assert.rejects(
    readConversationArchive(new Blob(['not a zip'])),
    /valid Voiceover Reader backup ZIP/,
  );
  const malformedWavArchive = await createConversationArchive(document, [{
    questionIndex: 0,
    role: 'question',
    fileName: 'broken.wav',
    blob: new Blob(['not a wave']),
  }]);
  await assert.rejects(readConversationArchive(malformedWavArchive), /not a valid WAV file/);
  assert.equal((await store.getDocument(document.id)).title, 'Restored title');

  const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { storage: {
      estimate: async () => ({ usage: 120, quota: 1000 }),
      persisted: async () => false,
      persist: async () => false,
    } },
  });
  try {
    const storageStatus = await store.getStorageStatus();
    assert.equal(storageStatus.usage, 120);
    assert.equal(storageStatus.persisted, false);
    assert.equal(await store.requestPersistentStorage(), false);
  } finally {
    if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
    else delete globalThis.navigator;
  }

  await store.deleteDocument('restored-copy');
  assert.equal(await store.getDocument('restored-copy'), null);
  assert.deepEqual(await store.listRecordings('restored-copy'), []);
});

test('plays recorded and speech segments in sequence and completes once', async () => {
  const played = [];
  globalThis.URL.createObjectURL = () => 'blob:test';
  globalThis.URL.revokeObjectURL = () => {};
  globalThis.Audio = class {
    constructor() { this.listeners = {}; }
    addEventListener(name, callback) { this.listeners[name] = callback; }
    set src(value) { this.source = value; }
    play() {
      played.push('recording');
      queueMicrotask(() => this.listeners.ended?.());
      return Promise.resolve();
    }
    pause() {}
    removeAttribute() {}
    load() {}
  };
  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) { this.text = text; }
  };
  window.speechSynthesis = {
    getVoices: () => [],
    speak(utterance) {
      played.push(utterance.text);
      queueMicrotask(() => utterance.onend?.());
    },
    cancel() {},
    pause() {},
    resume() {},
  };

  const { PlaybackController } = await import('../src/playback/playback-controller.js');
  const controller = new PlaybackController();
  await new Promise((resolve, reject) => {
    controller.playSequence([
      { type: 'recording', blob: new Blob(['wav']) },
      { type: 'speech', text: 'Answer fallback' },
    ], {
      rate: 1,
      onComplete: resolve,
      onError: reject,
    });
  });
  assert.deepEqual(played, ['recording', 'Answer fallback']);
});

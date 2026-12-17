const DATABASE_NAME = 'voiceover-reader';
const DATABASE_VERSION = 2;
const DOCUMENT_STORE = 'documents';
const RECORDING_STORE = 'recordings';
const RECORDINGS_BY_DOCUMENT = 'by-document';

let databasePromise;

function openDatabase() {
  if (!('indexedDB' in window)) {
    return Promise.reject(new Error('This browser does not support IndexedDB.'));
  }

  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(DOCUMENT_STORE)) {
          database.createObjectStore(DOCUMENT_STORE, { keyPath: 'id' });
        }
        if (!database.objectStoreNames.contains(RECORDING_STORE)) {
          const recordings = database.createObjectStore(RECORDING_STORE, {
            keyPath: ['documentId', 'questionIndex', 'role'],
          });
          recordings.createIndex(RECORDINGS_BY_DOCUMENT, 'documentId');
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Could not open saved questions.'));
      request.onblocked = () => reject(new Error('Saved questions are busy in another tab. Close the other tab and try again.'));
    }).catch((error) => {
      databasePromise = null;
      throw error;
    });
  }

  return databasePromise;
}

function completeTransaction(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('Could not update saved questions.'));
    transaction.onabort = () => reject(transaction.error || new Error('The saved questions update was cancelled.'));
  });
}

function createId() {
  return globalThis.crypto?.randomUUID?.()
    || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export async function saveDocument({ fileName, markdown, metadata, questionCount }) {
  const database = await openDatabase();
  const document = {
    id: createId(),
    fileName,
    title: metadata.title || fileName.replace(/\.[^.]+$/, ''),
    author: metadata.author || '',
    date: metadata.date || '',
    questionCount,
    markdown,
    savedAt: new Date().toISOString(),
  };

  const transaction = database.transaction(DOCUMENT_STORE, 'readwrite');
  transaction.objectStore(DOCUMENT_STORE).add(document);
  await completeTransaction(transaction).catch(throwHelpfulStorageError);
  return document;
}

/** Store or replace the WAV for a document question or answer. */
export async function saveRecording({ documentId, questionIndex, role, file }) {
  const [recording] = await saveRecordings([{ documentId, questionIndex, role, file }]);
  return recording;
}

/** Store or replace several WAVs in one transaction. */
export async function saveRecordings(recordings) {
  if (!recordings.length) return [];

  const normalizedRecordings = recordings.map(createRecordingRecord);
  const database = await openDatabase();
  const transaction = database.transaction(RECORDING_STORE, 'readwrite');
  const store = transaction.objectStore(RECORDING_STORE);
  for (const recording of normalizedRecordings) store.put(recording);
  await completeTransaction(transaction).catch(throwHelpfulStorageError);
  return normalizedRecordings;
}

/** Save a restored document and all of its recordings in one atomic transaction. */
export async function importDocumentBundle({ document, recordings, replaceDocumentId = null }) {
  const database = await openDatabase();
  const transaction = database.transaction([DOCUMENT_STORE, RECORDING_STORE], 'readwrite');
  const documents = transaction.objectStore(DOCUMENT_STORE);
  const recordingStore = transaction.objectStore(RECORDING_STORE);
  const save = () => {
    if (replaceDocumentId) documents.delete(replaceDocumentId);
    documents.put(document);
    for (const recording of recordings) {
      recordingStore.put({ ...recording, documentId: document.id });
    }
  };

  if (replaceDocumentId) {
    const keysRequest = recordingStore.index(RECORDINGS_BY_DOCUMENT).getAllKeys(replaceDocumentId);
    keysRequest.onsuccess = () => {
      for (const key of keysRequest.result) recordingStore.delete(key);
      save();
    };
    keysRequest.onerror = () => transaction.abort();
  } else {
    save();
  }

  await completeTransaction(transaction).catch(throwHelpfulStorageError);
  return document;
}

function createRecordingRecord({ documentId, questionIndex, role, file }) {
  if (!documentId) throw new TypeError('A saved document is required for WAV recordings.');
  if (!Number.isInteger(questionIndex) || questionIndex < 0) {
    throw new TypeError('Question index must be a non-negative integer.');
  }
  if (role !== 'question' && role !== 'answer') {
    throw new TypeError('Recording role must be question or answer.');
  }
  if (!file || !/\.wav$/i.test(file.name || '')) {
    throw new TypeError('Choose a WAV file.');
  }

  return {
    documentId,
    questionIndex,
    role,
    blob: file,
    fileName: file.name,
    mimeType: file.type || 'audio/wav',
    size: file.size,
    savedAt: new Date().toISOString(),
  };
}

export async function getRecording(documentId, questionIndex, role) {
  const database = await openDatabase();
  const transaction = database.transaction(RECORDING_STORE, 'readonly');
  const request = transaction.objectStore(RECORDING_STORE)
    .get([documentId, questionIndex, role]);

  return requestResult(request, 'Could not load this recording.');
}

export async function listRecordings(documentId) {
  const database = await openDatabase();
  const transaction = database.transaction(RECORDING_STORE, 'readonly');
  const request = transaction.objectStore(RECORDING_STORE)
    .index(RECORDINGS_BY_DOCUMENT)
    .getAll(documentId);

  return requestResult(request, 'Could not load the document recordings.');
}

export async function deleteRecording(documentId, questionIndex, role) {
  const database = await openDatabase();
  const transaction = database.transaction(RECORDING_STORE, 'readwrite');
  transaction.objectStore(RECORDING_STORE)
    .delete([documentId, questionIndex, role]);
  await completeTransaction(transaction).catch(throwHelpfulStorageError);
}

export async function listDocuments() {
  const database = await openDatabase();
  const transaction = database.transaction(DOCUMENT_STORE, 'readonly');
  const request = transaction.objectStore(DOCUMENT_STORE).getAll();

  const documents = await requestResult(request, 'Could not load saved questions.');
  documents.sort((left, right) => right.savedAt.localeCompare(left.savedAt));
  return documents;
}

export async function getDocument(id) {
  const database = await openDatabase();
  const transaction = database.transaction(DOCUMENT_STORE, 'readonly');
  const request = transaction.objectStore(DOCUMENT_STORE).get(id);

  return requestResult(request, 'Could not open the saved document.');
}

export async function deleteDocument(id) {
  const database = await openDatabase();
  const transaction = database.transaction([DOCUMENT_STORE, RECORDING_STORE], 'readwrite');
  const documents = transaction.objectStore(DOCUMENT_STORE);
  const recordings = transaction.objectStore(RECORDING_STORE);
  const recordingKeys = recordings.index(RECORDINGS_BY_DOCUMENT).getAllKeys(id);

  recordingKeys.onsuccess = () => {
    for (const key of recordingKeys.result) recordings.delete(key);
  };
  documents.delete(id);
  await completeTransaction(transaction).catch(throwHelpfulStorageError);
}

/** Return approximate usage and whether the browser granted persistent storage. */
export async function getStorageStatus() {
  const storage = navigator.storage;
  if (!storage) return { usage: null, quota: null, persisted: null };

  const [estimate, persisted] = await Promise.all([
    storage.estimate?.().catch(() => null) ?? null,
    storage.persisted?.().catch(() => null) ?? null,
  ]);

  return {
    usage: estimate?.usage ?? null,
    quota: estimate?.quota ?? null,
    persisted,
  };
}

/** Ask once after a user saves content; browsers may decline this request. */
export async function requestPersistentStorage() {
  if (!navigator.storage?.persist) return null;
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

function requestResult(request, fallbackMessage) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result ?? null);
    request.onerror = () => reject(request.error || new Error(fallbackMessage));
  });
}

function throwHelpfulStorageError(error) {
  if (error?.name === 'QuotaExceededError') {
    throw new Error('Browser storage is full. Delete unused saved documents or recordings, or try a smaller file.');
  }
  throw error;
}

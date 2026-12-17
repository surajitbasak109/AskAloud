const DATABASE_NAME = 'voiceover-reader';
const DATABASE_VERSION = 1;
const DOCUMENT_STORE = 'documents';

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
  await completeTransaction(transaction);
  return document;
}

export async function listDocuments() {
  const database = await openDatabase();
  const transaction = database.transaction(DOCUMENT_STORE, 'readonly');
  const request = transaction.objectStore(DOCUMENT_STORE).getAll();

  return new Promise((resolve, reject) => {
    request.onsuccess = () => {
      const documents = request.result;
      documents.sort((left, right) => right.savedAt.localeCompare(left.savedAt));
      resolve(documents);
    };
    request.onerror = () => reject(request.error || new Error('Could not load saved questions.'));
  });
}

export async function getDocument(id) {
  const database = await openDatabase();
  const transaction = database.transaction(DOCUMENT_STORE, 'readonly');
  const request = transaction.objectStore(DOCUMENT_STORE).get(id);

  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error || new Error('Could not open the saved document.'));
  });
}

export async function deleteDocument(id) {
  const database = await openDatabase();
  const transaction = database.transaction(DOCUMENT_STORE, 'readwrite');
  transaction.objectStore(DOCUMENT_STORE).delete(id);
  await completeTransaction(transaction);
}

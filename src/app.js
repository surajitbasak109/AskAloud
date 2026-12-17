import './components/index.js';
import { parseConversationMarkdown, renderMarkdown } from './markdown.js';
import { PlaybackController } from './playback/playback-controller.js';
import { bindQuestionArrowNavigation } from './keyboard-navigation.js';
import {
  deleteDocument,
  deleteRecording,
  getDocument,
  importDocumentBundle,
  getStorageStatus,
  listDocuments,
  listRecordings,
  requestPersistentStorage,
  saveDocument,
  saveRecording,
  saveRecordings,
} from './storage/document-store.js';
import { createConversationArchive, downloadArchive, readConversationArchive } from './storage/conversation-archive.js';
import { getCurrentRoute, navigateToReader, navigateToSample, watchRouteChanges } from './router.js';

// ---------- Application state ----------
// Each conversation item has the shape { q, a }.
let conversation = [];
let currentIndex = 0;
let playing = false;
let speechRate = 1;
let activeDocumentId = null;
let recordings = [];
const playbackController = new PlaybackController();

// The application communicates through each component's public API.
const headerEl = document.querySelector('voiceover-header');
const welcomeEl = document.querySelector('voiceover-welcome');
const readerEl = document.querySelector('voiceover-reader');
const footerEl = document.querySelector('voiceover-footer');
const markdownUploadEl = document.querySelector('markdown-upload');
const questionLibraryEl = document.querySelector('question-library');
const backupControlsEl = questionLibraryEl.shadowRoot.querySelector('conversation-backups');
const appAnnouncerEl = document.querySelector('#app-announcer');

function announcePage(message) {
  appAnnouncerEl.textContent = message;
}

// ---------- Example conversation ----------
const SAMPLE_MD = `---
title: "Getting Started with Voiceovers"
author: "Surajit Basak"
date: "2026-12-17"
language: "en"
description: "A short sample Q&A conversation"
---

<!-- Q -->
## What is this application?
It reads a **question-and-answer** conversation aloud.

<!-- A -->
This is a voiceover reader. It gives you:

- A fixed question on the left
- A scrollable answer on the right
  - nested bullets work too
  - and code blocks:

\`\`\`js
const greeting = 'hello';
console.log(greeting);
\`\`\`

<!-- Q -->
How do I add my own content?

<!-- A -->
Click Upload Markdown and choose a file that uses the Q and A comment markers, with optional metadata at the top of the file.

<!-- Q -->
Can I control the voice?

<!-- A -->
Yes! You can change the speaking speed and choose any voice installed on your system. Playback automatically moves to the next question after each answer finishes.
`;

// ---------- Rendering one frame ----------
// Render the selected item through the reader component's public API.
function showFrame(index) {
  if (index < 0 || index >= conversation.length) return;
  currentIndex = index;
  readerEl.showFrame(
    index,
    conversation.length,
    renderMarkdown(conversation[index].q),
    renderMarkdown(conversation[index].a || '(No answer provided.)'),
    activeDocumentId,
    recordings
  );
  readerEl.setProgress((index + 1) + ' / ' + conversation.length);
  footerEl.setNavigation(index, conversation.length);
}

function loadDocument(metadata, questionsAndAnswers, savedDocument = null, savedRecordings = []) {
  conversation = questionsAndAnswers;
  currentIndex = 0;
  activeDocumentId = savedDocument?.id || null;
  recordings = savedRecordings;
  playing = false;
  playbackController.stop();
  readerEl.stopRecordingPreviews();
  headerEl.setMeta(metadata);
  welcomeEl.hidden = true;
  questionLibraryEl.hidden = true;
  readerEl.hidden = false;
  readerEl.setPlaying(false);
  readerEl.setRecordingContext(activeDocumentId, conversation.length, recordings);
  showFrame(0);
  announcePage(`Conversation opened. ${conversation.length} questions available.`);
}

function showWelcome() {
  stopPlayback();
  footerEl.setNavigation(-1, 0);
  readerEl.setRecordingContext(null, 0, []);
  headerEl.setMeta({});
  welcomeEl.hidden = false;
  questionLibraryEl.hidden = true;
  readerEl.hidden = true;
  announcePage('Home page. Upload a Markdown conversation or load the example.');
}

async function showQuestionLibrary() {
  stopPlayback();
  footerEl.setNavigation(-1, 0);
  readerEl.setRecordingContext(null, 0, []);
  headerEl.setMeta({});
  welcomeEl.hidden = true;
  questionLibraryEl.hidden = false;
  readerEl.hidden = true;
  questionLibraryEl.setLoading();
  announcePage('Questions page. Loading saved conversations.');

  try {
    const [documents, storageStatus] = await Promise.all([
      listDocuments(),
      getStorageStatus(),
    ]);
    if (getCurrentRoute().name === 'questions') {
      questionLibraryEl.setDocuments(documents);
      questionLibraryEl.setStorageStatus(storageStatus);
      announcePage(`Questions page. ${documents.length} saved ${documents.length === 1 ? 'conversation' : 'conversations'}.`);
    }
  } catch (error) {
    if (getCurrentRoute().name === 'questions') questionLibraryEl.setError(error.message);
  }
}

async function showSavedDocument(id) {
  stopPlayback();
  footerEl.setNavigation(-1, 0);
  readerEl.setRecordingContext(null, 0, []);
  headerEl.setMeta({});
  welcomeEl.hidden = true;
  questionLibraryEl.hidden = true;
  readerEl.hidden = true;

  try {
    const [document, savedRecordings] = await Promise.all([
      getDocument(id),
      listRecordings(id),
    ]);
    const currentRoute = getCurrentRoute();
    if (currentRoute.name !== 'reader' || currentRoute.id !== id) return;
    if (!document) {
      questionLibraryEl.hidden = false;
      questionLibraryEl.setError('That saved conversation could not be found.');
      return;
    }

    const { metadata, pairs } = parseConversationMarkdown(document.markdown);
    loadDocument(metadata, pairs, document, savedRecordings);
  } catch (error) {
    const currentRoute = getCurrentRoute();
    if (currentRoute.name !== 'reader' || currentRoute.id !== id) return;
    questionLibraryEl.hidden = false;
    questionLibraryEl.setError(error.message);
  }
}

function renderCurrentRoute() {
  const route = getCurrentRoute();
  if (route.name === 'questions') {
    showQuestionLibrary();
  } else if (route.name === 'reader') {
    showSavedDocument(route.id);
  } else if (route.name === 'sample') {
    const { metadata, pairs } = parseConversationMarkdown(SAMPLE_MD);
    loadDocument(metadata, pairs);
  } else {
    showWelcome();
  }
}

async function handleFileSelected(file) {
  if (!file) return;

  try {
    const markdown = await file.text();
    const { metadata, pairs } = parseConversationMarkdown(markdown);
    if (!pairs.length) {
      alert('No Q/A pairs found. Start each question with <!-- Q --> and each answer with <!-- A --> on its own line.');
      return;
    }

    const savedDocument = await saveDocument({
      fileName: file.name,
      markdown,
      metadata,
      questionCount: pairs.length,
    });
    requestPersistentStorage();
    navigateToReader(savedDocument.id);
  } catch (error) {
    alert(`Could not save this Markdown file in this browser. ${error.message}`);
  }
}

async function refreshRecordings(documentId) {
  const updatedRecordings = await listRecordings(documentId);
  if (activeDocumentId !== documentId) return;

  recordings = updatedRecordings;
  readerEl.setRecordings(documentId, recordings);
}

async function handleRecordingSelected({ detail }) {
  const { documentId, questionIndex, role, file } = detail;
  if (!documentId || documentId !== activeDocumentId) return;

  readerEl.setRecordingSaving(questionIndex, role, true);
  try {
    await saveRecording({ documentId, questionIndex, role, file });
    await refreshRecordings(documentId);
  } catch (error) {
    alert(error.message);
  } finally {
    readerEl.setRecordingSaving(questionIndex, role, false);
  }
}

async function handleRecordingRemoved({ detail }) {
  const { documentId, questionIndex, role } = detail;
  if (!documentId || documentId !== activeDocumentId) return;

  try {
    await deleteRecording(documentId, questionIndex, role);
    await refreshRecordings(documentId);
  } catch (error) {
    alert(error.message);
  }
}

async function handleBulkRecordingsImported({ detail }) {
  const { documentId, recordings: selectedRecordings } = detail;
  if (!documentId || documentId !== activeDocumentId) return;

  readerEl.setBulkImporting(true);
  try {
    await saveRecordings(selectedRecordings.map((recording) => ({
      ...recording,
      documentId,
    })));
    await refreshRecordings(documentId);
    readerEl.finishBulkImport();
  } catch (error) {
    readerEl.finishBulkImport(error.message);
  }
}

// ---------- Speech ----------
function speakCurrent() {
  const item = conversation[currentIndex];
  if (!item) { stopPlayback(); return; }
  readerEl.stopRecordingPreviews();
  const questionRecording = recordings.find((recording) => (
    recording.questionIndex === currentIndex && recording.role === 'question'
  ));
  const answerRecording = recordings.find((recording) => (
    recording.questionIndex === currentIndex && recording.role === 'answer'
  ));
  const segments = [];

  if (questionRecording) {
    segments.push({
      type: 'recording',
      blob: questionRecording.blob,
      fallbackText: item.q ? `Question. ${item.q}` : null,
    });
  } else if (item.q) {
    segments.push({ type: 'speech', text: `Question. ${item.q}` });
  }

  if (answerRecording) {
    segments.push({
      type: 'recording',
      blob: answerRecording.blob,
      fallbackText: item.a ? `Answer. ${item.a}` : null,
    });
  } else if (item.a) {
    segments.push({ type: 'speech', text: `Answer. ${item.a}` });
  }

  playbackController.playSequence(segments, {
    voiceName: readerEl.voice,
    rate: speechRate,
    onComplete: () => { if (playing) showNextFrame(); },
    onError: (error) => {
      stopPlayback();
      alert(error.message);
    },
  });
}

function showNextFrame() {
  if (currentIndex === conversation.length - 1) {
    stopPlayback();
    return;
  }
  showFrame(currentIndex + 1);
  if (playing) speakCurrent();
}

function stopPlayback() {
  playing = false;
  playbackController.stop();
  readerEl.stopRecordingPreviews();
  readerEl.setPlaying(false);
}

function navigateBy(offset) {
  const nextIndex = currentIndex + offset;
  if (nextIndex < 0 || nextIndex >= conversation.length) return;

  const resumeAfterNavigation = playing;
  stopPlayback();
  showFrame(nextIndex);

  if (resumeAfterNavigation) {
    playing = true;
    readerEl.setPlaying(true);
    speakCurrent();
  }
}

// ---------- Voice list ----------
function loadVoices() {
  readerEl.setVoices(speechSynthesis.getVoices());
}

// ---------- Events ----------
function bindEvents() {
  bindQuestionArrowNavigation({
    getState: () => ({
      active: !readerEl.hidden,
      index: currentIndex,
      total: conversation.length,
    }),
    onPrevious: () => navigateBy(-1),
    onNext: () => navigateBy(1),
  });

  readerEl.addEventListener('next', () => {
    navigateBy(1);
  });

  readerEl.addEventListener('previous', () => navigateBy(-1));
  footerEl.addEventListener('next', () => navigateBy(1));
  footerEl.addEventListener('previous', () => navigateBy(-1));

  readerEl.addEventListener('play', () => {
    if (playing) return;
    playing = true;
    readerEl.setPlaying(true);
    speakCurrent();
  });

  readerEl.addEventListener('pause', () => playbackController.pause());
  readerEl.addEventListener('resume', () => playbackController.resume());
  readerEl.addEventListener('stop', stopPlayback);

  readerEl.addEventListener('rate-change', (e) => {
    speechRate = e.detail.rate;
  });

  readerEl.addEventListener('recording-selected', handleRecordingSelected);
  readerEl.addEventListener('recording-remove', handleRecordingRemoved);
  readerEl.addEventListener('recordings-import', handleBulkRecordingsImported);

  markdownUploadEl.addEventListener('file-selected', (event) => {
    handleFileSelected(event.detail.file);
  });

  headerEl.addEventListener('load-sample', () => {
    navigateToSample();
  });

  questionLibraryEl.addEventListener('open-document', (event) => {
    navigateToReader(event.detail.id);
  });

  questionLibraryEl.addEventListener('delete-document', async (event) => {
    const { id } = event.detail;
    if (!window.confirm('Delete this saved conversation from this browser?')) return;

    try {
      await deleteDocument(id);
      await showQuestionLibrary();
    } catch (error) {
      questionLibraryEl.setError(error.message);
    }
  });

  questionLibraryEl.addEventListener('export-document', async (event) => {
    try {
      const [document, savedRecordings] = await Promise.all([
        getDocument(event.detail.id),
        listRecordings(event.detail.id),
      ]);
      if (!document) throw new Error('That saved conversation could not be found.');
      const archive = await createConversationArchive(document, savedRecordings);
      downloadArchive(archive, document.title);
    } catch (error) {
      backupControlsEl.setStatus(`Could not export this backup. ${error.message}`);
    }
  });

  backupControlsEl.addEventListener('archive-selected', async ({ detail }) => {
    backupControlsEl.clearPreview();
    backupControlsEl.setStatus('Checking backup…');
    try {
      const bundle = await readConversationArchive(detail.file);
      const duplicate = await getDocument(bundle.document.id);
      backupControlsEl.showPreview(bundle, duplicate);
    } catch (error) {
      backupControlsEl.setStatus(error.message);
    }
  });

  backupControlsEl.addEventListener('archive-restore', async ({ detail }) => {
    const { bundle, mode } = detail;
    if (!bundle) return;
    backupControlsEl.setStatus('Restoring backup…');
    try {
      const existing = await getDocument(bundle.document.id);
      const replaceDocumentId = mode === 'replace' && existing ? existing.id : null;
      const document = {
        ...bundle.document,
        id: replaceDocumentId || createDocumentId(),
        savedAt: new Date().toISOString(),
      };
      await importDocumentBundle({
        document,
        recordings: bundle.recordings.map((recording) => ({
          ...recording,
          savedAt: new Date().toISOString(),
        })),
        replaceDocumentId,
      });
      backupControlsEl.clearPreview();
      backupControlsEl.setStatus(`Restored “${document.title}” with ${bundle.recordings.length} WAV recordings.`);
      await showQuestionLibrary();
    } catch (error) {
      backupControlsEl.setStatus(`Could not restore this backup. ${error.message}`);
    }
  });
}

function createDocumentId() {
  return globalThis.crypto?.randomUUID?.()
    || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// ---------- Startup ----------
function init() {
  bindEvents();
  watchRouteChanges(renderCurrentRoute);
  renderCurrentRoute();
  if ('speechSynthesis' in window) {
    loadVoices();
    speechSynthesis.onvoiceschanged = loadVoices;
  } else {
    alert('Speech synthesis is not supported in this browser.');
  }
}

init();

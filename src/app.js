import 'highlight.js/styles/github-dark.css';
import './components/index.js';
import { parseConversationMarkdown, renderMarkdown } from './markdown.js';

// ---------- Application state ----------
// Each conversation item has the shape { q, a }.
let conversation = [];
let currentIndex = 0;
let playing = false;
let speechRate = 1;

// The application communicates through each component's public API.
const headerEl = document.querySelector('voiceover-header');
const welcomeEl = document.querySelector('voiceover-welcome');
const readerEl = document.querySelector('voiceover-reader');
const markdownUploadEl = document.querySelector('markdown-upload');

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
    renderMarkdown(conversation[index].a || '(No answer provided.)')
  );
  readerEl.setProgress((index + 1) + ' / ' + conversation.length);
}

function loadDocument(metadata, questionsAndAnswers) {
  conversation = questionsAndAnswers;
  currentIndex = 0;
  playing = false;
  speechSynthesis.cancel();
  headerEl.setMeta(metadata);
  welcomeEl.hidden = true;
  readerEl.hidden = false;
  readerEl.setPlaying(false);
  showFrame(0);
}

// ---------- Speech ----------
function speakCurrent() {
  const item = conversation[currentIndex];
  if (!item) { stopPlayback(); return; }
  const voice = readerEl.voice;
  const selectedVoice = () => (voice ? speechSynthesis.getVoices().find((item) => item.name === voice) || null : null);
  const questionUtterance = new SpeechSynthesisUtterance('Question. ' + item.q);
  const questionVoice = selectedVoice();
  if (questionVoice) questionUtterance.voice = questionVoice;
  questionUtterance.rate = speechRate;
  questionUtterance.onend = () => {
    if (!playing) return;
    if (!item.a) { showNextFrame(); return; }
    const answerUtterance = new SpeechSynthesisUtterance('Answer. ' + item.a);
    const answerVoice = selectedVoice();
    if (answerVoice) answerUtterance.voice = answerVoice;
    answerUtterance.rate = speechRate;
    answerUtterance.onend = () => { if (playing) showNextFrame(); };
    speechSynthesis.speak(answerUtterance);
  };
  speechSynthesis.speak(questionUtterance);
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
  speechSynthesis.cancel();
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
  readerEl.addEventListener('next', () => {
    navigateBy(1);
  });

  readerEl.addEventListener('previous', () => navigateBy(-1));

  readerEl.addEventListener('play', () => {
    if (playing) return;
    playing = true;
    readerEl.setPlaying(true);
    speakCurrent();
  });

  readerEl.addEventListener('pause', () => speechSynthesis.pause());
  readerEl.addEventListener('resume', () => speechSynthesis.resume());
  readerEl.addEventListener('stop', stopPlayback);

  readerEl.addEventListener('rate-change', (e) => {
    speechRate = e.detail.rate;
  });

  markdownUploadEl.addEventListener('file-selected', (e) => {
    const f = e.detail.file;
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const { metadata, pairs: items } = parseConversationMarkdown(r.result);
      if (!items.length) {
        alert('No Q/A pairs found. Start each question with <!-- Q --> and each answer with <!-- A --> on its own line.');
        return;
      }
      loadDocument(metadata, items);
    };
    r.readAsText(f);
  });

  headerEl.addEventListener('load-sample', () => {
    const { metadata, pairs: items } = parseConversationMarkdown(SAMPLE_MD);
    loadDocument(metadata, items);
  });
}

// ---------- Startup ----------
function init() {
  bindEvents();
  if ('speechSynthesis' in window) {
    loadVoices();
    speechSynthesis.onvoiceschanged = loadVoices;
  } else {
    alert('Speech synthesis is not supported in this browser.');
  }
}

init();

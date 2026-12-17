import { Marked } from 'marked';
import { markedHighlight } from 'marked-highlight';
import hljs from 'highlight.js';
import 'highlight.js/styles/github-dark.css';

// ---------- State ----------
let pairs = []; // [{ q, a }]
let idx = 0; // current frame
let playing = false;
let rate = 1;

const el = (id) => document.getElementById(id);

// ---------- Markdown renderer ----------
const marked = new Marked(
  markedHighlight({
    langPrefix: 'hljs language-',
    highlight(code, lang) {
      const language = hljs.getLanguage(lang) ? lang : 'plaintext';
      return hljs.highlight(code, { language }).value;
    },
  })
);

function mdToHtml(src) {
  // Raw HTML in the source is shown as text, never run.
  const safe = src.replace(/</g, '&lt;');
  return marked.parse(safe, { gfm: true, breaks: false });
}

// ---------- Sample markdown with metadata ----------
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

// ---------- Parsing ----------
// A line holding only <!-- Q --> starts a question, a line holding only <!-- A -->
// starts its answer. Everything after a marker, up to the next marker, belongs to it.
// Markers inside fenced code blocks (``` or ~~~) are ignored.
function parseMarkdown(text) {
  const meta = {};
  let body = text;
  const fm = text.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);
  if (fm) {
    body = text.slice(fm[0].length);
    fm[1].split('\n').forEach((line) => {
      const m = line.match(/^(\w[\w-]*)\s*:\s*"?(.*?)"?\s*$/);
      if (m) meta[m[1].toLowerCase()] = m[2];
    });
  }
  const markerRe = /^\s*<!--\s*([QA])\s*-->\s*$/i;
  const fenceRe = /^\s*(```|~~~)/;
  const found = [];
  let cur = null;
  let role = null;
  let buf = [];
  let inCode = false;
  let fence = null;
  const flush = () => {
    if (cur && role) cur[role] = buf.join('\n').trim();
    buf = [];
  };
  for (const line of body.split('\n')) {
    const f = line.match(fenceRe);
    if (f) {
      if (!inCode) {
        inCode = true;
        fence = f[1];
      } else if (f[1] === fence) {
        inCode = false;
      }
      buf.push(line);
      continue;
    }
    const m = inCode ? null : line.match(markerRe);
    if (m) {
      flush();
      if (m[1].toUpperCase() === 'Q') {
        cur = { q: '', a: '' };
        found.push(cur);
        role = 'q';
      } else {
        if (!cur) {
          cur = { q: '', a: '' };
          found.push(cur);
        }
        role = 'a';
      }
      continue;
    }
    if (role) buf.push(line);
  }
  flush();
  return { meta, pairs: found.filter((p) => p.q || p.a) };
}

// ---------- Rendering one frame ----------
function showFrame(i) {
  if (i < 0 || i >= pairs.length) return;
  idx = i;
  el('qNum').textContent = 'Question ' + (i + 1);
  el('aNum').textContent = 'Answer ' + (i + 1);
  el('qText').innerHTML = mdToHtml(pairs[i].q);
  el('aText').innerHTML = mdToHtml(pairs[i].a || '(No answer provided.)');
  el('answerScroll').scrollTop = 0;
  el('progress').textContent = (i + 1) + ' / ' + pairs.length;
  el('nextBtn').textContent = i === pairs.length - 1 ? '↺ Start Over' : 'Next Question →';
}

function loadDoc(meta, list) {
  pairs = list;
  idx = 0;
  playing = false;
  speechSynthesis.cancel();
  if (meta.title || meta.author) {
    el('meta').classList.remove('hidden');
    el('meta').classList.add('flex');
    el('docTitle').textContent = meta.title || 'Untitled';
    el('docAuthor').textContent = meta.author ? 'by ' + meta.author + (meta.date ? ' · ' + meta.date : '') : '';
  }
  el('welcome').classList.add('hidden');
  el('reader').classList.remove('hidden');
  el('playBtn').textContent = '▶ Play';
  showFrame(0);
}

// ---------- Speech ----------
function speakCurrent() {
  const p = pairs[idx];
  if (!p) { stopAll(); return; }
  const voice = el('voiceSel').value;
  const getV = () => (voice ? speechSynthesis.getVoices().find((v) => v.name === voice) || null : null);
  const u = new SpeechSynthesisUtterance('Question. ' + p.q);
  const v = getV();
  if (v) u.voice = v;
  u.rate = rate;
  u.onend = () => {
    if (!playing) return;
    if (!p.a) { nextFrame(); return; }
    const u2 = new SpeechSynthesisUtterance('Answer. ' + p.a);
    const v2 = getV();
    if (v2) u2.voice = v2;
    u2.rate = rate;
    u2.onend = () => { if (playing) nextFrame(); };
    speechSynthesis.speak(u2);
  };
  speechSynthesis.speak(u);
}

function nextFrame() {
  if (idx === pairs.length - 1) {
    stopAll();
    showFrame(0);
    return;
  }
  showFrame(idx + 1);
  if (playing) speakCurrent();
}

function stopAll() {
  playing = false;
  speechSynthesis.cancel();
  el('playBtn').textContent = '▶ Play';
}

// ---------- Voice list ----------
function loadVoices() {
  const sel = el('voiceSel');
  sel.innerHTML = '<option value="">Default</option>';
  speechSynthesis.getVoices().forEach((v) => {
    const o = document.createElement('option');
    o.value = v.name;
    o.textContent = v.name;
    sel.appendChild(o);
  });
}

// ---------- Events ----------
function bindEvents() {
  el('nextBtn').addEventListener('click', () => {
    const wasPlaying = playing;
    stopAll();
    if (idx === pairs.length - 1) { showFrame(0); return; }
    showFrame(idx + 1);
    if (wasPlaying) { playing = true; speakCurrent(); }
  });

  el('playBtn').addEventListener('click', () => {
    if (playing) return;
    playing = true;
    el('playBtn').textContent = '🔊 Playing…';
    speakCurrent();
  });

  el('pauseBtn').addEventListener('click', () => speechSynthesis.pause());
  el('pauseBtn').addEventListener('dblclick', () => speechSynthesis.resume());
  el('stopBtn').addEventListener('click', stopAll);

  el('rate').addEventListener('input', (e) => {
    rate = parseFloat(e.target.value);
    el('rateVal').textContent = rate + 'x';
  });

  el('fileInput').addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const { meta, pairs: list } = parseMarkdown(r.result);
      if (!list.length) {
        alert('No Q/A pairs found. Start each question with <!-- Q --> and each answer with <!-- A --> on its own line.');
        return;
      }
      loadDoc(meta, list);
    };
    r.readAsText(f);
  });

  el('loadSampleBtn').addEventListener('click', () => {
    const { meta, pairs: list } = parseMarkdown(SAMPLE_MD);
    loadDoc(meta, list);
  });
}

// ---------- Init ----------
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
# Voiceover Reader

Voiceover Reader is a browser app for reading Markdown question-and-answer conversations on screen or aloud. Upload a Markdown file, browse saved conversations later, and use the browser's speech voices and playback controls to listen.

The app runs in the browser. Uploaded documents and WAV recordings are stored in that browser's IndexedDB database; they are not sent to a server or synced to another device. Browser storage can be cleared or evicted, so IndexedDB is a working library rather than a backup.

Saved conversations can also have an optional WAV recording attached to each question and answer. Recordings can be previewed, replaced, or removed independently. A bulk importer can match names like `question-001.wav` and `answer-001.wav`, then lets users review and correct the mapping. During playback, the app uses a saved recording when available and falls back to browser text-to-speech for parts without recordings.

## WAV recordings and backups

Each question and answer can have a separate `.wav` recording. In the reader, use **Upload question WAV** or **Upload answer WAV** to attach one, then preview, replace, or remove it. The playback controls use recordings where available and browser text-to-speech for the remaining parts. The browser needs to support the WAV's encoding; if playback fails, export it again from Audacity as WAV (Microsoft) signed 16-bit PCM and try again. Browser support can still vary by device.

To import a set, select WAV files named `question-001.wav`, `answer-001.wav`, and so on. The number is the one-based question number. The review step lets you correct each role and question number or skip a file. Duplicate matches are flagged instead of being silently assigned.

The Questions page offers **Export backup** for each saved conversation. The ZIP contains the original Markdown, WAV files, and a manifest that maps each recording to its question and role. Use **Import backup** to review and restore it. If the same document ID already exists, choose whether to keep both copies or replace the saved copy. Restore validates the archive before saving and writes the document and recordings together.

Backups are generated in the browser and need no hosted storage service. Save exported ZIPs somewhere you control, such as your device or personal cloud drive. IndexedDB remains local to the current browser profile and site origin, may be cleared by the browser, and does not sync across devices. The app displays an approximate storage estimate when the browser provides one, and may request persistent storage; the browser can deny that request. WAV audio is uncompressed and can use substantial space (about 5.3 MB per minute for 44.1 kHz, 16-bit mono).

## A few stories about using the app

### A learner uploads a study guide

Maya has a Markdown file with interview questions and answers. She uploads it from the page header. Voiceover Reader checks that it contains Q/A markers, saves the original Markdown and a little listing information in IndexedDB, and opens the conversation in the reader. She can move between questions, choose a voice, adjust speaking speed, or play the conversation aloud.

### The same learner comes back tomorrow

Maya opens **Questions** in the header. Her saved conversations appear in the listing with their title, question count, and saved date. She opens one to continue reading, or deletes a file she no longer needs. The listing is scoped to the same browser profile and site origin where she uploaded the files.

### A contributor adds a new screen

Sam is asked to add a saved-question screen. He creates a small custom element for the screen in `src/components/`, emits events when the user takes an action, and lets `src/app.js` coordinate that action with storage and routing. The screen does not open IndexedDB or change application state itself. That keeps the UI reusable and its job easy to understand.

## Run the app locally

You need Node.js and pnpm installed. The project declares its package manager version in `package.json`.

```sh
pnpm install
pnpm exec playwright install chromium
pnpm dev
```

Open the local URL printed by Vite. Use the Vite server instead of opening `public/index.html` as a `file://` URL; the app uses JavaScript modules, browser storage, and Vite's development entry point.

Create and preview a production build with:

```sh
pnpm build
pnpm test
pnpm test:unit
pnpm test:e2e
pnpm preview
```

The test suite has two layers:

- **Unit and storage tests** (`pnpm test:unit`) cover Markdown parsing and rendering, hash routes, keyboard navigation boundaries, IndexedDB migration and recording operations, backup validation and restore mapping, storage persistence status, and mixed WAV/text-to-speech playback sequencing. Browser APIs and IndexedDB are simulated for these tests.
- **Feature tests** (`pnpm test:e2e`) run the app in Chromium and cover Markdown upload, question and answer display, button and arrow navigation boundaries, saved-conversation listing and reopening, WAV attach/remove, skip-link and route announcements, and backup export, restore, and deletion.

`pnpm test` runs both layers. Playwright starts a temporary Vite server automatically. Install its Chromium browser once with `pnpm exec playwright install chromium`. For interactive browser test debugging, use `pnpm test:e2e:ui`. The browser tests verify app flows, but real speech synthesis and audio output still need a manual check on supported browsers and devices.

The production files are written to `dist/`. Deploy the contents of that directory to a static host. The app uses hash routes, so the Questions and saved-reader routes work without server-side route rewrites.

## Markdown format

Add each question and answer with a standalone HTML comment marker. Optional title, author, and date metadata can go in the simple front matter block at the top.

````markdown
---
title: "A short conversation"
author: "Alex"
date: "2026-12-17"
---

<!-- Q -->
What is the first question?

<!-- A -->
This is the answer. **Markdown formatting** is supported.

<!-- Q -->
Can code include a marker?

<!-- A -->
Yes. Markers inside fenced code blocks are treated as code:

```text
<!-- Q -->
```
````

The parser recognizes `<!-- Q -->` and `<!-- A -->` on their own lines, case-insensitively. It supports fenced blocks using backticks or tildes. Raw HTML in question and answer text is displayed as text. Code highlighting is bundled for Bash, CSS, JavaScript, JSON, Markdown, PHP, Python, TypeScript, XML, and YAML; other language labels fall back to plain text.

## What happens after upload

1. The Markdown upload component emits the selected browser `File`.
2. The app reads the file and uses `src/markdown.js` to parse metadata and Q/A pairs.
3. If at least one non-empty pair is found, `src/storage/document-store.js` saves the original Markdown and listing details in IndexedDB.
4. The app navigates to `#/reader/<id>` and displays the saved document.
5. The **Questions** link opens `#/questions`, which loads the saved-document list. Opening a row reads its Markdown from IndexedDB and passes it through the same parser.

Deleting a row removes that saved document from this browser. Clearing the browser's site data also clears these saved documents. IndexedDB space is managed by the browser, so available storage varies by browser and device.

## Project map

```text
public/
  index.html                 Vite's HTML entry and page shell
  app.js                     Small entry module that imports the app from src
  css/style.css              Styles for the page outside component shadow roots
src/
  app.js                     Application state, playback, and coordination
  markdown.js                Markdown parsing, rendering, and code highlighting
  router.js                  Hash route reading and navigation
  playback/playback-controller.js  Coordinates WAV playback and browser speech
  storage/document-store.js  IndexedDB document and recording operations
  storage/conversation-archive.js  Backup ZIP creation, validation, and download
  components/
    index.js                 Registers the custom elements used by the app
    markdown-upload.js       File picker UI; emits the selected File
    question-library.js      Saved-question listing UI; emits open/delete/export events
    conversation-backups.js  Backup import and restore UI
    voiceover-logo.js        Shared SVG application mark
    voiceover-footer.js      Practice guidance and fixed question navigation
    recording-control.js     WAV upload, preview, replace, and remove UI
    bulk-recording-import.js Multi-file matching and mapping review UI
    voiceover-header.js      App header, metadata, Questions link slot, sample action
    welcome-screen.js        Introductory UI
    playback-controls.js     Playback, speed, voice, and progress controls
    conversation-frame.js    Current question/answer and recording controls
    voiceover-reader.js      Composes controls and conversation frame
    shared.js                Shared component reset styles and event helper
vite.config.js               Vite root, static build settings, and Tailwind plugin
tests/                       Unit and simulated storage workflow tests
e2e/                         Real-browser feature workflow tests
playwright.config.js         Chromium test runner and temporary Vite server setup
```

Vite uses `public/` as its application root so its `index.html` is processed during development and build. `public/app.js` is a thin entry point; application modules belong in `src/`. Production assets are emitted under `dist/` with relative paths for static hosting.

## Contributor guide

### Follow the responsibility boundaries

- Keep page coordination and playback state in `src/app.js`.
- Keep file storage operations in `src/storage/document-store.js`.
- Keep route parsing and URL changes in `src/router.js`.
- Keep a custom element's rendering and DOM events in its own component file.
- Keep Markdown-specific behavior in `src/markdown.js`.

Components should communicate with the app through public methods and bubbling custom events. Avoid reaching into another component's Shadow DOM. When adding a new custom element, define it in one file and register it from `src/components/index.js`.

### Add a syntax-highlighting language

`src/markdown.js` imports Highlight.js core and registers only the language modules the app supports. To add one, import its module from `highlight.js/lib/languages/`, register it with `hljs.registerLanguage`, and add a fenced-code example to the Markdown sample or documentation.

### Add a static asset

Put page assets under `public/` and reference them from the HTML or stylesheets. Keep application logic in `src/`; `public/app.js` should stay a small Vite entry point.

### Add or change saved-document fields

Update `src/storage/document-store.js` and the saved-question component together when changing the record shape. If an IndexedDB change requires a schema migration, increment `DATABASE_VERSION` and add the migration in `onupgradeneeded`. Keep old records readable where practical.

## Routes

- `#/` — welcome screen
- `#/questions` — saved Markdown conversations
- `#/reader/<id>` — a conversation loaded from IndexedDB
- `#/sample` — built-in example conversation

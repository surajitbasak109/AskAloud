# WAV Voice Recording Implementation Plan

## Product behavior

Each question and answer can have its own optional WAV recording. If a recording exists, playback uses it; otherwise, the app uses the browser's text-to-speech voice. This works for every question in a conversation, and users can replace or remove recordings independently.

Recordings are stored in IndexedDB alongside the saved Markdown document. They remain local to that browser and site origin; they are not sent to a server or synced to another device. IndexedDB is the app's convenient working library, not a guaranteed backup: users can clear site data, browser storage may be evicted, and available space varies by browser and device. Users who need to keep recordings should be able to export and back them up themselves.

Uncompressed WAV files can use substantial space. As a rough reference, one minute of 44.1 kHz, 16-bit mono audio is about 5.3 MB; stereo audio is about 10.6 MB.

## Milestone 1: Define the recording format and storage

**Feature:** Persist recordings safely without changing existing saved documents.

### Tasks

- Upgrade the existing IndexedDB schema from version 1 to version 2.
- Add a `recordings` object store with records keyed by document ID, question index, and role (`question` or `answer`).
- Store the WAV `Blob`, filename, size, MIME type, and upload date.
- Add storage methods to save, retrieve, list, and delete recordings.
- When a saved document is deleted, delete its recordings too.
- Use `navigator.storage.estimate()` when available to show an approximate storage usage and quota.
- Request persistent storage with `navigator.storage.persist()` where available, and report whether the browser grants it. Do not treat the request as a guarantee.
- Handle quota and storage errors without losing the original Markdown document or existing recordings.
- Do not use `localStorage` or OPFS as a replacement for IndexedDB in this version: neither provides a more dependable cross-browser backup for WAVs.

### Acceptance criteria

- Existing version 1 documents remain readable after the schema upgrade.
- A recording is associated with the correct document, question, and role.
- Removing a document also removes its recordings.
- Storage estimates are labeled as approximate, and denied persistent-storage requests do not block uploads.
- A quota error leaves previously saved content intact and gives the user a clear next step, such as deleting recordings or exporting a backup.

## Milestone 2: Add upload and preview controls

**Feature:** Let users attach a recording to a question or answer.

### Tasks

- Add a focused recording-control component with WAV file selection.
- Show an upload control beside each question and answer.
- Show the attached filename and provide preview, replace, and remove actions.
- Validate the `.wav` extension and report files the browser cannot play.
- Display a useful error if a file is too large for available browser storage.

### Acceptance criteria

- A user can upload a question WAV without changing the answer WAV, and vice versa.
- Users can preview recordings before starting the conversation.
- Missing recordings do not block reading or playback.

## Milestone 3: Play recordings and text-to-speech together

**Feature:** Select the correct playback source for each part of a question-and-answer pair.

### Tasks

- Add a playback coordinator that can start, pause, resume, and stop either WAV audio or browser speech.
- For each question, play its WAV if present; otherwise speak the question text.
- For each answer, play its WAV if present; otherwise speak the answer text.
- If a part has no text and no recording, skip it.
- Stop active audio and speech when users navigate to another question, open another document, or press Stop.
- Revoke temporary object URLs when audio is finished or stopped.

### Acceptance criteria

- A conversation can mix recorded questions, recorded answers, and text-to-speech fallbacks.
- Pause, resume, stop, Previous Question, and Next Question work for both playback types.
- Playback continues to the next part only after the current part finishes.

## Milestone 4: Support uploading a set of WAV files

**Feature:** Make importing recordings practical for longer conversations.

### Tasks

- Add multi-file WAV selection.
- Define and document a filename convention, such as `question-001.wav` and `answer-001.wav`.
- Match files to question and answer positions.
- Show a review step with matched files, unmatched files, and missing recordings before saving.
- Let users correct a match before importing.

### Acceptance criteria

- Users can import many recordings in one operation.
- No file is silently assigned to the wrong question.
- Partial sets are allowed; missing parts continue to use text-to-speech.

## Milestone 5: Export and restore backups

**Feature:** Let users keep a copy outside browser-managed storage without paying for a hosted storage service.

### Tasks

- Export a saved conversation as a downloadable archive containing the original Markdown, WAV files, and a manifest.
- Record document IDs or stable identifiers, question indexes, question/answer roles, and filenames in the manifest so imported audio reconnects to the right parts.
- Import an archive and validate its manifest, Markdown, WAV files, and size before saving anything.
- Show a preview of the documents and recordings that will be imported; report invalid or unmatched files.
- Handle duplicate imports with an explicit choice, such as keeping both copies or replacing the matching document.
- Explain in the UI that exported archives should be stored somewhere the user controls, such as their device or personal cloud drive.

### Acceptance criteria

- A user can export a conversation and its recordings, clear browser site data, then restore the conversation and playback mapping from the archive.
- An invalid archive does not partially overwrite an existing saved conversation.
- Export and import run in the browser and require no paid backend service.

## Milestone 6: Verify, document, and release

**Feature:** Make the mixed audio and speech workflow dependable and understandable.

**Progress:** Automated storage migration, WAV replacement/deletion, persistence-status, backup validation/restore, and mixed-playback sequence checks are in place. A Chromium 160 browser pass covered desktop and mobile layouts, upload/reload, WAV playback, bulk matching, and backup export/restore with both duplicate choices; no console errors occurred. Chromium decoded and played a generated 44.1 kHz, 16-bit PCM WAV. The real-browser storage estimate displayed and a denied persistent-storage request did not block saving. Actual Audacity exports and other supported browsers still need a manual release pass.

### Tasks

- Test schema upgrades with existing saved documents.
- Test upload, preview, replacement, deletion, reload, and storage errors.
- Test quota reporting, denied persistence requests, export/import, and restore after clearing site data.
- Test mixed playback and navigation in supported browsers.
- Check WAV files produced by Audacity, including browser playback errors for unsupported encodings.
- Update the README with the filename convention, storage behavior, and audio controls.

### Release criteria

- Existing Markdown and text-to-speech behavior still works.
- Uploaded recordings remain available after reloading the app.
- Users can export recordings for backup and restore them later.
- Users receive a clear message if a recording cannot be saved or played.
- The UI clearly explains that browser-only storage is local and may be cleared; it does not promise cloud backup or cross-device sync.

## Suggested implementation order

Build Milestones 1–3 first for a usable version: users can attach recordings one at a time and play them with text-to-speech fallback. Add bulk importing in Milestone 4 once the filename convention is settled. Include Milestone 5 before describing the app as suitable for keeping long-term audio collections; IndexedDB alone is only the in-browser working copy.

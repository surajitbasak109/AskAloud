import JSZip from 'jszip';
import { parseConversationMarkdown } from '../markdown.js';

const MANIFEST_PATH = 'manifest.json';
const MARKDOWN_PATH = 'conversation.md';
const MAX_ARCHIVE_SIZE = 250 * 1024 * 1024;

/** Create a portable ZIP containing one saved Markdown document and its WAVs. */
export async function createConversationArchive(document, recordings) {
  const zip = new JSZip();
  const manifest = {
    format: 'voiceover-reader-backup',
    version: 1,
    document: {
      id: document.id,
      fileName: document.fileName,
      title: document.title,
      author: document.author,
      date: document.date,
      questionCount: document.questionCount,
      savedAt: document.savedAt,
    },
    markdown: MARKDOWN_PATH,
    recordings: recordings.map((recording, index) => ({
      questionIndex: recording.questionIndex,
      role: recording.role,
      fileName: recording.fileName,
      mimeType: recording.mimeType || 'audio/wav',
      path: `recordings/${index}.wav`,
    })),
  };

  zip.file(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  zip.file(MARKDOWN_PATH, document.markdown);
  recordings.forEach((recording, index) => {
    zip.file(`recordings/${index}.wav`, recording.blob);
  });
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

/** Validate a backup and return a previewable bundle without writing to storage. */
export async function readConversationArchive(file) {
  if (!file || file.size > MAX_ARCHIVE_SIZE) {
    throw new Error('The backup is too large to import (maximum 250 MB).');
  }

  let zip;
  try {
    const archiveData = typeof file.arrayBuffer === 'function' ? await file.arrayBuffer() : file;
    zip = await JSZip.loadAsync(archiveData);
  } catch {
    throw new Error('This file is not a valid Voiceover Reader backup ZIP.');
  }

  const manifestFile = zip.file(MANIFEST_PATH);
  if (!manifestFile) throw new Error('The backup is missing its manifest.');
  const manifest = parseJson(await manifestFile.async('string'));
  validateManifest(manifest, zip);

  const markdown = await zip.file(manifest.markdown).async('string');
  const { metadata, pairs } = parseConversationMarkdown(markdown);
  if (!pairs.length) throw new Error('The backup Markdown contains no question and answer pairs.');
  if (pairs.length !== manifest.document.questionCount) {
    throw new Error('The backup question count does not match its Markdown file.');
  }

  const recordings = await Promise.all(manifest.recordings.map(async (item) => {
    const blob = await zip.file(item.path).async('blob');
    if (!await isWaveFile(blob)) {
      throw new Error(`The recording “${item.fileName}” is not a valid WAV file.`);
    }
    return {
      questionIndex: item.questionIndex,
      role: item.role,
      fileName: item.fileName,
      mimeType: 'audio/wav',
      size: blob.size,
      blob: new Blob([blob], { type: 'audio/wav' }),
    };
  }));
  const document = {
    ...manifest.document,
    title: metadata.title || manifest.document.title || manifest.document.fileName,
    author: metadata.author || manifest.document.author || '',
    date: metadata.date || manifest.document.date || '',
    questionCount: pairs.length,
    markdown,
    savedAt: new Date().toISOString(),
  };

  return { document, recordings };
}

async function isWaveFile(blob) {
  if (blob.size < 12) return false;
  const bytes = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  const signature = String.fromCharCode(...bytes);
  return signature.startsWith('RIFF') && signature.slice(8, 12) === 'WAVE';
}

function parseJson(value) {
  try {
    return JSON.parse(value);
  } catch {
    throw new Error('The backup manifest is not valid JSON.');
  }
}

function validateManifest(manifest, zip) {
  if (manifest?.format !== 'voiceover-reader-backup' || manifest.version !== 1) {
    throw new Error('This backup format is not supported.');
  }
  const document = manifest.document;
  if (!document || typeof document.id !== 'string' || !document.id
    || typeof document.fileName !== 'string' || !document.fileName
    || !Number.isInteger(document.questionCount) || document.questionCount < 1 || document.questionCount > 10000
    || manifest.markdown !== MARKDOWN_PATH || !zip.file(MARKDOWN_PATH)) {
    throw new Error('The backup document details are incomplete.');
  }
  if (!Array.isArray(manifest.recordings) || manifest.recordings.length > document.questionCount * 2) {
    throw new Error('The backup recording list is invalid.');
  }
  if (manifest.recordings.some((recording) => !recording || typeof recording !== 'object')) {
    throw new Error('The backup contains an invalid WAV recording entry.');
  }

  const expectedFiles = new Set([MANIFEST_PATH, MARKDOWN_PATH]);
  manifest.recordings.forEach((recording) => expectedFiles.add(recording.path));
  const actualFiles = Object.values(zip.files).filter((entry) => !entry.dir);
  if (actualFiles.length !== expectedFiles.size || actualFiles.some((entry) => !expectedFiles.has(entry.name))) {
    throw new Error('The backup contains unexpected or missing files.');
  }

  const seen = new Set();
  let totalBytes = zip.file(MARKDOWN_PATH)._data?.uncompressedSize || 0;
  for (const recording of manifest.recordings) {
    if (!recording || typeof recording !== 'object') {
      throw new Error('The backup contains an invalid WAV recording entry.');
    }
    const key = `${recording.questionIndex}:${recording.role}`;
    if (!Number.isInteger(recording.questionIndex) || recording.questionIndex < 0
      || recording.questionIndex >= document.questionCount
      || !['question', 'answer'].includes(recording.role)
      || typeof recording.fileName !== 'string' || !/\.wav$/i.test(recording.fileName)
      || recording.path !== `recordings/${manifest.recordings.indexOf(recording)}.wav`
      || seen.has(key) || !zip.file(recording.path)) {
      throw new Error('The backup contains an invalid or unmatched WAV recording.');
    }
    seen.add(key);
    totalBytes += zip.file(recording.path)._data?.uncompressedSize || 0;
    if (totalBytes > MAX_ARCHIVE_SIZE) throw new Error('The uncompressed backup is too large to import (maximum 250 MB).');
  }
}

export function downloadArchive(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${fileName.replace(/[^a-z0-9-_]+/gi, '-').replace(/^-|-$/g, '') || 'conversation'}.voiceover.zip`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

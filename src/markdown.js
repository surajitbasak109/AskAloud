import { Marked } from 'marked';
import { markedHighlight } from 'marked-highlight';
import hljs from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import css from 'highlight.js/lib/languages/css';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import markdownLanguage from 'highlight.js/lib/languages/markdown';
import php from 'highlight.js/lib/languages/php';
import python from 'highlight.js/lib/languages/python';
import typescript from 'highlight.js/lib/languages/typescript';
import xml from 'highlight.js/lib/languages/xml';
import yaml from 'highlight.js/lib/languages/yaml';

hljs.registerLanguage('bash', bash);
hljs.registerLanguage('css', css);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('json', json);
hljs.registerLanguage('markdown', markdownLanguage);
hljs.registerLanguage('php', php);
hljs.registerLanguage('python', python);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('yaml', yaml);

const markdown = new Marked(
  markedHighlight({
    langPrefix: 'hljs language-',
    highlight(code, languageName) {
      if (!hljs.getLanguage(languageName)) return escapeCodeHtml(code);
      return hljs.highlight(code, { language: languageName }).value;
    },
  })
);

function escapeCodeHtml(code) {
  return code.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

/** Render Markdown while treating embedded raw HTML as text. */
export function renderMarkdown(source) {
  const escapedSource = source.replace(/</g, '&lt;');
  return markdown.parse(escapedSource, { gfm: true, breaks: false });
}

/**
 * Parse optional front matter and Q/A markers into a conversation.
 * Markers inside fenced code blocks are kept as ordinary text.
 */
export function parseConversationMarkdown(text) {
  const metadata = {};
  let body = text;
  const frontMatter = text.match(/^---\s*\n([\s\S]*?)\n---\s*\n?/);

  if (frontMatter) {
    body = text.slice(frontMatter[0].length);
    for (const line of frontMatter[1].split('\n')) {
      const match = line.match(/^(\w[\w-]*)\s*:\s*"?(.*?)"?\s*$/);
      if (match) metadata[match[1].toLowerCase()] = match[2];
    }
  }

  const markerPattern = /^\s*<!--\s*([QA])\s*-->\s*$/i;
  const fencePattern = /^\s*(```|~~~)/;
  const pairs = [];
  let currentPair = null;
  let currentRole = null;
  let currentLines = [];
  let inCodeBlock = false;
  let fenceMarker = null;

  function saveCurrentSection() {
    if (currentPair && currentRole) {
      currentPair[currentRole] = currentLines.join('\n').trim();
    }
    currentLines = [];
  }

  for (const line of body.split('\n')) {
    const fence = line.match(fencePattern);
    if (fence) {
      if (!inCodeBlock) {
        inCodeBlock = true;
        fenceMarker = fence[1];
      } else if (fence[1] === fenceMarker) {
        inCodeBlock = false;
      }
      currentLines.push(line);
      continue;
    }

    const marker = inCodeBlock ? null : line.match(markerPattern);
    if (marker) {
      saveCurrentSection();

      if (marker[1].toUpperCase() === 'Q') {
        currentPair = { q: '', a: '' };
        pairs.push(currentPair);
        currentRole = 'q';
      } else {
        if (!currentPair) {
          currentPair = { q: '', a: '' };
          pairs.push(currentPair);
        }
        currentRole = 'a';
      }
      continue;
    }

    if (currentRole) currentLines.push(line);
  }

  saveCurrentSection();
  return { metadata, pairs: pairs.filter((pair) => pair.q || pair.a) };
}

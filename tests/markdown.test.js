import test from 'node:test';
import assert from 'node:assert/strict';
import { parseConversationMarkdown, renderMarkdown } from '../src/markdown.js';

test('parses metadata and ordered question/answer sections', () => {
  const result = parseConversationMarkdown(`---
title: "Study guide"
author: Lee
---
<!-- Q -->
First question?
<!-- A -->
First answer.
<!-- Q -->
Second question?
<!-- A -->
Second answer.`);

  assert.deepEqual(result.metadata, { title: 'Study guide', author: 'Lee' });
  assert.deepEqual(result.pairs, [
    { q: 'First question?', a: 'First answer.' },
    { q: 'Second question?', a: 'Second answer.' },
  ]);
});

test('keeps Q/A markers inside fenced code and tolerates answer-only input', () => {
  const result = parseConversationMarkdown(`<!-- Q -->
Show this snippet:
~~~html
<!-- A -->
~~~
<!-- A -->
The marker in the code stays in the question.`);

  assert.equal(result.pairs.length, 1);
  assert.match(result.pairs[0].q, /<!-- A -->/);
  assert.equal(result.pairs[0].a, 'The marker in the code stays in the question.');
  assert.deepEqual(parseConversationMarkdown('<!-- A -->\nAn answer').pairs, [
    { q: '', a: 'An answer' },
  ]);
});

test('renders Markdown and highlights registered PHP without interpreting raw HTML', () => {
  const html = renderMarkdown(`**Important**

~~~php
<?php echo 'hello'; ?>
~~~

<script>alert(1)</script>`);

  assert.match(html, /<strong>Important<\/strong>/);
  assert.match(html, /class="hljs language-php"/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>/);
});

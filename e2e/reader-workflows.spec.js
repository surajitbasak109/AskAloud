import { test, expect } from '@playwright/test';

const markdown = `---
title: E2E Practice Guide
author: Test User
---

<!-- Q -->
What is the first question?

<!-- A -->
This is the first answer.

<!-- Q -->
What is the second question?

<!-- A -->
This is the second answer.`;

test('uploads Markdown, navigates by buttons and arrows, and reopens it from Questions', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Upload Markdown').setInputFiles({
    name: 'practice.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from(markdown),
  });

  await expect(page).toHaveURL(/#\/reader\//);
  await expect(page.getByRole('heading', { name: 'Question 1' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Previous Question' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Next Question' })).toBeVisible();

  await page.locator('body').press('ArrowRight');
  await expect(page.getByRole('heading', { name: 'Question 2' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next Question' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Previous Question' })).toBeVisible();
  await page.locator('body').press('ArrowRight');
  await expect(page.getByRole('heading', { name: 'Question 2' })).toBeVisible();

  await page.getByRole('button', { name: 'Previous Question' }).click();
  await expect(page.getByRole('heading', { name: 'Question 1' })).toBeVisible();
  await page.getByRole('link', { name: 'Questions' }).click();
  await expect(page.getByRole('heading', { name: 'Saved Questions' })).toBeVisible();
  await page.getByRole('button', { name: 'Open E2E Practice Guide' }).click();
  await expect(page.getByRole('heading', { name: 'Question 1' })).toBeVisible();
  await expect(page.getByText('This is the first answer.')).toBeVisible();
});

test('attaches and removes a WAV recording for a question', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Upload Markdown').setInputFiles({
    name: 'recording-practice.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from(markdown),
  });
  await expect(page.getByRole('heading', { name: 'Question 1' })).toBeVisible();

  const bytes = Buffer.alloc(48);
  bytes.write('RIFF', 0);
  bytes.writeUInt32LE(40, 4);
  bytes.write('WAVE', 8);
  bytes.write('fmt ', 12);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(44100, 24);
  bytes.writeUInt32LE(88200, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(4, 40);

  const questionRecording = page.locator('conversation-frame recording-control.question-recording');
  await questionRecording.locator('input[type="file"]').setInputFiles({
    name: 'question-001.wav',
    mimeType: 'audio/wav',
    buffer: bytes,
  });
  await expect(questionRecording.getByText('question-001.wav')).toBeVisible();
  await expect(questionRecording.getByRole('button', { name: 'Remove question recording' })).toBeVisible();
  await questionRecording.getByRole('button', { name: 'Remove question recording' }).click();
  await expect(questionRecording.getByText('No recording')).toBeVisible();
});

test('supports the skip link and announces route changes', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
  await page.getByRole('link', { name: 'Questions' }).click();
  await expect(page.locator('#app-announcer')).toContainText('Questions page');
});

test('exports and restores a backup, then deletes a saved conversation', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Upload Markdown').setInputFiles({
    name: 'backup-practice.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from(markdown),
  });
  await expect(page.getByRole('heading', { name: 'Question 1' })).toBeVisible();
  await page.getByRole('link', { name: 'Questions' }).click();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup for E2E Practice Guide' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.zip$/);

  const backupControls = page.locator('question-library conversation-backups');
  await backupControls.locator('input[type="file"]').setInputFiles(await download.path());
  await expect(backupControls.getByRole('heading', { name: 'Review backup' })).toBeVisible();
  await backupControls.getByRole('button', { name: 'Restore backup' }).click();
  await expect(page.getByRole('button', { name: 'Open E2E Practice Guide' })).toHaveCount(2);

  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete E2E Practice Guide' }).first().click();
  await expect(page.getByRole('button', { name: 'Open E2E Practice Guide' })).toHaveCount(1);
});

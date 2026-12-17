import test from 'node:test';
import assert from 'node:assert/strict';
import { getCurrentRoute, navigateToQuestions, navigateToReader, navigateToSample, watchRouteChanges } from '../src/router.js';
import { bindQuestionArrowNavigation } from '../src/keyboard-navigation.js';

test('reads supported hash routes and encodes saved document IDs', () => {
  globalThis.window = { location: { hash: '#/' } };
  assert.deepEqual(getCurrentRoute(), { name: 'home' });

  navigateToQuestions();
  assert.deepEqual(getCurrentRoute(), { name: 'questions' });
  navigateToReader('doc / 1');
  assert.deepEqual(getCurrentRoute(), { name: 'reader', id: 'doc / 1' });
  navigateToSample();
  assert.deepEqual(getCurrentRoute(), { name: 'sample' });
});

test('subscribes to hash route changes', () => {
  const listeners = new Map();
  globalThis.window = {
    addEventListener: (name, callback) => listeners.set(name, callback),
  };
  let called = false;
  watchRouteChanges(() => { called = true; });
  listeners.get('hashchange')();
  assert.equal(called, true);
});

test('moves by arrows only within bounds and leaves interactive controls alone', () => {
  const listeners = new Map();
  globalThis.document = {
    addEventListener: (name, callback) => listeners.set(name, callback),
    removeEventListener: (name) => listeners.delete(name),
  };
  let index = 0;
  const moves = [];
  const unbind = bindQuestionArrowNavigation({
    getState: () => ({ active: true, index, total: 2 }),
    onPrevious: () => { index -= 1; moves.push('previous'); },
    onNext: () => { index += 1; moves.push('next'); },
  });
  const send = (key, target = null, modifiers = {}) => {
    let prevented = false;
    listeners.get('keydown')({
      key,
      ...modifiers,
      defaultPrevented: false,
      composedPath: () => target ? [target] : [],
      preventDefault: () => { prevented = true; },
    });
    return prevented;
  };

  assert.equal(send('ArrowLeft'), false);
  assert.equal(send('ArrowRight'), true);
  assert.equal(send('ArrowRight'), false);
  assert.equal(send('ArrowLeft', { matches: (selector) => selector.includes('button') }), false);
  assert.equal(send('ArrowLeft', null, { ctrlKey: true }), false);
  assert.deepEqual(moves, ['next']);

  unbind();
  assert.equal(listeners.has('keydown'), false);
});

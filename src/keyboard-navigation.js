const INTERACTIVE_TARGETS = [
  'a[href]',
  'button',
  'input',
  'textarea',
  'select',
  'audio',
  'video',
  '[role="button"]',
  '[role="slider"]',
  '[role="textbox"]',
  '[contenteditable]:not([contenteditable="false"])',
].join(', ');

/** Bind Left/Right navigation without taking keys away from interactive controls. */
export function bindQuestionArrowNavigation({ getState, onPrevious, onNext }) {
  function handleKeydown(event) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.composedPath().some(isInteractiveTarget)) return;

    const { active, index, total } = getState();
    if (!active || total < 2) return;

    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      onPrevious();
    } else if (event.key === 'ArrowRight' && index < total - 1) {
      event.preventDefault();
      onNext();
    }
  }

  document.addEventListener('keydown', handleKeydown);
  return () => document.removeEventListener('keydown', handleKeydown);
}

function isInteractiveTarget(target) {
  return typeof target?.matches === 'function'
    && (target.matches(INTERACTIVE_TARGETS) || target.isContentEditable);
}

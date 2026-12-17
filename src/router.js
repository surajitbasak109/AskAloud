/** Read the current hash route. Hash routes also work on static hosting. */
export function getCurrentRoute() {
  const [, name, id] = window.location.hash.match(/^#\/(questions|reader|sample)(?:\/([^/]+))?$/) || [];

  if (name === 'questions') return { name: 'questions' };
  if (name === 'reader' && id) return { name: 'reader', id: decodeURIComponent(id) };
  if (name === 'sample') return { name: 'sample' };
  return { name: 'home' };
}

export function navigateToQuestions() {
  window.location.hash = '#/questions';
}

export function navigateToReader(id) {
  window.location.hash = `#/reader/${encodeURIComponent(id)}`;
}

export function navigateToSample() {
  window.location.hash = '#/sample';
}

export function watchRouteChanges(onChange) {
  window.addEventListener('hashchange', onChange);
}

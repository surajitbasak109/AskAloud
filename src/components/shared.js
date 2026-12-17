export const sharedReset = `
  :host { display: block; box-sizing: border-box; }
  *, *::before, *::after { box-sizing: border-box; }
  button { cursor: pointer; font: inherit; }
  :is(a, button, input, select, audio, [tabindex]):focus-visible { outline: 3px solid #4f46e5; outline-offset: 3px; }
  .sr-only { position: absolute !important; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
`;

export function emitComponentEvent(component, name, detail) {
  component.dispatchEvent(new CustomEvent(name, {
    detail,
    bubbles: true,
    composed: true,
  }));
}

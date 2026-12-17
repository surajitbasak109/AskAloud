export const sharedReset = `
  :host { display: block; box-sizing: border-box; }
  *, *::before, *::after { box-sizing: border-box; }
  button { cursor: pointer; font: inherit; }
`;

export function emitComponentEvent(component, name, detail) {
  component.dispatchEvent(new CustomEvent(name, {
    detail,
    bubbles: true,
    composed: true,
  }));
}

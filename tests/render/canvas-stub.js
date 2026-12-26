// Minimal document.createElement('canvas') stand-in for render tests outside a browser.
import { vi } from 'vitest';

// record gets every canvas call and property write
export function stubCanvasDocument(record = () => {}) {
  vi.stubGlobal('document', {
    createElement: () => {
      const context = new Proxy(
        {},
        {
          get:
            (_, method) =>
            (...args) => {
              record(method, ...args);
              return { addColorStop() {} };
            },
          set: (_, property, value) => {
            record(property, value);
            return true;
          },
        },
      );
      return { width: 0, height: 0, getContext: () => context };
    },
  });
}

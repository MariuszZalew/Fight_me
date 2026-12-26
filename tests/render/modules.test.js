// Every render module can be imported without a browser.
import { test, expect } from 'vitest';

const modules = import.meta.glob('../../src/render/*.js');

test.each(Object.keys(modules))('%s imports', async (path) => {
  await expect(modules[path]()).resolves.toBeTypeOf('object');
});

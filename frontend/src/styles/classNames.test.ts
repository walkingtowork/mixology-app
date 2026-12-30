import { expect, it } from 'vitest';

const sheets = import.meta.glob<string>('../components/**/*.css', { query: '?raw', import: 'default', eager: true });

// Every stylesheet applies to the whole app, so two components styling the same class change each
// other: "Take a look inside" once squeezed the menu planner's Look tab, as both had a `.look`.
it('styles each class in one component only', () => {
  const owners = new Map<string, string[]>();
  for (const [file, css] of Object.entries(sheets)) {
    for (const name of new Set([...css.matchAll(/^\.([\w-]+) \{/gm)].map(m => m[1]))) {
      owners.set(name, [...(owners.get(name) ?? []), file]);
    }
  }
  expect(owners.size).toBeGreaterThan(100);   // the files were read
  expect([...owners].filter(([, files]) => files.length > 1)).toEqual([]);
});

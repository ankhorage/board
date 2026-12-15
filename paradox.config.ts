import { defineParadoxConfig } from '@ankhorage/paradox';

export default defineParadoxConfig({
  mode: 'write',
  docs: {
    description:
      'Bootstrap Ankh provider and standalone CLI for boarding websites and source artifacts.',
    title: '@ankhorage/board',
  },
  package: {
    entrypoints: ['src/index.ts'],
  },
  output: {
    dir: 'paradox',
  },
});

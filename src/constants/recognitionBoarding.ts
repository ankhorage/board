import type { AppManifest } from '@ankhorage/contracts';

/*** Neutral manifest scaffolding required by `AppManifest`; none of it is derived from or applied to recognized UI. */
export const RECOGNITION_MANIFEST_SCAFFOLD = {
  category: 'lifestyle',
  infra: {
    modules: {},
    environments: {
      local: {
        deployment: {
          compute: { provider: 'local' },
          runtime: { provider: 'docker-compose' },
        },
      },
    },
  },
  settings: { localization: { defaultLocale: 'en', locales: ['en'] } },
  theme: {
    id: 'default',
    name: 'Default',
    light: { harmony: 'analogous', primaryColor: '#2563eb' },
    dark: { harmony: 'analogous', primaryColor: '#2563eb' },
  },
  version: '0.1.0',
} as const satisfies {
  readonly category: AppManifest['metadata']['category'];
  readonly infra: AppManifest['infra'];
  readonly settings: AppManifest['settings'];
  readonly theme: AppManifest['themes'][string];
  readonly version: string;
};

/*** Component identities that can only act through a handler binding Board never invents. */
export const RECOGNITION_UNBOUND_INTERACTION_TYPES: ReadonlySet<string> = new Set([
  'Button',
  'Form',
]);

/*** Recognized media kinds that have an `AppManifest.media` asset kind. */
export const RECOGNITION_MEDIA_ASSET_KINDS: Readonly<Record<string, 'audio' | 'image' | 'video'>> =
  { audio: 'audio', image: 'image', video: 'video' };

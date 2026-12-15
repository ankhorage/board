import { describe, expect, it } from 'bun:test';

import { parseAppManifest, type UiNode } from '@ankhorage/contracts';
import type { WebsiteRecognitionDocument } from '@ankhorage/contracts/website';

import { boardWebsiteRecognition, renderRecognitionBoardingPlan } from '../src/index.js';

import fixture from './fixtures/wordpress-recognition.json';

type Mutable = Record<string, unknown> & {
  pages: { nodes: Record<string, unknown>[] }[];
};

function firstNode(document: Mutable): Record<string, unknown> {
  const node = document.pages[0]?.nodes[0];
  if (node === undefined) {
    throw new Error('fixture node missing');
  }
  return node;
}

function readFixture(): WebsiteRecognitionDocument {
  return structuredClone(fixture) as WebsiteRecognitionDocument;
}

function board(input: unknown) {
  const result = boardWebsiteRecognition(input);
  if (!result.ok) {
    throw new Error(result.message);
  }
  return result.plan;
}

function homeRoot(): UiNode {
  const root = board(readFixture()).manifest.screens.home?.root;
  if (root === undefined) {
    throw new Error('home screen missing');
  }
  return root;
}

function child(node: UiNode | undefined, type: string): UiNode | undefined {
  return node?.children?.find((candidate) => candidate.type === type);
}

function diagnosticsFor(code: string) {
  return board(readFixture()).diagnostics.filter((diagnostic) => diagnostic.code === code);
}

describe('boardWebsiteRecognition screens and navigation', () => {
  it('produces a valid AppManifest with one screen per page and canonical ZORA props', () => {
    const document = readFixture();
    const plan = board(document);

    expect(parseAppManifest(plan.manifest).ok).toBe(true);
    expect(Object.keys(plan.manifest.screens)).toEqual(['home', 'about']);
    expect(plan.manifest.screens.home?.root.props).toEqual(document.pages[0]?.root.props);
    expect(plan.manifest.screens.about?.root.props).toEqual(document.pages[1]?.root.props);
  });

  it('keeps the Grid with three Cards', () => {
    const grid = child(homeRoot(), 'Grid');

    expect(grid?.children?.map((card) => card.type)).toEqual(['Card', 'Card', 'Card']);
    expect(grid?.props).toEqual({ cols: 3, gap: 16 });
  });

  it('keeps the red inline span, heading level and image source', () => {
    const root = homeRoot();

    expect(child(root, 'RichText')?.props?.html).toContain('rgb(255, 0, 0)');
    expect(child(root, 'Heading')?.props?.level).toBe(1);
    expect(child(root, 'Image')?.props?.source).toBe(
      'https://wp.example.test/wp-content/uploads/hero.jpg',
    );
  });
});

describe('boardWebsiteRecognition navigation bindings', () => {
  it('maps pages and observed navigation to routes with stable ids', () => {
    expect(board(readFixture()).manifest.navigator).toMatchObject({
      initialRouteName: 'home',
      routes: [
        { label: 'Home', name: 'home', path: '/', screenId: 'home' },
        { label: 'About', name: 'about', path: '/about/', screenId: 'about' },
      ],
      type: 'stack',
    });
  });

  it('binds resolvable internal Links to the released Navigator capability', () => {
    expect(board(readFixture()).manifest).toMatchObject({
      dataBindings: {
        '["home","l-about"]': {
          componentType: 'Link',
          events: {
            press: [
              {
                target: {
                  capability: 'navigator.navigate',
                  input: { route: { kind: 'literal', value: 'about' } },
                },
              },
            ],
          },
        },
      },
      requires: {
        capabilities: [
          { capability: 'navigator.navigate', provider: { packageName: '@ankhorage/navigator' } },
        ],
      },
    });
  });
});

describe('boardWebsiteRecognition media and provenance', () => {
  it('maps only media with an app asset and a supported remote kind', () => {
    const plan = board(readFixture());

    expect(plan.manifest.media?.assets).toEqual({
      'asset-hero': {
        id: 'asset-hero',
        kind: 'image',
        name: 'asset-hero',
        source: { kind: 'url', url: 'https://wp.example.test/wp-content/uploads/hero.jpg' },
      },
    });
    expect(diagnosticsFor('media-asset-unmapped')).toHaveLength(1);
  });

  it('retains source ids, confidence, responsive variants, tokens and media', () => {
    const { provenance } = board(readFixture());
    const grid = provenance.screens[0]?.nodes.find((node) => node.componentType === 'Grid');

    expect(provenance.documentId).toBe('recognition-wp');
    expect(provenance.screens.map((screen) => screen.screenId)).toEqual(['home', 'about']);
    expect(grid?.sourceRefs).toEqual(['home#grid']);
    expect(grid?.responsive.map((variant) => variant.viewportId)).toEqual(['mobile', 'desktop']);
    expect(provenance.designTokens).toHaveLength(1);
    expect(provenance.media).toHaveLength(3);
  });

  it('renders deterministically', () => {
    expect(renderRecognitionBoardingPlan(board(readFixture()))).toBe(
      renderRecognitionBoardingPlan(board(readFixture())),
    );
  });
});

describe('boardWebsiteRecognition diagnostics', () => {
  it('reports unresolved nodes as errors with source identity', () => {
    expect(diagnosticsFor('node-unresolved')).toMatchObject([
      {
        message: 'Unsupported embedded widget.',
        nodeId: '["about","widget"]',
        severity: 'error',
        sourceRefs: ['about#widget'],
      },
    ]);
  });

  it('reports substituted components, unbound interactions and responsive variants', () => {
    expect(diagnosticsFor('component-substituted')).toMatchObject([
      { nodeId: '["about","nav"]', severity: 'warning' },
    ]);
    expect(diagnosticsFor('interaction-unbound')).toMatchObject([
      { nodeId: '["home","btn"]', severity: 'warning' },
    ]);
    expect(diagnosticsFor('responsive-variants-unmapped')).toMatchObject([
      { nodeId: '["home","grid"]', severity: 'warning' },
    ]);
  });

  it('reports unresolved same-site targets but not resolvable or external links', () => {
    expect(diagnosticsFor('link-target-unresolved')).toMatchObject([
      { nodeId: '["home","l-gone"]' },
    ]);
    expect(diagnosticsFor('navigation-target-unresolved')).toHaveLength(1);
    expect(diagnosticsFor('design-tokens-unmapped')).toHaveLength(1);
  });
});

describe('boardWebsiteRecognition page completeness', () => {
  it('flags a page without content instead of fabricating UI', () => {
    const document = readFixture();
    const emptyPage = {
      id: 'empty',
      nodes: [],
      path: '/empty/',
      root: { id: '["empty","body"]', type: 'View' },
      url: 'https://wp.example.test/empty/',
    };
    const plan = board({ ...document, pages: [...document.pages, emptyPage] });

    expect(plan.manifest.screens.empty?.root).toEqual(emptyPage.root);
    expect(plan.diagnostics).toContainEqual({
      code: 'page-incomplete',
      message: 'Recognized page has no content nodes; no screen content was fabricated.',
      pageId: 'empty',
      severity: 'error',
    });
  });

  it('warns when a screen node lacks recognition metadata', () => {
    const [home, ...rest] = readFixture().pages;
    const nodes = home?.nodes.filter((node) => !node.id.includes('"btn"')) ?? [];
    const plan = board({ ...readFixture(), pages: [{ ...home, nodes }, ...rest] });

    const missing = plan.diagnostics.filter(
      (diagnostic) => diagnostic.code === 'node-metadata-missing',
    );
    expect(missing.map((diagnostic) => diagnostic.nodeId)).toEqual(['["home","btn"]']);
  });
});

describe('boardWebsiteRecognition input validation', () => {
  const duplicated = readFixture();

  it.each([
    ['a non-object', 'nope'],
    ['an unsupported schema version', { ...readFixture(), schemaVersion: 2 }],
    ['a document without pages', { ...readFixture(), pages: [] }],
    ['duplicate page ids', { ...duplicated, pages: [...duplicated.pages, ...duplicated.pages] }],
    ['a relative site url', { ...readFixture(), site: { id: 'wp', url: '/relative' } }],
  ])('rejects %s without producing a draft', (_name, input) => {
    const result = boardWebsiteRecognition(input);

    expect(result).toMatchObject({
      diagnostics: [{ code: 'recognition-invalid', severity: 'error' }],
      ok: false,
    });
  });

  it('reports components missing from published ZORA metadata without throwing', () => {
    const document = readFixture();
    const [home, ...pages] = document.pages;
    const plan = board({
      ...document,
      pages: [{ ...home, root: { ...home?.root, type: 'UnsupportedWidget' } }, ...pages],
    });

    expect(plan.diagnostics).toContainEqual({
      code: 'component-unsupported',
      message: 'ZORA has no published metadata for component UnsupportedWidget.',
      nodeId: '["home","body"]',
      pageId: 'home',
      severity: 'error',
    });
  });
});

describe('boardWebsiteRecognition malformed entries', () => {
  it.each([
    ['a null media entry', (d: Mutable) => (d.media = [null])],
    [
      'a media entry without sourceRefs',
      (d: Mutable) => (d.media = [{ id: 'm', originalUrl: 'x', asset: null }]),
    ],
    [
      'a media asset without mediaId',
      (d: Mutable) => (d.media = [{ id: 'm', originalUrl: 'x', sourceRefs: [], asset: {} }]),
    ],
    ['a null navigation entry', (d: Mutable) => (d.navigation = [null])],
    [
      'a navigation entry without url',
      (d: Mutable) => (d.navigation = [{ label: 'Home', sourceRef: 'r' }]),
    ],
    ['a null node prop', (d: Mutable) => (firstNode(d).props = [null])],
    ['a node prop without name', (d: Mutable) => (firstNode(d).props = [{ value: 1 }])],
    ['a null responsive variant', (d: Mutable) => (firstNode(d).responsive = [null])],
    [
      'a responsive variant without viewportId',
      (d: Mutable) => (firstNode(d).responsive = [{ props: [] }]),
    ],
    [
      'a responsive variant with malformed props',
      (d: Mutable) => (firstNode(d).responsive = [{ viewportId: 'm', props: [null] }]),
    ],
  ])('returns controlled diagnostics for %s instead of throwing', (_name, corrupt) => {
    const document = structuredClone(fixture) as Mutable;
    corrupt(document);

    expect(boardWebsiteRecognition(document)).toMatchObject({
      diagnostics: [{ code: 'recognition-invalid', severity: 'error' }],
      ok: false,
    });
  });
});

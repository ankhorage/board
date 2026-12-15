import { describe, expect, it } from 'bun:test';

import packageJson from '../package.json';
import { runCli } from '../src/cli/index.js';
import { boardWebsiteRecognition } from '../src/index.js';

import recognitionFixture from './fixtures/wordpress-recognition.json';
import { createBufferedContext, createStubBoardCommandServices } from './testSupport.js';

function createSuccessfulBoardServices() {
  const [home] = recognitionFixture.pages;
  if (home === undefined) {
    throw new Error('wordpress recognition fixture must include a home page.');
  }

  const result = boardWebsiteRecognition({ ...recognitionFixture, navigation: [], pages: [home] });
  if (!result.ok) {
    throw new Error(result.message);
  }

  return {
    ...createStubBoardCommandServices(),
    boardWebsiteUrl: () => Promise.resolve(result),
  };
}

describe('runCli', () => {
  it('prints help with no arguments', async () => {
    const context = createBufferedContext();
    const result = await runCli([], context);

    expect(result.exitCode).toBe(0);
    expect(context.stdout).toContain('ankhorage-board web <url>');
    expect(context.stdout).toContain('ankhorage-board openapi <source>');
    expect(context.stdout).toContain('ankhorage-board manifest generate <source>');
  });

  it('prints help for help aliases', async () => {
    const context = createBufferedContext();
    const result = await runCli(['--help'], context);

    expect(result.exitCode).toBe(0);
    expect(context.stdout).toContain(
      'The website-source pipeline is currently implemented only for `web`.',
    );
  });

  it('prints the package version', async () => {
    const context = createBufferedContext({ version: packageJson.version });
    const result = await runCli(['--version'], context);

    expect(result.exitCode).toBe(0);
    expect(context.stdout).toBe(`${packageJson.version}\n`);
  });

  it('dispatches web through the shared runner', async () => {
    const services = createSuccessfulBoardServices();
    const context = createBufferedContext({
      services,
      version: packageJson.version,
    });
    const result = await runCli(['web', 'https://example.com'], context);

    expect(result.exitCode).toBe(0);
    expect(context.stdout).toContain('"kind": "recognition-boarding-plan"');
    expect(context.stdout).toContain('"url": "https://wp.example.test/"');
  });

  it('dispatches openapi through the shared runner', async () => {
    const context = createBufferedContext();
    const result = await runCli(['openapi', './openapi.json'], context);

    expect(result.exitCode).toBe(0);
    expect(context.stdout).toContain('command: board openapi');
    expect(context.stdout).toContain('source: ./openapi.json');
  });

  it('dispatches manifest generate through the shared runner', async () => {
    const context = createBufferedContext();
    const result = await runCli(['manifest', 'generate', 'website-source'], context);

    expect(result.exitCode).toBe(0);
    expect(context.stdout).toContain('command: board manifest generate');
    expect(context.stdout).toContain('source: website-source');
  });

  it('rejects missing website URL', async () => {
    const context = createBufferedContext();
    const result = await runCli(['web'], context);

    expect(result.exitCode).toBe(1);
    expect(context.stdout).toBe('');
    expect(context.stderr).toContain(
      'Usage: ankhorage-board web <url> [--plan] [--create <project>]',
    );
  });

  it('rejects invalid website URLs', async () => {
    const context = createBufferedContext();
    const result = await runCli(['web', 'example.com'], context);

    expect(result.exitCode).toBe(1);
    expect(context.stdout).toBe('');
    expect(context.stderr).toContain(
      'board web requires a syntactically valid absolute website URL.',
    );
  });

  it('rejects unsupported schemes', async () => {
    const context = createBufferedContext();
    const result = await runCli(['web', 'file:///tmp/example'], context);

    expect(result.exitCode).toBe(1);
    expect(context.stdout).toBe('');
    expect(context.stderr).toContain(
      'board web supports only absolute http:// or https:// website URLs.',
    );
  });

  it('rejects extra positional arguments', async () => {
    const context = createBufferedContext();
    const result = await runCli(['web', 'https://example.com', 'extra'], context);

    expect(result.exitCode).toBe(1);
    expect(context.stdout).toBe('');
    expect(context.stderr).toContain(
      'board web accepts exactly one URL and optional flags `--plan` or `--create <project>`.',
    );
  });

  it('rejects unsupported flags', async () => {
    const context = createBufferedContext();
    const result = await runCli(['web', 'https://example.com', '--json'], context);

    expect(result.exitCode).toBe(1);
    expect(context.stdout).toBe('');
    expect(context.stderr).toContain('Unsupported board web flag: --json');
  });

  it('returns deferred stderr for --create', async () => {
    const context = createBufferedContext();
    const result = await runCli(['web', 'https://example.com', '--create', 'my-app'], context);

    expect(result.exitCode).toBe(1);
    expect(context.stdout).toBe('');
    expect(context.stderr).toContain('Project creation from a web boarding plan is deferred.');
  });

  it('keeps unknown top-level commands generic', async () => {
    const context = createBufferedContext();
    const result = await runCli(['https://example.com'], context);

    expect(result.exitCode).toBe(1);
    expect(context.stderr).toContain('Unknown board command: https://example.com');
    expect(context.stderr).toContain('ankhorage-board --help');
  });
});

describe('package-scoped CLI commands', () => {
  const cwd = import.meta.dir.replace(/\/test$/, '');
  const recognitionPath = 'test/fixtures/wordpress-recognition.json';

  it('covers `bun src/cli/index.ts web --recognition <file>`', () => {
    const result = Bun.spawnSync(
      [process.execPath, 'src/cli/index.ts', 'web', '--recognition', recognitionPath],
      {
        cwd,
        stderr: 'pipe',
        stdout: 'pipe',
      },
    );

    expect(result.exitCode).toBe(1);
    expect(JSON.parse(result.stdout.toString())).toMatchObject({
      kind: 'recognition-boarding-plan',
    });
  });

  it('keeps the recognition plan output identical with an explicit --plan flag', () => {
    const withoutPlan = Bun.spawnSync(
      [process.execPath, 'src/cli/index.ts', 'web', '--recognition', recognitionPath],
      {
        cwd,
        stderr: 'pipe',
        stdout: 'pipe',
      },
    );
    const withPlan = Bun.spawnSync(
      [process.execPath, 'src/cli/index.ts', 'web', '--recognition', recognitionPath, '--plan'],
      {
        cwd,
        stderr: 'pipe',
        stdout: 'pipe',
      },
    );

    expect(withoutPlan.exitCode).toBe(1);
    expect(withPlan.exitCode).toBe(1);
    expect(withPlan.stderr.toString()).toBe(withoutPlan.stderr.toString());
  });
});

import { resolve } from 'node:path';

import type { Capability } from '@ankhorage/contracts/capability';
import type { AnkhCommandDescriptor } from '@ankhorage/contracts/cli';

import type { BoardCliContext, BoardCliRunResult } from './cli/index.js';
import { createDefaultBoardCommandServices } from './commandServices.js';
import { boardWebsiteRecognition } from './features/recognition-boarding/boardWebsiteRecognition.js';
import { renderRecognitionBoardingPlan } from './features/recognition-boarding/renderRecognitionBoardingPlan.js';

type BoardCommandPath = readonly ['manifest', 'generate'] | readonly [string];

interface BoardCommandDefinition {
  readonly capability: Capability['id'];
  readonly path: BoardCommandPath;
  readonly summary: string;
}

interface ResolvedBoardCommand {
  readonly argv: readonly string[];
  readonly command: BoardCommandDefinition;
}

const DEFERRED_NOTE = 'This command surface remains deferred beyond ankhorage/board#2.';

export const BOARD_COMMANDS = [
  {
    path: ['web'],
    capability: 'board.web.import',
    summary: 'Inspect a public website URL and emit a deterministic boarding plan.',
  },
  {
    path: ['openapi'],
    capability: 'board.openapi.import',
    summary: 'Board an OpenAPI source through an explicit bootstrap stub.',
  },
  {
    path: ['manifest', 'generate'],
    capability: 'board.manifest.generate',
    summary: 'Generate a manifest from a boarded source through an explicit bootstrap stub.',
  },
] as const satisfies readonly BoardCommandDefinition[];

export function createProviderManifestCommands(): readonly AnkhCommandDescriptor[] {
  return BOARD_COMMANDS.map((command) => ({
    path: command.path,
    capability: command.capability,
    summary: command.summary,
  }));
}

export function createProviderHandlers() {
  return BOARD_COMMANDS.map((command) => ({
    path: command.path,
    handler: async (request: {
      readonly argv: readonly string[];
      readonly context: BoardCliContext;
    }) => await runBoardCommand(command, request.argv, request.context),
  }));
}

export function resolveBoardCommand(argv: readonly string[]): null | ResolvedBoardCommand {
  const sorted = [...BOARD_COMMANDS].sort((left, right) => right.path.length - left.path.length);

  for (const command of sorted) {
    if (matchesPath(command.path, argv)) {
      return {
        command,
        argv: argv.slice(command.path.length),
      };
    }
  }

  return null;
}

export async function runBoardCommand(
  command: BoardCommandDefinition,
  argv: readonly string[],
  context: BoardCliContext,
): Promise<BoardCliRunResult> {
  if (command.path[0] === 'web') {
    return await runWebBoardCommand(argv, context);
  }

  const source = readExactSourceArg(argv);
  if (source === null) {
    context.writeStderr(renderUsageError(command));
    return { exitCode: 1 };
  }

  context.writeStdout(
    [
      `command: board ${command.path.join(' ')}`,
      `source: ${source}`,
      'status: bootstrap stub',
      `note: ${DEFERRED_NOTE}`,
      '',
    ].join('\n'),
  );

  return { exitCode: 0 };
}

async function runWebBoardCommand(
  argv: readonly string[],
  context: BoardCliContext,
): Promise<BoardCliRunResult> {
  const recognition = parseRecognitionArgs(argv);
  if (recognition.kind === 'error') {
    context.writeStderr(`${recognition.message}\n`);
    return { exitCode: 1 };
  }

  if (recognition.kind === 'ok') {
    return await runRecognitionBoardCommand(
      recognition.path,
      context.services ?? createDefaultBoardCommandServices(context.env),
      context,
    );
  }

  const parsed = parseWebCommandArgs(argv);
  if (parsed.kind === 'error') {
    context.writeStderr(`${parsed.message}\n`);
    return { exitCode: 1 };
  }

  if (parsed.createProject !== null) {
    context.writeStderr(
      [
        'Project creation from a web boarding plan is deferred.',
        'Run `ankh board web <url> --plan` to inspect the generated plan.',
        '',
      ].join('\n'),
    );
    return { exitCode: 1 };
  }

  const services = context.services ?? createDefaultBoardCommandServices(context.env);
  return await runUrlBoardCommand(parsed.url, services, context);
}

type ParsedRecognitionArgs =
  | { readonly kind: 'absent' }
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'ok'; readonly path: string };

/*** Parses `--recognition <file>` with an optional `--plan`; any other argument is rejected. */
function parseRecognitionArgs(argv: readonly string[]): ParsedRecognitionArgs {
  const flagIndex = argv.indexOf('--recognition');
  if (flagIndex === -1) {
    return { kind: 'absent' };
  }

  const path = argv[flagIndex + 1];
  if (path === undefined || path.trim().length === 0 || path.startsWith('--')) {
    return { kind: 'error', message: 'Usage: ankhorage-board web --recognition <file> [--plan]' };
  }

  const extra = argv.filter(
    (token, index) => index !== flagIndex && index !== flagIndex + 1 && token !== '--plan',
  );
  return extra.length === 0
    ? { kind: 'ok', path }
    : {
        kind: 'error',
        message: 'board web --recognition takes a file and optional `--plan` only.',
      };
}

/*** Boards a pre-recognized website JSON file without any network or scraper dependency. */
async function runRecognitionBoardCommand(
  recognitionPath: string,
  services: NonNullable<BoardCliContext['services']>,
  context: BoardCliContext,
): Promise<BoardCliRunResult> {
  const filePath = resolve(context.cwd, recognitionPath);

  let text: string;
  try {
    text = await services.readRecognitionFile(filePath);
  } catch {
    context.writeStderr(`Could not read recognition file: ${recognitionPath}\n`);
    return { exitCode: 1 };
  }

  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    context.writeStderr(`Recognition file is not valid JSON: ${recognitionPath}\n`);
    return { exitCode: 1 };
  }

  const result = boardWebsiteRecognition(input);
  if (!result.ok) {
    writeRecognitionFailure(result, context);
    return { exitCode: 1 };
  }

  context.writeStdout(renderRecognitionBoardingPlan(result.plan));
  return {
    exitCode: result.plan.diagnostics.some((diagnostic) => diagnostic.severity === 'error') ? 1 : 0,
  };
}

/*** Boards a URL through the released scraper and Rules Design recognition pipeline. */
async function runUrlBoardCommand(
  url: string,
  services: NonNullable<BoardCliContext['services']>,
  context: BoardCliContext,
): Promise<BoardCliRunResult> {
  const result = await services.boardWebsiteUrl(url);
  if (!result.ok) {
    writeRecognitionFailure(result, context);
    return { exitCode: 1 };
  }

  context.writeStdout(renderRecognitionBoardingPlan(result.plan));
  return {
    exitCode: result.plan.diagnostics.some((diagnostic) => diagnostic.severity === 'error') ? 1 : 0,
  };
}

/*** Emits structured diagnostics for a rejected URL or recognition document without throwing. */
function writeRecognitionFailure(
  result: Extract<ReturnType<typeof boardWebsiteRecognition>, { readonly ok: false }>,
  context: BoardCliContext,
): void {
  context.writeStderr(
    `${JSON.stringify({ diagnostics: result.diagnostics, message: result.message })}\n`,
  );
}

function matchesPath(path: readonly string[], argv: readonly string[]): boolean {
  if (argv.length < path.length) {
    return false;
  }

  return path.every((segment, index) => argv[index] === segment);
}

function readExactSourceArg(argv: readonly string[]): null | string {
  if (argv.length !== 1) {
    return null;
  }

  const [source] = argv;
  if (source === undefined) {
    return null;
  }

  return source.trim().length > 0 ? source : null;
}

function renderUsageError(command: BoardCommandDefinition): string {
  return [
    `Usage: ankhorage-board ${command.path.join(' ')} <source>`,
    'Each deferred command currently requires exactly one non-empty source argument.',
    '',
  ].join('\n');
}

type ParsedWebCommandArgs =
  | {
      readonly createProject: null | string;
      readonly kind: 'ok';
      readonly url: string;
    }
  | {
      readonly kind: 'error';
      readonly message: string;
    };

function parseWebCommandArgs(argv: readonly string[]): ParsedWebCommandArgs {
  let createProject: null | string = null;
  let sourceUrl: null | string = null;

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === undefined) {
      continue;
    }

    if (token === '--plan') {
      continue;
    }

    if (token === '--create') {
      const project = argv[index + 1];
      if (project === undefined || project.trim().length === 0 || project.startsWith('--')) {
        return {
          kind: 'error',
          message: 'Usage: ankhorage-board web <url> [--plan] [--create <project>]',
        };
      }

      createProject = project;
      index += 1;
      continue;
    }

    if (token.startsWith('--')) {
      return {
        kind: 'error',
        message: `Unsupported board web flag: ${token}`,
      };
    }

    if (sourceUrl !== null) {
      return {
        kind: 'error',
        message:
          'board web accepts exactly one URL and optional flags `--plan` or `--create <project>`.',
      };
    }

    sourceUrl = token;
  }

  if (sourceUrl === null || sourceUrl.trim().length === 0) {
    return {
      kind: 'error',
      message: 'Usage: ankhorage-board web <url> [--plan] [--create <project>]',
    };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(sourceUrl);
  } catch {
    return {
      kind: 'error',
      message: 'board web requires a syntactically valid absolute website URL.',
    };
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    return {
      kind: 'error',
      message: 'board web supports only absolute http:// or https:// website URLs.',
    };
  }

  return {
    createProject,
    kind: 'ok',
    url: parsedUrl.toString(),
  };
}

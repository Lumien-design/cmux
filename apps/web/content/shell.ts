import type { ShellState } from '@/components/app-shell';

/**
 * Fixture data for the app mock: branches, paths, ports, commands, config.
 *
 * Kept out of site.ts deliberately, and the split is by kind rather than by
 * convenience. site.ts is writing — headings, bodies, bullets — and the design
 * rules test lints it for prose: no hyphens, no clichés, no invented numbers.
 * This file is interface content. `feat/pr-status`, `--direction right` and
 * `gpu-01` are identifiers, not prose, and a prose lint would mangle them.
 *
 * Everything here still has to be true. Branch names are plausible rather than
 * real, but every command, port convention, shortcut and feature shown maps to
 * something cmux documents. The window says it is a mock in its own caption.
 */

/* ── hero ────────────────────────────────────────────────────────────────── */

export const heroShell: ShellState = {
  label:
    'A cmux window with three workspaces in the sidebar, grouped by what needs you, what is running and what is finished, and two terminal panes. The selected workspace is blocked, and its right pane is ringed in blue because its agent is waiting for input.',
  density: 'compact',
  list: {
    workspaces: [
      {
        group: 'Needs you',
        name: 'cmux-web',
        agent: 'codex',
        state: 'blocked',
        elapsed: '1m03s',
        branch: 'feat/rings',
        panes: 2,
        active: true,
      },
      {
        group: 'Running',
        name: 'api-migrate',
        agent: 'claude',
        state: 'running',
        elapsed: '2m38s',
        branch: 'feat/schema',
        ports: [':3000'],
      },
      {
        group: 'Finished',
        name: 'docs-api',
        agent: 'claude',
        state: 'done',
        elapsed: '6m ago',
        branch: 'docs/api',
        diff: '+212 −4',
      },
    ],
  },
  detail: {
    kind: 'split',
    direction: 'row',
    panes: [
      {
        kind: 'terminal',
        title: 'claude',
        lines: [
          { text: '$ git switch feat/rings', tone: 'dim' },
          { text: 'Switched to branch feat/rings' },
          { text: '$ claude', tone: 'dim' },
          { text: '› reading tokens.css' },
          { text: '› reading app-shell.tsx' },
          { text: '› 41 files changed' },
          { text: '› running tests', tone: 'dim' },
          { text: '✓ 16 passed', tone: 'good' },
          { text: '› waiting on the second agent', tone: 'dim' },
        ],
      },
      {
        kind: 'terminal',
        title: 'codex',
        waiting: true,
        lines: [
          { text: '$ codex', tone: 'dim' },
          { text: '› reading schema.sql' },
          { text: '› reading migrations/', tone: 'dim' },
          { text: '› migration written' },
          { text: '  add ring_state to panes', tone: 'dim' },
          { text: '  backfill from pane_events', tone: 'dim' },
          { text: 'Apply to database? (y/n)', tone: 'bright' },
          { text: '● waiting for you', tone: 'signal' },
        ],
      },
    ],
  },
};

/* ── the carousel panels ─────────────────────────────────────────────────── */

const rail = (active: 'sidebar' | 'palette' | 'bell' | 'browser', badge?: number) =>
  [
    { icon: 'sidebar' as const, label: 'Toggle left sidebar · Command B', active: active === 'sidebar' },
    { icon: 'palette' as const, label: 'Command palette · Command Shift P', active: active === 'palette' },
    {
      icon: 'bell' as const,
      label: 'Jump to latest unread · Command Shift U',
      active: active === 'bell',
      badge,
    },
    { icon: 'browser' as const, label: 'New browser · Command Shift L', active: active === 'browser' },
  ] as const;

export const panelShells: Record<string, ShellState> = {
  browser: {
    label:
      'A cmux window split between a terminal running a browser command and the in app browser pane, with the agent pointer visible on the page.',
    rail: rail('browser'),
    list: {
      workspaces: [
        {
          name: 'main',
          agent: 'claude',
          state: 'running',
          elapsed: '47s',
          branch: 'main',
          ports: [':3000'],
          active: true,
        },
        { name: 'feat-rings', agent: 'codex', state: 'running', elapsed: '2m38s', branch: 'feat/rings', ports: [':5173'] },
        { name: 'docs', agent: 'claude', state: 'done', elapsed: '9m ago', branch: 'docs/api' },
      ],
    },
    detail: {
      kind: 'split',
      direction: 'row',
      panes: [
        {
          kind: 'terminal',
          title: 'claude',
          lines: [
            { text: '$ cmux browser snapshot', tone: 'dim' },
            { text: '› 34 nodes in the tree' },
            { text: '$ cmux browser click "Sign in"', tone: 'dim' },
            { text: '› clicked', tone: 'good' },
          ],
        },
        {
          kind: 'browser',
          url: 'localhost:3000/settings',
          chip: 'Cookies from Arc',
          blocks: [
            { kind: 'bar', w: 62 },
            { kind: 'bar', w: 38 },
            { kind: 'field', value: 'you@example.com' },
            { kind: 'field', value: '••••••••••••' },
            { kind: 'box', h: 1.1 },
            { kind: 'bar', w: 44 },
            { kind: 'box', h: 0.7 },
            { kind: 'cursor', label: 'agent' },
          ],
        },
      ],
    },
    prompt: { agent: 'claude', value: 'log in and screenshot the settings page' },
  },

  remote: {
    label:
      'A cmux window with workspaces grouped under a remote host, and a vertical split where a browser pane resolves a localhost URL on that machine.',
    rail: rail('browser'),
    list: {
      workspaces: [
        {
          group: 'ssh://gpu-01',
          name: 'train',
          agent: 'claude',
          state: 'running',
          elapsed: '18m04s',
          branch: 'exp/lora',
          host: 'gpu-01',
          ports: [':8080'],
          active: true,
        },
        {
          name: 'eval',
          agent: 'codex',
          state: 'blocked',
          elapsed: '1m03s',
          branch: 'exp/eval',
          host: 'gpu-01',
        },
        { group: 'Local', name: 'main', agent: 'no agent', state: 'idle', branch: 'main' },
      ],
    },
    detail: {
      kind: 'split',
      direction: 'col',
      panes: [
        {
          kind: 'terminal',
          title: 'gpu-01',
          lines: [
            { text: '$ cmux teams start 2', tone: 'dim' },
            { text: '› teammate one · native split', tone: 'good' },
            { text: '› teammate two · native split', tone: 'good' },
            { text: '› session restored from last launch', tone: 'dim' },
          ],
        },
        {
          kind: 'browser',
          url: 'localhost:8080/runs',
          chip: 'via gpu-01',
          blocks: [
            { kind: 'bar', w: 48 },
            { kind: 'box', h: 0.62 },
            { kind: 'box', h: 0.62 },
            { kind: 'box', h: 0.62 },
            { kind: 'box', h: 0.62 },
            { kind: 'bar', w: 26 },
          ],
        },
      ],
    },
    prompt: { agent: 'codex', value: 'tail the eval logs and ring me when it finishes' },
  },
};

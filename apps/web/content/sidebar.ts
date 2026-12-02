import type { AgentState } from "@/components/sidebar-glyphs";

/**
 * Fixture for the live sidebar: the nine workspaces from the "Sidebar / 296"
 * frame in the cmux Sidebar Figma file, in its order and with its values.
 *
 * Interface content, so it lives beside shell.ts rather than in site.ts, for
 * the same reason: `design/tui-rail` and `+142 −38` are identifiers, not
 * prose, and the prose lint would mangle them.
 *
 * Clocks are seconds rather than strings so they can tick. A blocked or
 * running clock counts how long it has been in that state; a finished one
 * counts how long ago it finished.
 */

export type SidebarPane = {
  id: string;
  agent: string;
  state: AgentState;
  seconds: number;
  /** Replaces the clock with a reason, as the failed gemini pane does. */
  note?: string;
};

export type SidebarWorkspace = {
  id: string;
  name: string;
  agent: string;
  state: AgentState;
  seconds: number;
  branch: string;
  host: string;
  path: string;
  diff?: string;
  ports?: string;
  panes?: readonly SidebarPane[];
  /** What the main view shows for this workspace: its last few lines. */
  lines: readonly {
    text: string;
    tone?: "dim" | "base" | "bright" | "signal" | "good" | "bad";
  }[];
};

export const sidebarWorkspaces: readonly SidebarWorkspace[] = [
  {
    id: "cmux-tui",
    name: "cmux-tui",
    agent: "claude",
    state: "blocked",
    seconds: 252,
    branch: "develop",
    host: "local",
    path: "~/Repos/cmux/cmux-tui",
    panes: [
      {
        id: "cmux-tui-claude",
        agent: "claude",
        state: "blocked",
        seconds: 252,
      },
      {
        id: "cmux-tui-gemini",
        agent: "gemini",
        state: "failed",
        seconds: 0,
        note: "auth",
      },
    ],
    lines: [
      { text: "› reading src/rail.rs", tone: "dim" },
      { text: "› 3 files changed" },
      { text: "  rail.rs  sidebar.rs  theme.rs", tone: "dim" },
      { text: "Apply edit to sidebar.rs? (y/n)", tone: "bright" },
      { text: "● waiting for you", tone: "signal" },
    ],
  },
  {
    id: "fix-ssh",
    name: "fix-ssh",
    agent: "codex",
    state: "blocked",
    seconds: 63,
    branch: "fix/ssh",
    host: "local",
    path: "~/Repos/cmux/cmux",
    diff: "+38 −12",
    ports: ":4000",
    lines: [
      { text: "$ ssh -T gpu-01", tone: "dim" },
      { text: "› host key changed for gpu-01" },
      { text: "Trust the new key and continue? (y/n)", tone: "bright" },
      { text: "● waiting for you", tone: "signal" },
    ],
  },
  {
    id: "web-tokens",
    name: "web-tokens",
    agent: "claude",
    state: "running",
    seconds: 47,
    branch: "design/tui-rail",
    host: "local",
    path: "~/Repos/cmux/web",
    diff: "+142 −38",
    ports: ":5173",
    lines: [
      { text: "› reading tokens.css", tone: "dim" },
      { text: "› mapping brand colours to the ramp" },
      { text: "› running contrast checks", tone: "dim" },
      { text: "✓ 38 pairs pass", tone: "good" },
    ],
  },
  {
    id: "api-migrate",
    name: "api-migrate",
    agent: "codex",
    state: "running",
    seconds: 158,
    branch: "feat/schema",
    host: "staging",
    path: "~/Repos/cmux/api",
    lines: [
      { text: "› reading schema.sql", tone: "dim" },
      { text: "› writing migration 0042" },
      { text: "  add ring_state to panes", tone: "dim" },
    ],
  },
  {
    id: "train",
    name: "train",
    agent: "claude",
    state: "running",
    seconds: 1084,
    branch: "exp/lora",
    host: "gpu-01",
    path: "~/model",
    ports: ":8080",
    lines: [
      { text: "$ python train.py --lora", tone: "dim" },
      { text: "epoch 3/8  loss 0.412" },
      { text: "› eval on :8080", tone: "good" },
    ],
  },
  {
    id: "docs-api",
    name: "docs-api",
    agent: "claude",
    state: "done",
    seconds: 360,
    branch: "docs/api",
    host: "local",
    path: "~/Repos/cmux/docs",
    diff: "+212 −4",
    lines: [
      { text: "› built 41 pages", tone: "dim" },
      { text: "✓ links checked", tone: "good" },
      { text: "Done. Ready for review.", tone: "bright" },
    ],
  },
  {
    id: "perf-bench",
    name: "perf-bench",
    agent: "codex",
    state: "failed",
    seconds: 660,
    branch: "perf/rings",
    host: "local",
    path: "~/Repos/cmux/bench",
    lines: [
      { text: "$ cargo bench rings", tone: "dim" },
      { text: "✕ ring_fanout regressed 14%", tone: "bad" },
      { text: "exit 101", tone: "dim" },
    ],
  },
  {
    id: "main",
    name: "main",
    agent: "claude",
    state: "idle",
    seconds: 0,
    branch: "main",
    host: "local",
    path: "~/Repos/cmux/cmux",
    ports: ":3000",
    lines: [
      { text: "$ npm run dev", tone: "dim" },
      { text: "› listening on :3000", tone: "good" },
    ],
  },
  {
    id: "chatmux",
    name: "chatmux",
    agent: "no agent",
    state: "idle",
    seconds: 0,
    branch: "main",
    host: "local",
    path: "~/Repos/chatmux",
    lines: [{ text: "$", tone: "dim" }],
  },
];

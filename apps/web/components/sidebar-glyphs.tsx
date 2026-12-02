import { cn } from "@/lib/cn";

/**
 * The sidebar's glyphs and status dots, from the cmux Sidebar file in Figma.
 *
 * Path data is the exported asset, byte for byte: Icon (8:31) and Status Dot
 * (9:17). The one change is the stroke. The export bakes in a hex, and here it
 * is currentColor, so a glyph takes its hover, selected and disabled colour
 * from the text it sits in. The file's own note asks for the same thing:
 * override the colour on the instance, never the component.
 *
 * The bell is the one glyph the file only exports inside its 22px button,
 * alongside the unread dot. Its path is translated by (−5, −5) back onto the
 * 12px grid the rest of the set uses, and the unread dot becomes a state the
 * button draws itself rather than part of the picture.
 *
 * No 'use client': these are plain SVG, so the static window mocks render
 * them on the server and the live sidebar shares the same source.
 */

export type GlyphName =
  "branch" | "panes" | "sort" | "find" | "plus" | "close" | "sidebar" | "bell";

const glyphs: Record<GlyphName, React.ReactNode> = {
  branch: (
    <path
      d="M3.1 3.1V9.9C3.1 8.4 4.8 8.1 6 7.9C7.3 7.7 8.9 7.5 8.9 5.3M3.1 3.1C3.10013 3.41822 3.22665 3.72335 3.45174 3.94829C3.67682 4.17324 3.98203 4.29957 4.30025 4.2995C4.61847 4.29943 4.92363 4.17298 5.14862 3.94794C5.37361 3.7229 5.5 3.41772 5.5 3.0995C5.5 2.78128 5.37361 2.4761 5.14862 2.25106C4.92363 2.02602 4.61847 1.89957 4.30025 1.8995C3.98203 1.89943 3.67682 2.02576 3.45174 2.25071C3.22665 2.47565 3.10013 2.78178 3.1 3.1ZM8.9 4.1C8.90013 4.41822 9.02665 4.72335 9.25174 4.94829C9.47682 5.17324 9.78203 5.29957 10.1003 5.2995C10.4185 5.29943 10.7236 5.17298 10.9486 4.94794C11.1736 4.7229 11.3 4.41772 11.3 4.0995C11.3 3.78128 11.1736 3.4761 10.9486 3.25106C10.7236 3.02602 10.4185 2.89957 10.1003 2.8995C9.78203 2.89943 9.47682 3.02576 9.25174 3.25071C9.02665 3.47565 8.90013 3.78178 8.9 4.1Z"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
  ),
  panes: (
    <>
      <path
        d="M2.6 1.9H9.4C10.0627 1.9 10.6 2.43726 10.6 3.1V8.9C10.6 9.56274 10.0627 10.1 9.4 10.1H2.6C1.93726 10.1 1.4 9.56274 1.4 8.9V3.1C1.4 2.43726 1.93726 1.9 2.6 1.9Z"
        strokeWidth="1.2"
      />
      <path d="M6.7 1.9V10.1" strokeWidth="1.2" />
    </>
  ),
  sort: (
    <path
      d="M1.9 3.1H10.1M1.9 6H7.2M1.9 8.9H4.8"
      strokeWidth="1.3"
      strokeLinecap="round"
    />
  ),
  find: (
    <>
      <path
        d="M8.7 5.3C8.7 7.17777 7.17777 8.7 5.3 8.7C3.42223 8.7 1.9 7.17777 1.9 5.3C1.9 3.42223 3.42223 1.9 5.3 1.9C7.17777 1.9 8.7 3.42223 8.7 5.3Z"
        strokeWidth="1.2"
      />
      <path d="M7.9 7.9L10.3 10.3" strokeWidth="1.3" strokeLinecap="round" />
    </>
  ),
  plus: (
    <path d="M6 2.2V9.8M2.2 6H9.8" strokeWidth="1.3" strokeLinecap="round" />
  ),
  close: (
    <path
      d="M2.8 2.8L9.2 9.2M9.2 2.8L2.8 9.2"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  sidebar: (
    <>
      <path
        d="M2.8 2.2H9.2C9.9732 2.2 10.6 2.8268 10.6 3.6V8.4C10.6 9.1732 9.9732 9.8 9.2 9.8H2.8C2.0268 9.8 1.4 9.1732 1.4 8.4V3.6C1.4 2.8268 2.0268 2.2 2.8 2.2Z"
        strokeWidth="1.2"
      />
      <path d="M4.7 2.2V9.8" strokeWidth="1.2" />
    </>
  ),
  bell: (
    <path
      transform="translate(-5 -5)"
      d="M8.1 13.4H13.9M8.8 13.4V10.6C8.8 10.0165 9.03179 9.45694 9.44437 9.04436C9.85695 8.63178 10.4165 8.4 11 8.4C11.5835 8.4 12.1431 8.63178 12.5556 9.04436C12.9682 9.45694 13.2 10.0165 13.2 10.6V13.4M10.3 15.1H11.7"
      strokeWidth="1.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
};

/** A 12px-grid stroke glyph. Size it with a size-* class; colour with text-*. */
export function Glyph({
  name,
  className,
}: {
  name: GlyphName;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      {glyphs[name]}
    </svg>
  );
}

/* ── status ─────────────────────────────────────────────────────────────── */

export type AgentState = "blocked" | "running" | "idle" | "done" | "failed";

/**
 * Every state has its own shape as well as its own colour, so none of them is
 * carried by hue alone: a filled dot, an open arc, a ring, a tick, a cross.
 */
const dots: Record<AgentState, React.ReactNode> = {
  blocked: (
    <path
      d="M6 10.4C8.43005 10.4 10.4 8.43005 10.4 6C10.4 3.56995 8.43005 1.6 6 1.6C3.56995 1.6 1.6 3.56995 1.6 6C1.6 8.43005 3.56995 10.4 6 10.4Z"
      fill="currentColor"
    />
  ),
  running: (
    <path
      d="M6 1.8C6.83068 1.8 7.64271 2.04633 8.33339 2.50783C9.02408 2.96933 9.56241 3.62528 9.88029 4.39273C10.1982 5.16018 10.2814 6.00466 10.1193 6.81938C9.95724 7.6341 9.55723 8.38247 8.96985 8.96985C8.38247 9.55723 7.6341 9.95724 6.81938 10.1193C6.00466 10.2814 5.16018 10.1982 4.39273 9.88029C3.62528 9.56241 2.96933 9.02408 2.50783 8.33339C2.04633 7.64271 1.8 6.83068 1.8 6"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  ),
  idle: (
    <path
      d="M9.5 6C9.5 7.933 7.933 9.5 6 9.5C4.067 9.5 2.5 7.933 2.5 6C2.5 4.067 4.067 2.5 6 2.5C7.933 2.5 9.5 4.067 9.5 6Z"
      stroke="currentColor"
      strokeWidth="1.5"
    />
  ),
  done: (
    <path
      d="M2 6.3L4.7 9L10 3.2"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  failed: (
    <path
      d="M2.6 2.6L9.4 9.4M9.4 2.6L2.6 9.4"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
  ),
};

/** One meaning per hue. Running and idle are neutral on purpose. */
export const stateTone: Record<AgentState, string> = {
  blocked: "text-term-signal",
  running: "text-term-ink-muted",
  idle: "text-term-ink-dim",
  done: "text-term-good",
  failed: "text-term-bad",
};

export const stateLabel: Record<AgentState, string> = {
  blocked: "Needs you",
  running: "Running",
  idle: "Idle",
  done: "Finished",
  failed: "Failed",
};

export function StatusDot({
  state,
  className,
}: {
  state: AgentState;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0", stateTone[state], className)}
    >
      {dots[state]}
    </svg>
  );
}

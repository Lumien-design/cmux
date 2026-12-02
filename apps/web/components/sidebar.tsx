'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { cn } from '@/lib/cn';
import { Glyph, StatusDot, stateLabel, type AgentState } from '@/components/sidebar-glyphs';
import { sidebarWorkspaces, type SidebarPane, type SidebarWorkspace } from '@/content/sidebar';

/**
 * The new cmux sidebar, live.
 *
 * Built from the cmux Sidebar Figma file: "Sidebar / 296", "Sidebar /
 * collapsed 44" and "Bell list / 280", with the behaviour in the file's notes
 * and annotations. Every px value from the file is written here in rem
 * (px / 16), so the sidebar scales with the page's root size the way the rest
 * of the site does.
 *
 * Unlike the window mocks, this one is real interface: a listbox you can tab
 * into and drive from the keyboard. Shortcuts are only heard while focus is
 * inside the sidebar. A marketing page has no business capturing ⌘K from the
 * whole document.
 *
 * Keyboard
 *   ↑ ↓ Home End   move through workspaces (selection follows)
 *   Delete ⌫       close the selected workspace, with undo
 *   ⌘B             collapse to the rail and back
 *   ⌘K             filter
 *   ⌥⌘1–3          sort: attention first, triage, by host
 *   ⌥⌘↑ ⌥⌘↓        in triage, move the selected workspace up or down
 *   ⌃⌘1–3          density: compact, comfortable, expanded
 *   ⌘Z             undo a close
 */

type Sort = 'attention' | 'triage' | 'host';
type Density = 'compact' | 'comfortable' | 'expanded';

const sortLabel: Record<Sort, string> = {
  attention: 'Attention first',
  triage: 'Triage',
  host: 'By host',
};
const densityLabel: Record<Density, string> = {
  compact: 'Compact',
  comfortable: 'Comfortable',
  expanded: 'Expanded',
};
const sorts: readonly Sort[] = ['attention', 'triage', 'host'];
const densities: readonly Density[] = ['compact', 'comfortable', 'expanded'];

/* ── time ───────────────────────────────────────────────────────────────── */

const pad = (n: number) => String(n).padStart(2, '0');

function clock(s: number) {
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m${pad(s % 60)}s`;
  return `${Math.floor(s / 3600)}h${pad(Math.floor(s / 60) % 60)}m`;
}

function ago(s: number) {
  const m = Math.floor(s / 60);
  if (m < 1) return 'now';
  if (m < 60) return `${m}m ago`;
  return `${Math.floor(m / 60)}h ago`;
}

function clockText(state: AgentState, s: number) {
  if (state === 'blocked' || state === 'running') return clock(s);
  if (state === 'done' || state === 'failed') return ago(s);
  return '—';
}

/** Minutes only, so a screen reader is not handed a new name every second. */
function spokenTime(state: AgentState, s: number) {
  const m = Math.floor(s / 60);
  const mins = m < 1 ? 'under a minute' : m === 1 ? '1 minute' : `${m} minutes`;
  if (state === 'blocked') return `waiting ${mins}`;
  if (state === 'running') return `running ${mins}`;
  if (state === 'done' || state === 'failed') return m < 1 ? 'just now' : `${mins} ago`;
  return '';
}

const clockTone: Record<AgentState, string> = {
  blocked: 'text-term-signal',
  running: 'text-term-ink-muted',
  idle: 'text-term-ink-dim',
  done: 'text-term-ink-muted',
  failed: 'text-term-bad',
};

/* ── ordering ───────────────────────────────────────────────────────────── */

const triageRank: Record<AgentState, number> = {
  blocked: 0,
  failed: 1,
  done: 2,
  running: 3,
  idle: 4,
};

/** Longest wait first for blocked; most recent first for everything else. */
function byTriage(a: SidebarWorkspace, b: SidebarWorkspace) {
  const r = triageRank[a.state] - triageRank[b.state];
  if (r) return r;
  if (a.state === 'blocked') return b.seconds - a.seconds;
  if (a.state === 'idle') return 0;
  return a.seconds - b.seconds;
}

type Group = { key: string; label: string | null; rows: SidebarWorkspace[] };

function arrange(
  list: readonly SidebarWorkspace[],
  sort: Sort,
  triageOrder: readonly string[],
): Group[] {
  if (sort === 'triage') {
    // Triage is a sort with no sorting: your order, no groups, and nothing
    // moves or ages out on its own. Unknown ids keep their opened order.
    const rank = new Map(triageOrder.map((id, i) => [id, i]));
    const mine = list
      .map((w, i) => ({ w, i }))
      .sort((a, b) => (rank.get(a.w.id) ?? Infinity) - (rank.get(b.w.id) ?? Infinity) || a.i - b.i)
      .map(({ w }) => w);
    return mine.length ? [{ key: 'all', label: null, rows: mine }] : [];
  }
  const sorted = [...list].sort(byTriage);
  if (sort === 'host') {
    const hosts = [...new Set(sorted.map((w) => w.host))].sort((a, b) =>
      a === 'local' ? -1 : b === 'local' ? 1 : a.localeCompare(b),
    );
    return hosts.map((h) => ({
      key: h,
      label: h,
      rows: sorted.filter((w) => w.host === h),
    }));
  }
  const groups: Group[] = [
    {
      key: 'needs',
      label: 'Needs you',
      rows: sorted.filter((w) => w.state === 'blocked'),
    },
    {
      key: 'running',
      label: 'Running',
      rows: sorted.filter((w) => w.state === 'running'),
    },
    {
      key: 'finished',
      label: 'Finished',
      rows: sorted
        .filter((w) => w.state === 'done' || w.state === 'failed')
        .sort((a, b) => a.seconds - b.seconds),
    },
    {
      key: 'idle',
      label: 'Idle',
      rows: sorted.filter((w) => w.state === 'idle'),
    },
  ];
  return groups.filter((g) => g.rows.length);
}

/* ── triage drag ─────────────────────────────────────────────────────────── */

/**
 * A row picked up in triage. Frames are taken once, at pick up, in the list's
 * scroll space, so the plan is arithmetic over fixed numbers and nothing has
 * to be measured again while the row moves.
 */
type Lift = {
  id: string;
  ids: string[];
  frames: Record<string, { top: number; height: number }>;
  startY: number;
  startScroll: number;
  translation: number;
  /** Set on release: the offset the row settles to before the order commits. */
  landing: number | null;
};

type Plan = {
  /** The lifted row goes before others[insertion]; others.length means last. */
  insertion: number;
  others: string[];
  /** How far each other row scoots: plus the lifted row's height, minus, or 0. */
  offsets: Record<string, number>;
  /** Where the lifted row's slot ends up, relative to where it started. */
  landing: number;
};

/** The same arithmetic as TriageDrag.plan in the macOS sidebar. */
function planDrag(lift: Lift, gap = 1): Plan | null {
  const { ids, frames, id, translation } = lift;
  const from = ids.indexOf(id);
  const own = frames[id];
  if (from < 0 || !own || !ids.every((i) => frames[i])) return null;
  const others = ids.filter((i) => i !== id);
  // The row goes past every neighbour whose middle its own middle has crossed.
  const centre = own.top + own.height / 2 + translation;
  const insertion = others.filter((i) => frames[i]!.top + frames[i]!.height / 2 < centre).length;
  const shift = own.height + gap;
  const offsets: Record<string, number> = {};
  others.forEach((i, index) => {
    const before = index < from ? index : index + 1;
    const after = index < insertion ? index : index + 1;
    offsets[i] = (after - before) * shift;
  });
  let landing = 0;
  if (insertion < from) landing = frames[others[insertion]!]!.top - own.top;
  else if (insertion > from) {
    const prev = frames[others[insertion - 1]!]!;
    landing = prev.top + prev.height - (own.top + own.height);
  }
  return { insertion, others, offsets, landing };
}

/** Places id beside target in the order. Relative, so it holds under a filter. */
function place(order: readonly string[], id: string, target: string, after: boolean) {
  if (id === target || !order.includes(id)) return [...order];
  const out = order.filter((i) => i !== id);
  const at = out.indexOf(target);
  if (at < 0) return [...out, id];
  out.splice(after ? at + 1 : at, 0, id);
  return out;
}

/**
 * Hold still this long to pick a row up; move further than the slop first and
 * it stays a click, or on touch a scroll. A finger needs a longer hold and more
 * room than a mouse: a quick touch and move has to stay a swipe, and nobody
 * holds a fingertip within four pixels.
 */
const HOLD_MS = { mouse: 100, touch: 250 } as const;
const SLOP_PX = { mouse: 4, touch: 8 } as const;
/** Matches duration-240: the row settles, then the order commits. */
const SETTLE_MS = 240;

/* ── the component ──────────────────────────────────────────────────────── */

type Closed = {
  ws: SidebarWorkspace;
  index: number;
  triageIndex: number;
  wasSelected: boolean;
};

/** One spring for every layout move: no bounce, ever. */
const spring = { type: 'spring', duration: 0.3, bounce: 0 } as const;

function LiveSidebar({ className }: { className?: string }) {
  const uid = useId();
  const optId = useCallback((id: string) => `${uid}-opt-${id}`, [uid]);

  const [items, setItems] = useState<SidebarWorkspace[]>(() => [...sidebarWorkspaces]);
  const [selected, setSelected] = useState<string | null>('cmux-tui');
  const [active, setActive] = useState<string | null>('cmux-tui');
  const [currentPane, setCurrentPane] = useState<Record<string, string>>({
    'cmux-tui': 'cmux-tui-claude',
  });
  const [collapsed, setCollapsed] = useState(false);
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState<Sort>('attention');
  const [density, setDensity] = useState<Density>('comfortable');
  const [popover, setPopover] = useState<'bell' | 'menu' | null>(null);
  const [closed, setClosed] = useState<Closed | null>(null);
  const [announce, setAnnounce] = useState('');
  const [triageOrder, setTriageOrder] = useState<string[]>(() =>
    sidebarWorkspaces.map((w) => w.id),
  );
  const [lift, setLift] = useState<Lift | null>(null);
  /** One frame with transitions off, so offsets reset as the new order lands. */
  const [settling, setSettling] = useState(false);
  const rowEls = useRef(new Map<string, HTMLDivElement>());
  const press = useRef<{
    id: string;
    x: number;
    y: number;
    timer: number;
    touch: boolean;
  } | null>(null);
  /** True from pick up to drop. Read by the touchmove guard, outside React. */
  const dragging = useRef(false);
  const swallowClick = useRef(false);
  const created = useRef(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const filterRef = useRef<HTMLInputElement>(null);
  const bellRef = useRef<HTMLButtonElement>(null);
  const menuBtnRef = useRef<HTMLButtonElement>(null);

  /* Clocks tick only while the sidebar is on screen and the tab is visible.
     The server renders the fixture as is; ticking starts after mount, so the
     first client render matches it exactly. */
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    let timer: number | undefined;
    let onScreen = false;
    const sync = () => {
      const run = onScreen && document.visibilityState === 'visible';
      if (run && timer === undefined) {
        timer = window.setInterval(() => {
          setItems((prev) =>
            prev.map((w) => ({
              ...w,
              seconds: w.state === 'idle' ? w.seconds : w.seconds + 1,
              panes: w.panes?.map((p) => (p.note ? p : { ...p, seconds: p.seconds + 1 })),
            })),
          );
        }, 1000);
      } else if (!run && timer !== undefined) {
        window.clearInterval(timer);
        timer = undefined;
      }
    };
    const io = new IntersectionObserver(([e]) => {
      onScreen = !!e?.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      if (timer !== undefined) window.clearInterval(timer);
    };
  }, []);

  /* The undo offer lasts six seconds, then the close is final. */
  useEffect(() => {
    if (!closed) return;
    const t = window.setTimeout(() => setClosed(null), 6000);
    return () => window.clearTimeout(t);
  }, [closed]);

  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return items;
    return items.filter((w) =>
      [w.name, w.branch, w.agent, w.host].some((v) => v.toLowerCase().includes(q)),
    );
  }, [items, filter]);

  const groups = useMemo(() => arrange(visible, sort, triageOrder), [visible, sort, triageOrder]);
  const ordered = useMemo(() => groups.flatMap((g) => g.rows), [groups]);
  const blocked = useMemo(
    () => [...items].filter((w) => w.state === 'blocked').sort(byTriage),
    [items],
  );
  const running = items.filter((w) => w.state === 'running').length;

  const showPanes = (w: SidebarWorkspace) => !!w.panes?.length && w.id === selected && !collapsed;

  /** Every option the list exposes, top to bottom: rows, then a selected row's panes. */
  const options = useMemo(() => {
    const out: { id: string; ws: string; pane?: SidebarPane }[] = [];
    for (const w of ordered) {
      out.push({ id: w.id, ws: w.id });
      if (w.panes?.length && w.id === selected && !collapsed)
        for (const p of w.panes) out.push({ id: p.id, ws: w.id, pane: p });
    }
    return out;
  }, [ordered, selected, collapsed]);

  const selectedWs = items.find((w) => w.id === selected) ?? null;

  /* Keep whatever just became active in view, by scrolling the list itself
     and nothing else. scrollIntoView would also scroll the page, which on
     mount means the reader lands halfway down it. Nearest, so nothing moves
     when the row is already visible. */
  const mounted = useRef(false);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    const list = collapsed ? railRef.current : listRef.current;
    const el = active ? document.getElementById(optId(active)) : null;
    if (!list || !el || !list.contains(el)) return;
    const top = el.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
    const bottom = top + el.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top - 4;
    else if (bottom > list.scrollTop + list.clientHeight)
      list.scrollTop = bottom - list.clientHeight + 4;
  }, [active, optId, collapsed]);

  /* ── actions ── */

  const choose = useCallback((id: string) => {
    setSelected(id);
    setActive(id);
  }, []);

  const choosePane = useCallback((ws: string, pane: string) => {
    setSelected(ws);
    setActive(pane);
    setCurrentPane((c) => ({ ...c, [ws]: pane }));
  }, []);

  const close = useCallback(
    (id: string) => {
      const index = items.findIndex((w) => w.id === id);
      const ws = items[index];
      if (!ws) return;
      // Closing puts the row below on screen, as closing a tab does; the row
      // above only when there is nothing below.
      const at = ordered.findIndex((w) => w.id === id);
      const next = ordered[at + 1] ?? ordered[at - 1] ?? null;
      const wasSelected = selected === id;
      const triageIndex = triageOrder.indexOf(id);
      setItems((prev) => prev.filter((w) => w.id !== id));
      setTriageOrder((prev) => prev.filter((i) => i !== id));
      if (wasSelected || active === id || active?.startsWith(`${id}-`)) {
        setSelected(next?.id ?? null);
        setActive(next?.id ?? null);
      }
      setClosed({ ws, index, triageIndex, wasSelected });
      setAnnounce(`Closed ${ws.name}. Undo is available for a few seconds.`);
    },
    [items, ordered, selected, active, triageOrder],
  );

  const undo = useCallback(() => {
    if (!closed) return;
    setItems((prev) => {
      const out = [...prev];
      out.splice(Math.min(closed.index, out.length), 0, closed.ws);
      return out;
    });
    // Back to its own place in your triage order, not the bottom.
    setTriageOrder((prev) => {
      const out = [...prev];
      const at = closed.triageIndex < 0 ? out.length : Math.min(closed.triageIndex, out.length);
      out.splice(at, 0, closed.ws.id);
      return out;
    });
    if (closed.wasSelected) choose(closed.ws.id);
    setAnnounce(`Reopened ${closed.ws.name}.`);
    setClosed(null);
  }, [closed, choose]);

  const create = useCallback(() => {
    created.current += 1;
    const n = created.current;
    const ws: SidebarWorkspace = {
      id: `new-${n}`,
      name: `workspace-${n}`,
      agent: 'no agent',
      state: 'idle',
      seconds: 0,
      branch: 'main',
      host: 'local',
      path: '~',
      lines: [{ text: '$', tone: 'dim' }],
    };
    setItems((prev) => [...prev, ws]);
    // New workspaces join the bottom of your triage order.
    setTriageOrder((prev) => [...prev, ws.id]);
    setFilter('');
    choose(ws.id);
    setAnnounce(`Opened ${ws.name}.`);
  }, [choose]);

  const nextBlocked = useCallback(() => {
    if (!blocked.length) return;
    const at = blocked.findIndex((w) => w.id === selected);
    const next = blocked[(at + 1) % blocked.length]!;
    choose(next.id);
    setAnnounce(`${next.name}, ${spokenTime('blocked', next.seconds)}.`);
  }, [blocked, selected, choose]);

  const applySort = useCallback((s: Sort) => {
    // Leaving triage mid drag drops nothing.
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
    setLift(null);
    setSort(s);
    setAnnounce(`Sort: ${sortLabel[s]}.`);
  }, []);

  const applyDensity = useCallback((d: Density) => {
    setDensity(d);
    setAnnounce(`Density: ${densityLabel[d]}.`);
  }, []);

  /* Collapsing swaps the whole subtree, so whatever had focus is unmounted.
     Carry focus across: from a list to the other layout's list, from
     anywhere else to the other layout's toggle. Without this, focus falls to
     the body and the next ⌘B goes nowhere. */
  const refocus = useRef<'list' | 'toggle' | null>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  const toggleCollapsed = useCallback(() => {
    setPopover(null);
    const el = document.activeElement;
    if (rootRef.current?.contains(el)) {
      refocus.current =
        listRef.current?.contains(el) || railRef.current?.contains(el) ? 'list' : 'toggle';
    }
    setCollapsed((c) => {
      setAnnounce(c ? 'Sidebar expanded.' : 'Sidebar collapsed.');
      return !c;
    });
  }, []);

  useEffect(() => {
    const to = refocus.current;
    refocus.current = null;
    if (to === 'list') (collapsed ? railRef : listRef).current?.focus({ preventScroll: true });
    else if (to === 'toggle') toggleRef.current?.focus({ preventScroll: true });
  }, [collapsed]);

  /* ── triage: move ── */

  /** ⌥⌘↑ / ⌥⌘↓: past the visible neighbour, and says where it landed. */
  const moveInTriage = useCallback(
    (id: string, by: -1 | 1) => {
      if (sort !== 'triage') return;
      const rows = ordered.map((w) => w.id);
      const at = rows.indexOf(id);
      const target = rows[at + by];
      if (at < 0 || !target) return;
      setTriageOrder((prev) => place(prev, id, target, by > 0));
      const name = items.find((w) => w.id === id)?.name ?? id;
      setAnnounce(`${name}, ${at + by + 1} of ${rows.length}.`);
    },
    [sort, ordered, items],
  );

  const plan = useMemo(() => (lift ? planDrag(lift) : null), [lift]);

  const clearPress = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  };

  const cancelLift = useCallback(() => {
    clearPress();
    dragging.current = false;
    setLift(null);
  }, []);

  /** Measures every visible row once, in the list's scroll space, then lifts. */
  const pickUp = (
    id: string,
    pointerId: number,
    el: HTMLElement,
    startY: number,
    touch: boolean,
  ) => {
    const list = listRef.current;
    if (!list) return;
    dragging.current = true;
    // A short tick where the platform allows it, as the macOS sidebar does
    // with its haptic. Android only; iOS has no web vibration.
    if (touch) navigator.vibrate?.(8);
    const base = list.getBoundingClientRect().top - list.scrollTop;
    const ids = ordered.map((w) => w.id);
    const frames: Lift['frames'] = {};
    for (const i of ids) {
      const r = rowEls.current.get(i)?.getBoundingClientRect();
      if (r) frames[i] = { top: r.top - base, height: r.height };
    }
    try {
      el.setPointerCapture(pointerId);
    } catch {
      /* the pointer may already be gone */
    }
    setLift({
      id,
      ids,
      frames,
      startY,
      startScroll: list.scrollTop,
      translation: 0,
      landing: null,
    });
    const name = items.find((w) => w.id === id)?.name ?? id;
    setAnnounce(`Picked up ${name}.`);
  };

  const commit = useCallback((id: string, p: Plan) => {
    const target = p.others[p.insertion];
    const last = p.others[p.others.length - 1];
    // The row already sits in its new slot, so the order changes with
    // transitions off for one frame and nothing jumps.
    setSettling(true);
    dragging.current = false;
    setTriageOrder((prev) =>
      target ? place(prev, id, target, false) : last ? place(prev, id, last, true) : prev,
    );
    setLift(null);
    requestAnimationFrame(() => requestAnimationFrame(() => setSettling(false)));
  }, []);

  const drop = useCallback(() => {
    if (!lift || lift.landing !== null) return;
    const p = planDrag(lift);
    swallowClick.current = true;
    if (!p) {
      dragging.current = false;
      setLift(null);
      return;
    }
    const name = items.find((w) => w.id === lift.id)?.name ?? lift.id;
    setAnnounce(`${name}, ${p.insertion + 1} of ${lift.ids.length}.`);
    // The row is on its way down: the page can scroll again.
    dragging.current = false;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      commit(lift.id, p);
      return;
    }
    setLift({ ...lift, landing: p.landing });
    window.setTimeout(() => commit(lift.id, p), SETTLE_MS);
  }, [lift, items, commit]);

  /**
   * Once a row is lifted the finger belongs to the drag, so the list and the
   * page must not scroll under it. touch-action is fixed when a touch starts,
   * and at that point nobody knows a hold is coming, so it stays scrollable
   * and the scroll is cancelled from the moment of lift instead. Non-passive on
   * purpose; it does nothing at all unless a row is lifted.
   */
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const guard = (e: TouchEvent) => {
      if (dragging.current && e.cancelable) e.preventDefault();
    };
    list.addEventListener('touchmove', guard, { passive: false });
    return () => list.removeEventListener('touchmove', guard);
  }, [collapsed]);

  /** Pointer handlers for one row's wrapper. Only live in triage: mouse, pen and touch. */
  const dragProps = (id: string) =>
    sort !== 'triage'
      ? {}
      : {
          onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
            // A new press starts clean: a touch drop may never have produced
            // the click that would otherwise have reset this.
            swallowClick.current = false;
            if (e.button !== 0 || lift) return;
            if ((e.target as HTMLElement).closest('[data-close]')) return;
            const el = e.currentTarget;
            const { pointerId, clientX, clientY } = e;
            const touch = e.pointerType === 'touch';
            clearPress();
            press.current = {
              id,
              x: clientX,
              y: clientY,
              touch,
              timer: window.setTimeout(
                () => {
                  press.current = null;
                  pickUp(id, pointerId, el, clientY, touch);
                },
                touch ? HOLD_MS.touch : HOLD_MS.mouse,
              ),
            };
          },
          onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
            const held = press.current;
            if (held && held.id === id) {
              // Moving before the hold completes means a click or a scroll.
              const slop = held.touch ? SLOP_PX.touch : SLOP_PX.mouse;
              if (Math.hypot(e.clientX - held.x, e.clientY - held.y) > slop) clearPress();
              return;
            }
            if (!lift || lift.id !== id || lift.landing !== null) return;
            const scroll = (listRef.current?.scrollTop ?? 0) - lift.startScroll;
            setLift({ ...lift, translation: e.clientY - lift.startY + scroll });
          },
          onPointerUp: () => {
            if (press.current) {
              clearPress();
              return;
            }
            if (lift?.id === id) drop();
          },
          onPointerCancel: () => {
            if (lift?.id === id || press.current?.id === id) cancelLift();
          },
          // A long press would otherwise open the context menu on Android.
          onContextMenu: (e: React.MouseEvent) => {
            if (press.current || dragging.current) e.preventDefault();
          },
          onClickCapture: (e: React.MouseEvent) => {
            // The click that ends a drag is not a selection.
            if (swallowClick.current) {
              swallowClick.current = false;
              e.stopPropagation();
            }
          },
        };

  /* ── keyboard ── */

  const onRootKey = (e: React.KeyboardEvent) => {
    const mod = e.metaKey || e.ctrlKey;
    if (e.key === 'Escape' && lift) {
      e.preventDefault();
      cancelLift();
      setAnnounce('Move cancelled.');
      return;
    }
    if (e.altKey && e.metaKey && /^Digit[123]$/.test(e.code)) {
      e.preventDefault();
      applySort(sorts[Number(e.code.slice(-1)) - 1]!);
    } else if (e.ctrlKey && e.metaKey && /^Digit[123]$/.test(e.code)) {
      e.preventDefault();
      applyDensity(densities[Number(e.code.slice(-1)) - 1]!);
    } else if (mod && !e.altKey && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      toggleCollapsed();
    } else if (mod && !e.altKey && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      setPopover(null);
      setCollapsed(false);
      // The input only exists expanded; wait a frame for it.
      requestAnimationFrame(() => filterRef.current?.focus());
    } else if (mod && !e.shiftKey && e.key.toLowerCase() === 'z' && closed) {
      e.preventDefault();
      undo();
    } else if (e.altKey && e.key === 'Tab') {
      e.preventDefault();
      nextBlocked();
    }
  };

  const onListKey = (e: React.KeyboardEvent) => {
    if (!options.length) return;
    if (e.altKey && e.metaKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const ws = options.find((o) => o.id === active)?.ws ?? selected;
      if (ws) moveInTriage(ws, e.key === 'ArrowUp' ? -1 : 1);
      return;
    }
    const at = Math.max(
      0,
      options.findIndex((o) => o.id === active),
    );
    let to: number | null = null;
    if (e.key === 'ArrowDown') to = Math.min(options.length - 1, at + 1);
    else if (e.key === 'ArrowUp') to = Math.max(0, at - 1);
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = options.length - 1;
    else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      const o = options[at];
      if (o) close(o.ws);
      return;
    }
    if (to === null) return;
    e.preventDefault();
    const o = options[to]!;
    if (o.pane) choosePane(o.ws, o.id);
    else choose(o.id);
  };

  /* ── pieces ── */

  const listDescId = `${uid}-desc`;
  const isActive = (id: string) => active === id;
  const activeOpt = options.some((o) => o.id === active) ? active : null;

  const toolbarBtn =
    'grid size-[1.375rem] shrink-0 place-items-center rounded-row text-term-ink-muted transition-[background-color,color,scale] duration-120 ease-out hover:bg-term-hover hover:text-term-ink-bright active:scale-[0.96] motion-reduce:transition-none';

  const pane = selectedWs?.panes?.find((p) => p.id === currentPane[selectedWs.id]) ?? null;

  return (
    <MotionConfig reducedMotion="user" transition={spring}>
      <div className="flex min-h-0 flex-1">
        <div
          ref={rootRef}
          onKeyDown={onRootKey}
          className={cn(
            'sidebar-live relative flex h-full min-h-0 shrink-0 flex-col overflow-hidden border-e border-term-rule bg-term-rail font-mono',
            // Width eases as a drawer. The expanded content is laid out at full
            // width throughout, so it is revealed and covered rather than
            // squeezed and reflowed on every frame.
            'transition-[width] duration-240 ease-drawer motion-reduce:transition-none',
            collapsed ? 'w-[2.75rem]' : 'w-full prose:w-[18.5rem]',
            className,
          )}
        >
          <p className="sr-only" aria-live="polite">
            {announce}
          </p>
          <p id={listDescId} className="sr-only">
            Arrow keys move between workspaces. Delete closes the selected one. In triage, Option
            Command Up or Down moves it, or hold a row and drag. Command B collapses the sidebar.
          </p>

          {collapsed ? (
            /* ── collapsed rail, 44 ─────────────────────────────────────────── */
            <div className="flex min-h-0 w-[2.75rem] flex-1 flex-col items-center gap-[0.1875rem] py-[0.625rem]">
              <button
                ref={toggleRef}
                type="button"
                onClick={toggleCollapsed}
                aria-label="Expand sidebar"
                aria-keyshortcuts="Meta+B"
                title="Expand sidebar  ⌘B"
                className="grid size-[1.5rem] shrink-0 place-items-center rounded-row bg-term-row-selected text-term-ink-bright transition-[scale] duration-120 ease-out active:scale-[0.96] motion-reduce:transition-none"
              >
                <Glyph name="sidebar" className="size-[0.75rem]" />
              </button>
              <span
                className="my-25 h-px w-[1.375rem] shrink-0 bg-term-rule-quiet"
                aria-hidden="true"
              />

              <div
                ref={railRef}
                role="listbox"
                tabIndex={0}
                aria-label="Workspaces"
                aria-describedby={listDescId}
                aria-activedescendant={activeOpt ? optId(activeOpt) : undefined}
                onKeyDown={onListKey}
                onDoubleClick={(e) => {
                  if (e.target === e.currentTarget) create();
                }}
                className="flex min-h-0 w-full flex-1 [scrollbar-width:none] flex-col items-center gap-[0.1875rem] overflow-y-auto rounded-row"
              >
                {ordered.map((w) => {
                  const on = w.id === selected;
                  return (
                    <motion.div
                      layout="position"
                      key={w.id}
                      id={optId(w.id)}
                      role="option"
                      aria-selected={on}
                      data-active={isActive(w.id) || undefined}
                      aria-label={`${w.name}, ${stateLabel[w.state]}${spokenTime(w.state, w.seconds) ? `, ${spokenTime(w.state, w.seconds)}` : ''}`}
                      title={`${w.name} · ${clockText(w.state, w.seconds)}`}
                      onClick={() => {
                        choose(w.id);
                        railRef.current?.focus({ preventScroll: true });
                      }}
                      className={cn(
                        'relative grid size-[2rem] shrink-0 cursor-pointer place-items-center rounded-control transition-[background-color] duration-120 ease-out motion-reduce:transition-none',
                        on ? 'bg-term-row-selected' : 'hover:bg-term-hover',
                      )}
                    >
                      {on && (
                        <span className="absolute start-0 top-1/2 h-[1rem] w-[2px] -translate-y-1/2 rounded-[2px] bg-term-selection-bar" />
                      )}
                      <StatusDot state={w.state} className="size-[0.75rem]" />
                    </motion.div>
                  );
                })}
              </div>

              {/* The count of blocked agents, at the foot. Collapsing costs the
                metadata, not the awareness. */}
              <button
                type="button"
                onClick={nextBlocked}
                disabled={!blocked.length}
                aria-label={`${blocked.length} need you. Select the next one.`}
                className="mt-25 shrink-0 rounded-row px-50 text-[0.625rem]/[0.8125rem] font-medium text-term-signal transition-[background-color] duration-120 ease-out hover:bg-term-hover disabled:text-term-ink-dim disabled:hover:bg-transparent motion-reduce:transition-none"
              >
                {blocked.length}
              </button>
            </div>
          ) : (
            /* ── expanded, 296 ──────────────────────────────────────────────── */
            <div className="flex min-h-0 w-full flex-1 flex-col prose:w-[18.5rem]">
              {/* Toolbar */}
              <div className="flex shrink-0 items-center gap-[0.375rem] ps-100 pe-[0.625rem] pt-[0.625rem] pb-[0.375rem]">
                <button
                  ref={toggleRef}
                  type="button"
                  onClick={toggleCollapsed}
                  aria-label="Collapse sidebar"
                  aria-keyshortcuts="Meta+B"
                  title="Collapse sidebar  ⌘B"
                  className={cn(toolbarBtn, 'bg-term-row-selected text-term-ink-bright')}
                >
                  <Glyph name="sidebar" className="size-[0.75rem]" />
                </button>
                <button
                  ref={bellRef}
                  type="button"
                  onClick={() => setPopover((p) => (p === 'bell' ? null : 'bell'))}
                  aria-haspopup="dialog"
                  aria-expanded={popover === 'bell'}
                  aria-label={
                    blocked.length
                      ? `Needs you, ${blocked.length} waiting`
                      : 'Needs you, nothing waiting'
                  }
                  title="Everything that needs you"
                  className={cn(
                    toolbarBtn,
                    'relative',
                    popover === 'bell' && 'bg-term-hover text-term-ink-bright',
                  )}
                >
                  <Glyph name="bell" className="size-[0.75rem]" />
                  {/* Unread: a dot, plus the count in the button's name. Never
                    the colour alone. */}
                  {blocked.length > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute end-[0.0625rem] top-[0.125rem] size-[0.375rem] rounded-pill bg-term-signal"
                    />
                  )}
                </button>
                <span className="min-w-0 flex-1" />
                <button
                  ref={menuBtnRef}
                  type="button"
                  onClick={() => setPopover((p) => (p === 'menu' ? null : 'menu'))}
                  aria-haspopup="menu"
                  aria-expanded={popover === 'menu'}
                  aria-label="Sort and density"
                  title="Sort ⌥⌘1–3 · Density ⌃⌘1–3"
                  className={cn(
                    toolbarBtn,
                    popover === 'menu' && 'bg-term-hover text-term-ink-bright',
                  )}
                >
                  <Glyph name="sort" className="size-[0.75rem]" />
                </button>
                <button
                  type="button"
                  onClick={create}
                  aria-label="New workspace"
                  title="New workspace"
                  className={toolbarBtn}
                >
                  <Glyph name="plus" className="size-[0.75rem]" />
                </button>
              </div>

              {/* Filter */}
              <div className="shrink-0 px-75 pb-[0.375rem]">
                <label className="flex h-[1.625rem] items-center gap-[0.375rem] rounded-control border border-term-rule bg-term-hover px-75 text-term-ink-muted transition-[border-color] duration-120 ease-out focus-within:border-term-rule-strong motion-reduce:transition-none">
                  <Glyph name="find" className="size-[0.625rem]" />
                  <span className="sr-only">Filter workspaces</span>
                  <input
                    ref={filterRef}
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape' && filter) {
                        e.preventDefault();
                        setFilter('');
                      } else if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        listRef.current?.focus();
                      }
                    }}
                    placeholder="Filter workspaces"
                    aria-keyshortcuts="Meta+K"
                    spellCheck={false}
                    autoComplete="off"
                    className="min-w-0 flex-1 bg-transparent text-[0.6875rem]/[0.875rem] text-term-ink-bright placeholder:text-term-ink-muted focus-visible:outline-none"
                  />
                  {filter ? (
                    <button
                      type="button"
                      onClick={() => {
                        setFilter('');
                        filterRef.current?.focus();
                      }}
                      aria-label="Clear filter"
                      className="grid size-[1rem] shrink-0 place-items-center rounded-row hover:bg-term-row-selected hover:text-term-ink-bright"
                    >
                      <Glyph name="close" className="size-[0.625rem]" />
                    </button>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="w-[1.5rem] shrink-0 text-end text-[0.59375rem]/[0.75rem]"
                    >
                      ⌘K
                    </span>
                  )}
                </label>
              </div>

              {/* Sort bar */}
              <div className="flex shrink-0 items-center gap-[0.375rem] px-100 pb-75 text-[0.625rem]/[0.8125rem]">
                <button
                  type="button"
                  onClick={() => applySort(sorts[(sorts.indexOf(sort) + 1) % sorts.length]!)}
                  aria-label={`Sort: ${sortLabel[sort]}. Change sort.`}
                  aria-keyshortcuts="Alt+Meta+1 Alt+Meta+2 Alt+Meta+3"
                  className="flex shrink-0 items-center gap-50 rounded-[0.25rem] bg-term-hover px-[0.375rem] py-25 whitespace-nowrap text-term-ink-muted transition-[background-color,color,scale] duration-120 ease-out hover:bg-term-row-selected hover:text-term-ink-muted-lift active:scale-[0.96] motion-reduce:transition-none"
                >
                  <Glyph name="sort" className="size-[0.5625rem]" />
                  {sortLabel[sort]}
                </button>
                <span className="min-w-0 flex-1" />
                <span className="min-w-0 truncate text-term-ink-dim">
                  {visible.length === items.length
                    ? `${items.length} workspace${items.length === 1 ? '' : 's'}`
                    : `${visible.length} of ${items.length}`}
                </span>
              </div>

              {/* List */}
              <div
                ref={listRef}
                role="listbox"
                tabIndex={0}
                aria-label="Workspaces"
                aria-describedby={listDescId}
                aria-activedescendant={activeOpt ? optId(activeOpt) : undefined}
                onKeyDown={onListKey}
                className="flex min-h-0 flex-1 [scrollbar-width:thin] [scrollbar-color:var(--color-term-rule)_transparent] flex-col gap-px overflow-y-auto px-50 pb-[0.375rem]"
              >
                <AnimatePresence initial={false} mode="popLayout">
                  {groups.map((g) => (
                    <motion.div
                      layout="position"
                      key={g.key}
                      role="group"
                      aria-labelledby={g.label ? `${uid}-g-${g.key}` : undefined}
                      aria-label={g.label ? undefined : sortLabel[sort]}
                      className="flex flex-col gap-px"
                    >
                      {g.label && (
                        <div
                          id={`${uid}-g-${g.key}`}
                          className="flex items-center gap-75 px-100 pt-75 pb-50 text-[0.59375rem]/[0.75rem]"
                        >
                          <span className="font-medium tracking-[0.11em] text-term-ink-dim uppercase">
                            {g.label}
                          </span>
                          <span className="text-term-ink-dim">{g.rows.length}</span>
                          <span
                            aria-hidden="true"
                            className="h-px min-w-0 flex-1 bg-term-rule-quiet"
                          />
                        </div>
                      )}
                      <AnimatePresence initial={false} mode="popLayout">
                        {g.rows.map((w) => {
                          const lifted = lift?.id === w.id;
                          const offset = !lift
                            ? 0
                            : lifted
                              ? (lift.landing ?? lift.translation)
                              : (plan?.offsets[w.id] ?? 0);
                          return (
                            <motion.div
                              // Triage moves rows itself, so layout animation
                              // stays off there; the commit would otherwise slide
                              // a row that already sits in its slot.
                              layout={sort === 'triage' ? false : 'position'}
                              key={w.id}
                              initial={{ opacity: 0, y: -4 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -4 }}
                              className={cn('relative flex flex-col', lifted && 'z-10')}
                            >
                              <div
                                ref={(el) => {
                                  if (el) rowEls.current.set(w.id, el);
                                  else rowEls.current.delete(w.id);
                                }}
                                {...dragProps(w.id)}
                                title={sort === 'triage' ? 'Hold to move' : undefined}
                                style={
                                  offset ? { transform: `translateY(${offset}px)` } : undefined
                                }
                                className={cn(
                                  'flex flex-col gap-px rounded-row',
                                  // A held finger would select text or open the
                                  // iOS callout instead of lifting the row.
                                  sort === 'triage' && 'select-none [-webkit-touch-callout:none]',
                                  // The lifted row tracks the pointer exactly; the
                                  // rest scoot, and it eases only as it settles.
                                  (lifted && lift?.landing === null) || settling
                                    ? 'transition-none'
                                    : 'transition-[transform] duration-240 ease-out motion-reduce:transition-none',
                                  lifted &&
                                    'cursor-grabbing bg-term-row-selected shadow-[0_4px_20px_0_rgb(0_0_0/0.45)]',
                                )}
                              >
                                <Row
                                  w={w}
                                  id={optId(w.id)}
                                  on={w.id === selected}
                                  focused={isActive(w.id)}
                                  density={density}
                                  onSelect={() => {
                                    choose(w.id);
                                    listRef.current?.focus({ preventScroll: true });
                                  }}
                                  onClose={() => close(w.id)}
                                />
                                {showPanes(w) &&
                                  w.panes!.map((p) => (
                                    <PaneRow
                                      key={p.id}
                                      p={p}
                                      id={optId(p.id)}
                                      current={currentPane[w.id] === p.id}
                                      focused={isActive(p.id)}
                                      onSelect={() => {
                                        choosePane(w.id, p.id);
                                        listRef.current?.focus({
                                          preventScroll: true,
                                        });
                                      }}
                                    />
                                  ))}
                              </div>
                            </motion.div>
                          );
                        })}
                      </AnimatePresence>
                    </motion.div>
                  ))}
                </AnimatePresence>

                {/* Empty states. Each names the way out. */}
                {items.length === 0 ? (
                  <div className="flex flex-col items-start gap-75 px-100 py-200 text-[0.65625rem]/[0.875rem] text-term-ink-muted">
                    <p>No workspaces open.</p>
                    <button
                      type="button"
                      onClick={create}
                      className="rounded-row bg-term-hover px-75 py-25 text-term-ink transition-[background-color,scale] duration-120 ease-out hover:bg-term-row-selected active:scale-[0.96] motion-reduce:transition-none"
                    >
                      New workspace
                    </button>
                  </div>
                ) : visible.length === 0 ? (
                  <div className="flex flex-col items-start gap-75 px-100 py-200 text-[0.65625rem]/[0.875rem] text-term-ink-muted">
                    <p className="min-w-0 break-words">
                      Nothing matches <span className="text-term-ink">{filter.trim()}</span>.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setFilter('');
                        filterRef.current?.focus();
                      }}
                      className="rounded-row bg-term-hover px-75 py-25 text-term-ink transition-[background-color,scale] duration-120 ease-out hover:bg-term-row-selected active:scale-[0.96] motion-reduce:transition-none"
                    >
                      Clear filter
                    </button>
                  </div>
                ) : null}

                {/* Empty space under the last row opens a workspace on double
                  click, as an empty tab bar does. */}
                <div
                  aria-hidden="true"
                  onDoubleClick={create}
                  title="Double click for a new workspace"
                  className="min-h-[2rem] flex-1"
                />
              </div>

              {/* Footer: live counts, or the undo offer after a close. */}
              <div className="flex h-[1.6875rem] shrink-0 items-center gap-[0.375rem] border-t border-term-rule-quiet px-100 text-[0.625rem]/[0.8125rem]">
                {closed ? (
                  <>
                    <span className="min-w-0 truncate text-term-ink-muted">
                      Closed <span className="text-term-ink">{closed.ws.name}</span>
                    </span>
                    <span className="min-w-0 flex-1" />
                    <button
                      type="button"
                      onClick={undo}
                      aria-keyshortcuts="Meta+Z"
                      className="shrink-0 rounded-row px-50 text-term-signal transition-[background-color] duration-120 ease-out hover:bg-term-hover motion-reduce:transition-none"
                    >
                      Undo
                    </button>
                  </>
                ) : (
                  <>
                    <span
                      className={cn(
                        'whitespace-nowrap',
                        blocked.length ? 'text-term-signal' : 'text-term-ink-dim',
                      )}
                    >
                      {blocked.length ? `${blocked.length} need you` : 'Nothing needs you'}
                    </span>
                    <span aria-hidden="true" className="text-term-ink-dim">
                      ·
                    </span>
                    <span className="min-w-0 truncate text-term-ink-dim">{running} running</span>
                    <span className="min-w-0 flex-1" />
                    <button
                      type="button"
                      onClick={nextBlocked}
                      disabled={!blocked.length}
                      aria-label="Next workspace that needs you"
                      aria-keyshortcuts="Alt+Tab"
                      className="shrink-0 rounded-row px-50 whitespace-nowrap text-term-ink-dim transition-[background-color,color] duration-120 ease-out enabled:hover:bg-term-hover enabled:hover:text-term-ink-muted-lift disabled:opacity-50 motion-reduce:transition-none"
                    >
                      ⌥⇥ next
                    </button>
                  </>
                )}
              </div>

              {popover === 'bell' && (
                <BellList
                  rows={blocked}
                  selected={selected}
                  onPick={(id) => {
                    choose(id);
                    setPopover(null);
                    listRef.current?.focus({ preventScroll: true });
                  }}
                  onDismiss={(refocus) => {
                    setPopover(null);
                    if (refocus) bellRef.current?.focus();
                  }}
                  anchor={bellRef}
                />
              )}
              {popover === 'menu' && (
                <ViewMenu
                  sort={sort}
                  density={density}
                  onSort={applySort}
                  onDensity={applyDensity}
                  onDismiss={(refocus) => {
                    setPopover(null);
                    if (refocus) menuBtnRef.current?.focus();
                  }}
                  anchor={menuBtnRef}
                />
              )}
            </div>
          )}
        </div>
        <MainView ws={selectedWs} pane={pane} />
      </div>
    </MotionConfig>
  );
}

/* ── the main view beside it ────────────────────────────────────────────── */

const lineTone = {
  dim: 'text-term-ink-muted',
  base: 'text-term-ink',
  bright: 'text-term-ink-bright',
  signal: 'text-term-signal',
  good: 'text-term-good',
  bad: 'text-term-bad',
} as const;

/* ── rows ───────────────────────────────────────────────────────────────── */

function Row({
  w,
  id,
  on,
  focused,
  density,
  onSelect,
  onClose,
}: {
  w: SidebarWorkspace;
  id: string;
  on: boolean;
  focused: boolean;
  density: Density;
  onSelect: () => void;
  onClose: () => void;
}) {
  const time = clockText(w.state, w.seconds);
  const spoken = spokenTime(w.state, w.seconds);
  // On the selected surface muted drops under 4.5:1, so the file lifts it.
  const meta = on ? 'text-term-ink-muted-lift' : 'text-term-ink-muted';
  const good = on ? 'text-term-ink-muted-lift' : 'text-term-good';
  const sep = (
    <span aria-hidden="true" className="text-term-ink-dim">
      ·
    </span>
  );

  return (
    <div
      id={id}
      role="option"
      aria-selected={on}
      data-active={focused || undefined}
      aria-label={[
        w.name,
        stateLabel[w.state],
        spoken,
        w.agent,
        `branch ${w.branch}`,
        w.host !== 'local' && `on ${w.host}`,
      ]
        .filter(Boolean)
        .join(', ')}
      onClick={onSelect}
      className={cn(
        'relative flex cursor-pointer flex-col gap-25 rounded-row py-50 ps-100 pe-75',
        'transition-[background-color] duration-120 ease-out motion-reduce:transition-none',
        on ? 'bg-term-row-selected' : 'hover:bg-term-hover',
      )}
    >
      {on && (
        <span
          aria-hidden="true"
          className="absolute inset-y-50 start-0 w-[2px] rounded-[2px] bg-term-selection-bar"
        />
      )}

      {/* Scan line: state, name, clock. */}
      <span className="flex min-w-0 items-center gap-[0.4375rem]">
        <StatusDot state={w.state} className="size-[0.75rem]" />
        <span
          className={cn(
            'min-w-0 flex-1 truncate text-[0.78125rem]/[1rem] font-medium',
            on ? 'text-term-ink-bright' : 'text-term-ink',
          )}
        >
          {w.name}
        </span>

        {/* Close from the clock. The ✕ takes the clock's place and the clock
            keeps its slot, so nothing on the line shifts. The slot reaches
            past the text so "near the clock" counts. Pointer only: the
            keyboard closes with Delete, which the listbox describes. */}
        <span className="group/clock relative -my-50 -me-75 flex shrink-0 items-center self-stretch py-50 ps-50 pe-75">
          <span
            aria-hidden="true"
            className={cn(
              'text-[0.65625rem]/[0.875rem] tabular-nums transition-[opacity] duration-120 ease-out group-hover/clock:opacity-0 motion-reduce:transition-none',
              clockTone[w.state],
            )}
          >
            {time}
          </span>
          <span
            aria-hidden="true"
            data-close
            title={`Close ${w.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className={cn(
              'absolute end-75 top-1/2 grid size-[1.125rem] -translate-y-1/2 place-items-center rounded-[0.25rem] text-term-ink-muted',
              on ? 'hover:bg-term-rule' : 'hover:bg-term-row-selected',
              'hover:text-term-ink-bright',
              // Icon swap: opacity, scale and blur together.
              'pointer-events-none scale-[0.25] opacity-0 blur-[4px]',
              'transition-[opacity,scale,filter,background-color] duration-120 ease-out motion-reduce:transition-none',
              'group-hover/clock:pointer-events-auto group-hover/clock:scale-100 group-hover/clock:opacity-100 group-hover/clock:blur-none',
            )}
          >
            <Glyph name="close" className="size-[0.625rem]" />
          </span>
        </span>
      </span>

      {/* Context line. Wraps instead of clipping, and the wrapped line is cut
          off, so fields leave from the right in the order the file settles
          on: ports, then diff, then branch. Nothing is ever half shown. */}
      {density !== 'compact' && (
        <span
          aria-hidden="true"
          className="flex h-[0.875rem] flex-wrap items-center gap-x-[0.375rem] overflow-hidden ps-[0.9375rem] text-[0.65625rem]/[0.875rem]"
        >
          <span className={cn('shrink-0', on ? 'text-term-ink-bright' : 'text-term-ink')}>
            {w.agent}
          </span>
          <span className="flex shrink-0 items-center gap-[0.375rem]">
            {sep}
            <span className={cn('flex items-center gap-[0.1875rem]', meta)}>
              <Glyph name="branch" className="size-[0.625rem]" />
              {w.branch}
            </span>
          </span>
          {w.panes?.length ? (
            <span className="flex shrink-0 items-center gap-[0.375rem]">
              {sep}
              <span className={cn('flex items-center gap-[0.1875rem]', meta)}>
                <Glyph name="panes" className="size-[0.625rem]" />
                {w.panes.length}
              </span>
            </span>
          ) : null}
          {w.diff && (
            <span className="flex shrink-0 items-center gap-[0.375rem]">
              {sep}
              <span className={good}>{w.diff}</span>
            </span>
          )}
          {w.ports && (
            <span className="flex shrink-0 items-center gap-[0.375rem]">
              {sep}
              <span className={good}>{w.ports}</span>
            </span>
          )}
        </span>
      )}

      {density === 'expanded' && (
        <span
          aria-hidden="true"
          className={cn(
            'truncate ps-[0.9375rem] text-[0.65625rem]/[0.875rem]',
            on ? 'text-term-ink-muted-lift' : 'text-term-ink-dim',
          )}
        >
          {w.path}
        </span>
      )}
    </div>
  );
}

function PaneRow({
  p,
  id,
  current,
  focused,
  onSelect,
}: {
  p: SidebarPane;
  id: string;
  current: boolean;
  focused: boolean;
  onSelect: () => void;
}) {
  const time = p.note ?? clockText(p.state, p.seconds);
  return (
    <div
      id={id}
      role="option"
      aria-selected={current}
      data-active={focused || undefined}
      aria-label={[
        `${p.agent} pane`,
        stateLabel[p.state],
        p.note ?? spokenTime(p.state, p.seconds),
        current && 'showing',
      ]
        .filter(Boolean)
        .join(', ')}
      onClick={onSelect}
      className={cn(
        'flex cursor-pointer items-center gap-[0.4375rem] rounded-row py-50 ps-[1.625rem] pe-75',
        'transition-[background-color] duration-120 ease-out motion-reduce:transition-none',
        current ? 'bg-term-hover' : 'hover:bg-term-hover',
      )}
    >
      <StatusDot state={p.state} className="size-[0.75rem]" />
      <span
        className={cn(
          'min-w-0 flex-1 truncate text-[0.6875rem]/[0.875rem]',
          current ? 'text-term-ink-bright' : 'text-term-ink-muted',
        )}
      >
        {p.agent}
      </span>
      <span
        aria-hidden="true"
        className={cn('shrink-0 text-[0.65625rem]/[0.875rem]', clockTone[p.state])}
      >
        {time}
      </span>
    </div>
  );
}

/* ── popovers ───────────────────────────────────────────────────────────── */

/** Closes on Escape or a press outside both the popover and its trigger. */
function useDismiss(
  ref: React.RefObject<HTMLElement | null>,
  anchor: React.RefObject<HTMLElement | null>,
  onDismiss: (refocus: boolean) => void,
) {
  useEffect(() => {
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || anchor.current?.contains(t)) return;
      onDismiss(false);
    };
    document.addEventListener('pointerdown', down);
    return () => document.removeEventListener('pointerdown', down);
  }, [ref, anchor, onDismiss]);
}

/** Up, Down, Home and End across a popover's items. */
function moveFocus(e: React.KeyboardEvent<HTMLElement>, selector: string) {
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>(selector)];
  const at = items.indexOf(document.activeElement as HTMLElement);
  let to = -1;
  if (e.key === 'ArrowDown') to = (at + 1) % items.length;
  else if (e.key === 'ArrowUp') to = (at - 1 + items.length) % items.length;
  else if (e.key === 'Home') to = 0;
  else if (e.key === 'End') to = items.length - 1;
  if (to < 0) return;
  e.preventDefault();
  items[to]?.focus();
}

const popoverMotion =
  'transition-[opacity,translate] duration-180 ease-out starting:-translate-y-50 starting:opacity-0 motion-reduce:transition-none';

function BellList({
  rows,
  selected,
  onPick,
  onDismiss,
  anchor,
}: {
  rows: readonly SidebarWorkspace[];
  selected: string | null;
  onPick: (id: string) => void;
  onDismiss: (refocus: boolean) => void;
  anchor: React.RefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const headId = useId();
  useDismiss(ref, anchor, onDismiss);

  useEffect(() => {
    (
      ref.current?.querySelector<HTMLElement>('[data-item]') ??
      ref.current?.querySelector<HTMLElement>('button')
    )?.focus();
  }, []);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-labelledby={headId}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          onDismiss(true);
        } else moveFocus(e, '[data-item]');
      }}
      className={cn(
        'absolute start-75 top-[2.375rem] z-20 flex w-[calc(100%-1rem)] max-w-[17.5rem] flex-col gap-px overflow-hidden rounded-control border border-term-rule bg-term-rail px-50 pb-75 shadow-[0_6px_28px_0_rgb(0_0_0/0.5)]',
        popoverMotion,
      )}
    >
      <div className="flex items-start">
        <div className="flex min-w-0 flex-1 items-center gap-75 self-stretch px-100 pt-75 pb-50 text-[0.59375rem]/[0.75rem]">
          <span id={headId} className="font-medium tracking-[0.11em] text-term-ink-dim uppercase">
            Needs you
          </span>
          <span className="text-term-ink-dim">{rows.length}</span>
          <span aria-hidden="true" className="h-px min-w-0 flex-1 bg-term-rule-quiet" />
        </div>
        {/* Level with the label: closes without switching. */}
        <button
          type="button"
          onClick={() => onDismiss(true)}
          aria-label="Close list"
          className="me-25 mt-50 grid size-[1.375rem] shrink-0 place-items-center rounded-row text-term-ink-muted transition-[background-color,color,scale] duration-120 ease-out hover:bg-term-hover hover:text-term-ink-bright active:scale-[0.96] motion-reduce:transition-none"
        >
          <Glyph name="close" className="size-[0.75rem]" />
        </button>
      </div>

      {rows.length ? (
        rows.map((w) => {
          const on = w.id === selected;
          return (
            <button
              key={w.id}
              type="button"
              data-item
              onClick={() => onPick(w.id)}
              aria-label={`${w.name}, ${spokenTime(w.state, w.seconds)}, ${w.agent}. Switch to it.`}
              className={cn(
                'relative flex flex-col gap-25 rounded-row py-50 ps-100 pe-75 text-start',
                'transition-[background-color] duration-120 ease-out motion-reduce:transition-none',
                on ? 'bg-term-row-selected' : 'hover:bg-term-hover focus-visible:bg-term-hover',
              )}
            >
              {on && (
                <span className="absolute inset-y-50 start-0 w-[2px] rounded-[2px] bg-term-selection-bar" />
              )}
              <span className="flex w-full min-w-0 items-center gap-[0.4375rem]">
                <StatusDot state="blocked" className="size-[0.75rem]" />
                <span
                  className={cn(
                    'min-w-0 flex-1 truncate text-[0.78125rem]/[1rem] font-medium',
                    on ? 'text-term-ink-bright' : 'text-term-ink',
                  )}
                >
                  {w.name}
                </span>
                <span className="shrink-0 text-[0.65625rem]/[0.875rem] text-term-signal">
                  {clock(w.seconds)}
                </span>
              </span>
              <span className="flex h-[0.875rem] flex-wrap items-center gap-x-[0.375rem] overflow-hidden ps-[0.9375rem] text-[0.65625rem]/[0.875rem]">
                <span className={on ? 'text-term-ink-bright' : 'text-term-ink'}>{w.agent}</span>
                <span className="text-term-ink-dim">·</span>
                <span
                  className={cn(
                    'flex items-center gap-[0.1875rem]',
                    on ? 'text-term-ink-muted-lift' : 'text-term-ink-muted',
                  )}
                >
                  <Glyph name="branch" className="size-[0.625rem]" />
                  {w.branch}
                </span>
              </span>
            </button>
          );
        })
      ) : (
        <p className="px-100 py-75 text-[0.65625rem]/[0.875rem] text-term-ink-muted">
          Nothing is waiting on you.
        </p>
      )}

      <p
        aria-hidden="true"
        className="flex gap-75 ps-75 pt-[0.4375rem] text-[0.625rem]/[0.8125rem] text-term-ink-dim"
      >
        <span>↵ switch</span>
        <span>·</span>
        <span>esc close</span>
      </p>
    </div>
  );
}

function ViewMenu({
  sort,
  density,
  onSort,
  onDensity,
  onDismiss,
  anchor,
}: {
  sort: Sort;
  density: Density;
  onSort: (s: Sort) => void;
  onDensity: (d: Density) => void;
  onDismiss: (refocus: boolean) => void;
  anchor: React.RefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, anchor, onDismiss);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  }, []);

  const item = (checked: boolean, label: string, keys: string, onPick: () => void) => (
    <button
      key={label}
      type="button"
      role="menuitemradio"
      aria-checked={checked}
      onClick={() => {
        onPick();
        onDismiss(true);
      }}
      className="flex items-center gap-75 rounded-row px-75 py-50 text-start text-[0.6875rem]/[0.875rem] text-term-ink transition-[background-color] duration-120 ease-out hover:bg-term-hover focus-visible:bg-term-hover motion-reduce:transition-none"
    >
      {/* The check is a glyph, not a colour: the current one reads in any
          contrast mode. */}
      <span aria-hidden="true" className="w-[0.75rem] shrink-0 text-term-ink-bright">
        {checked ? '✓' : ''}
      </span>
      <span className="min-w-0 flex-1">{label}</span>
      <span aria-hidden="true" className="shrink-0 text-term-ink-dim">
        {keys}
      </span>
    </button>
  );

  return (
    <div
      ref={ref}
      role="menu"
      aria-label="Sort and density"
      onKeyDown={(e) => {
        if (e.key === 'Escape' || e.key === 'Tab') {
          if (e.key === 'Escape') e.preventDefault();
          e.stopPropagation();
          onDismiss(e.key === 'Escape');
        } else moveFocus(e, '[role="menuitemradio"]');
      }}
      className={cn(
        'absolute end-[0.625rem] top-[2.375rem] z-20 flex w-[13rem] flex-col overflow-hidden rounded-control border border-term-rule bg-term-rail p-50 shadow-[0_6px_28px_0_rgb(0_0_0/0.5)]',
        popoverMotion,
      )}
    >
      <p className="px-75 pt-50 pb-25 text-[0.59375rem]/[0.75rem] font-medium tracking-[0.11em] text-term-ink-dim uppercase">
        Sort
      </p>
      <div role="group" aria-label="Sort" className="flex flex-col">
        {sorts.map((s, i) => item(sort === s, sortLabel[s], `⌥⌘${i + 1}`, () => onSort(s)))}
      </div>
      <span aria-hidden="true" className="mx-75 my-50 h-px bg-term-rule-quiet" />
      <p className="px-75 pt-25 pb-25 text-[0.59375rem]/[0.75rem] font-medium tracking-[0.11em] text-term-ink-dim uppercase">
        Density
      </p>
      <div role="group" aria-label="Density" className="flex flex-col">
        {densities.map((d, i) =>
          item(density === d, densityLabel[d], `⌃⌘${i + 1}`, () => onDensity(d)),
        )}
      </div>
    </div>
  );
}

/* ── the main view ──────────────────────────────────────────────────────── */

/**
 * What the selected workspace is showing, so choosing a row visibly does
 * something. Display only: it takes no focus, and below the prose breakpoint
 * it gives its width to the sidebar.
 */
function MainView({ ws, pane }: { ws: SidebarWorkspace | null; pane: SidebarPane | null }) {
  const failedPane = pane?.state === 'failed';
  const waiting = !failedPane && ws?.state === 'blocked';
  const lines = failedPane
    ? [
        { text: `$ ${pane.agent}`, tone: 'dim' as const },
        {
          text: `✕ ${pane.note ?? 'exited'}: session expired`,
          tone: 'bad' as const,
        },
        { text: `run ${pane.agent} login, then retry`, tone: 'dim' as const },
      ]
    : (ws?.lines ?? []);

  return (
    <div
      aria-hidden="true"
      className="relative hidden min-w-0 flex-1 flex-col font-mono prose:flex"
    >
      {waiting && (
        <span className="pointer-events-none absolute inset-75 z-10 rounded-[0.3rem] border-[1.5px] border-ring motion-safe:animate-ring" />
      )}
      <div className="flex shrink-0 items-center gap-75 border-b border-term-rule px-200 py-75 text-[0.65625rem]/[0.875rem] text-term-ink-muted">
        {ws ? (
          <>
            <span className="text-term-ink-bright">{ws.name}</span>
            <span className="text-term-ink-dim">·</span>
            <span>{pane?.agent ?? ws.agent}</span>
            <span className="ms-auto truncate text-term-ink-dim">{ws.path}</span>
          </>
        ) : (
          <span>No workspace selected</span>
        )}
      </div>
      <div className="mt-auto flex min-h-0 flex-col gap-25 px-200 py-200 text-[0.71875rem]/[1.125rem]">
        {lines.map((l, i) => (
          <span key={i} className={cn('truncate', lineTone[l.tone ?? 'base'])}>
            {l.text}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ── the window it lives in ─────────────────────────────────────────────── */

/**
 * The live sidebar in a window frame. Same chrome as the static window mocks,
 * so the two read as the same product.
 */
export function SidebarWindow({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'flex h-[36rem] flex-col overflow-hidden rounded-card border border-term-rule bg-term text-start prose:h-[43.75rem]',
        'shadow-[0_24px_60px_-20px_rgb(0_0_0/0.55)]',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="flex shrink-0 items-center gap-100 border-b border-term-rule px-100 py-75 font-mono text-[0.65625rem]/[0.875rem]"
      >
        <span className="flex shrink-0 gap-50">
          <span className="size-[0.5rem] rounded-pill bg-term-rule-strong" />
          <span className="size-[0.5rem] rounded-pill bg-term-rule-strong" />
          <span className="size-[0.5rem] rounded-pill bg-term-rule-strong" />
        </span>
        <span className="truncate text-term-ink-muted">{'>_'} cmux</span>
      </div>
      <LiveSidebar />
    </div>
  );
}

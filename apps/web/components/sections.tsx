import { ArrowUpRight } from '@phosphor-icons/react/dist/ssr';
import {
  AppWindow,
  BellRing,
  Columns2,
  Cookie,
  Cpu,
  FileCog,
  FileJson,
  Globe,
  History,
  Network,
  Plug,
  Scale,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { AppShell } from '@/components/app-shell';
import { SidebarWindow } from '@/components/sidebar';
import { PanelCarousel } from '@/components/panel-carousel';
import { Reveal, CopyCommand } from '@/components/interactive';
import { Kbd } from '@/components/kbd';
import { ScrubbedTagline, InteractiveCta } from '@/components/magic-cta';
import { LogoLoop } from '@/components/logo-loop';
import { Testimonial } from '@/components/design-testimonial';
import {
  agents,
  capabilities,
  credit,
  faq,
  finalCta,
  foundation,
  hero,
  install,
  nav,
  openSource,
  panels,
  platforms,
  problem,
  programmable,
  shortcuts,
  sidebar,
  site,
  tagline,
  type Point,
} from '@/content/site';
import { heroShell, panelShells } from '@/content/shell';
import { testimonialSection } from '@/content/testimonials';

/* ── primitives ─────────────────────────────────────────────────────────── */

export function Section({
  id,
  children,
  labelledBy,
  className,
}: {
  id?: string;
  children: React.ReactNode;
  labelledBy?: string;
  className?: string;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn('px-400 py-800 split:px-700 split:py-900', className)}
    >
      <div className="mx-auto w-full max-w-[var(--container-page)]">{children}</div>
    </section>
  );
}

function Button({
  href,
  children,
  variant = 'solid',
}: {
  href: string;
  children: React.ReactNode;
  variant?: 'solid' | 'quiet';
}) {
  return (
    <a
      href={href}
      className={cn(
        // 8px vertical, 12px horizontal — the mandated control padding.
        'inline-flex items-center gap-50 rounded-control px-100 py-75 text-base font-semibold',
        'transition-[transform,background-color,border-color,color] duration-180 ease-out',
        'active:scale-[0.98]',
        variant === 'solid'
          ? 'bg-ink text-ink-inverse hover:bg-ink/90'
          : 'border border-rule-strong text-ink hover:bg-hover',
      )}
    >
      {children}
    </a>
  );
}


/* ── sections ───────────────────────────────────────────────────────────── */

export function Hero({ stars }: { stars: number }) {
  return (
    <section id="top" className="px-400 pb-800 split:px-700">
      <div className="mx-auto w-full max-w-[var(--container-page)]">
        {/* The first screen, and only the words.

            Height is the viewport less the shell gutter above the sheet, so the
            block ends exactly on the fold rather than a gutter past it. svh
            rather than vh: on a phone vh is the tallest the viewport ever gets,
            so the centre would sit low until the browser chrome collapsed.

            min rather than a fixed height, so a short landscape viewport grows
            the block instead of cropping the proof line out of it.

            The top padding is the floating nav's footprint: it sits at top-400
            and its bar is 3.4rem, and it is fixed, so it takes no space in the
            flow and centring on the raw viewport ran the headline underneath
            it. Padding the box means the content centres in what is actually
            visible. On a phone, where the headline runs to four lines, this is
            the difference between reading it and losing the first line. */}
        <div
          className={cn(
            'flex min-h-[calc(100svh_-_var(--spacing-200))] flex-col items-center justify-center text-center',
            'pt-[calc(var(--spacing-400)_+_3.4rem)]',
            'split:min-h-[calc(100svh_-_var(--spacing-300))]',
          )}
        >
          <div className="flex flex-col items-center">
            {/* 680px measure cap on the heading and its subheading. */}
            <h1 className="max-w-[var(--container-measure)] text-4xl font-semibold leading-[1.05] tracking-tight split:text-6xl">
              {hero.headline}
            </h1>
            <p className="mt-300 max-w-[var(--container-measure)] text-lg leading-relaxed text-ink-soft">
              {hero.sub}
            </p>
            <div className="mt-500 flex flex-wrap items-center justify-center gap-100">
              <InteractiveCta href={hero.primary.href}>{hero.primary.label}</InteractiveCta>
              <Button href={hero.secondary.href} variant="quiet">
                {hero.secondary.label}
                <ArrowUpRight size={15} weight="regular" aria-hidden="true" />
              </Button>
            </div>
            <p className="mt-400 border-t border-rule pt-200 font-mono text-xs tabular-nums text-ink-muted">
              <span className="text-ink-soft">{stars.toLocaleString('en-US')}</span> stars on GitHub
              &nbsp;·&nbsp; <span className="text-ink-soft">GPL 3.0</span> &nbsp;·&nbsp; Swift and
              AppKit
            </p>
          </div>
        </div>

        {/* Below the fold now, so it is something you scroll to rather than
            something competing with the headline for the first screen. */}
        <AppShell state={heroShell} className="mt-600 w-full" />
      </div>
    </section>
  );
}

export function ToolStrip() {
  return (
    <div className="px-400 py-500 split:px-700">
      <div
        className="mx-auto w-full max-w-[var(--container-page)]"
        role="group"
        aria-label={agents.label}
      >
        <LogoLoop markHeight={1.62} gap={72} speed={40} />
      </div>
    </div>
  );
}

export function Problem() {
  return (
    <Section labelledBy="problem-h">
      <Reveal>
        <div className="mx-auto max-w-[var(--container-measure)] text-center">
          <h2 id="problem-h" className="text-3xl font-semibold leading-tight tracking-tight">
            {problem.heading}
          </h2>
          <p className="mt-300 text-lg leading-relaxed text-ink-soft">{problem.body}</p>
        </div>
      </Reveal>
    </Section>
  );
}

export function Tagline() {
  return (
    <Section>
      <div className="flex flex-col items-center gap-400 text-center">
        <ScrubbedTagline lines={tagline.lines} />
        <p className="max-w-[52ch] text-base leading-relaxed text-ink-soft">{tagline.body}</p>
      </div>
    </Section>
  );
}


/**
 * The one place a point's icon name becomes a component. Named imports rather
 * than lucide's dynamic loader, so the bundle carries only these marks and
 * not the whole set, and a typo fails the build instead of the page.
 */
const pointIcons: Record<string, LucideIcon> = {
  AppWindow,
  BellRing,
  Columns2,
  Cookie,
  Cpu,
  FileCog,
  FileJson,
  Globe,
  History,
  Network,
  Plug,
  Scale,
  Users,
};

/**
 * One panel: the claim on the left, the window in that state on the right.
 *
 * Dark in both themes, and a step lighter than the window it holds, so the
 * stack reads sheet, then stage, then terminal. The heading is an h3 under the
 * section's h2, which keeps the outline honest now that five sections have
 * become five panels.
 */
function Panel({
  id,
  eyebrow,
  heading,
  points,
}: {
  id: string;
  eyebrow: string;
  heading: string;
  points: readonly Point[];
}) {
  const state = panelShells[id];
  if (!state) return null;
  return (
    <div className="flex h-full flex-col gap-300 rounded-card border border-stage-rule bg-stage p-300 prose:gap-400 prose:p-500 split:gap-500 split:p-600">
      <div className="flex flex-col items-center text-center">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-stage-ink-muted">
          {eyebrow}
        </p>
        <h3 className="mt-100 max-w-[22ch] text-xl font-semibold leading-tight tracking-tight text-stage-ink prose:mt-200 prose:text-2xl split:text-3xl">
          {heading}
        </h3>
        {/* A row rather than a stack once there is width for it. Centred
            bullets in a column leave their markers hanging in the gutter, and
            three short claims side by side read as one line of evidence. */}
        <ul className="mt-300 grid w-full gap-200 border-t border-stage-rule pt-300 prose:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))] prose:gap-300">
          {points.map((pt) => {
            const Icon = pointIcons[pt.icon];
            return (
              <li
                key={pt.text}
                // items-start, not items-baseline: an SVG's baseline is its
                // bottom edge, so a mark on a baseline row hangs below the
                // text it labels. The em offset nudges it onto the cap line.
                className="flex items-start justify-center gap-100 text-sm text-stage-ink-soft prose:flex-col prose:items-center prose:gap-100 prose:text-base"
              >
                {Icon ? (
                  <Icon
                    aria-hidden="true"
                    strokeWidth={1.75}
                    // Sized in em so the mark tracks the point's own type
                    // rather than needing a second breakpoint of its own.
                    className="size-[1.05em] shrink-0 translate-y-[0.14em] text-stage-ink-muted prose:translate-y-0"
                  />
                ) : null}
                {pt.text}
              </li>
            );
          })}
        </ul>
      </div>

      <AppShell state={state} />
    </div>
  );
}

/**
 * The carousel, now two panels: the browser and the remote host, the two
 * states of the window that nothing else on the page shows. Attention and
 * organization are argued by the live sidebar above it.
 */
export function Panels() {
  const items = capabilities.map((c) => ({
    id: c.id,
    heading: c.heading,
    content: <Panel id={c.id} eyebrow={c.eyebrow} heading={c.heading} points={c.points} />,
  }));

  return (
    <Section labelledBy="panels-h">
      <Reveal>
        <div className="mx-auto max-w-[var(--container-measure)] text-center">
          <h2 id="panels-h" className="text-3xl font-semibold leading-tight tracking-tight">
            {panels.heading}
          </h2>
          <p className="mt-200 text-base text-ink-muted">{panels.body}</p>
        </div>
      </Reveal>

      <PanelCarousel items={items} label={panels.label} />
    </Section>
  );
}

/**
 * Programmability and the libghostty foundation, as words.
 *
 * Both used to be carousel windows, but what they say is a command line and a
 * set of facts, not interface. Set as text on two Bone cards they read faster
 * and cost the page two fewer terminals. The ids stay, so #program and
 * #foundation still land somewhere.
 */
export function UnderTheHood() {
  return (
    <Section labelledBy="program-h">
      <div className="grid gap-400 split:grid-cols-2">
        <Reveal className="h-full">
          <div id="program" className="flex h-full flex-col rounded-card bg-panel p-300 prose:p-500">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-ink-muted">
              {programmable.eyebrow}
            </p>
            <h2 id="program-h" className="mt-100 text-2xl font-semibold leading-tight tracking-tight">
              {programmable.heading}
            </h2>
            <p className="mt-200 text-base leading-relaxed text-ink-soft">{programmable.body}</p>

            <ul className="mt-300 flex flex-col border-t border-rule">
              {programmable.cli.map((c) => (
                <li
                  key={c.cmd}
                  className="flex flex-wrap items-baseline justify-between gap-x-200 gap-y-25 border-b border-rule py-100"
                >
                  <code className="min-w-0 break-all font-mono text-sm text-ink">{c.cmd}</code>
                  <span className="shrink-0 text-sm text-ink-muted">{c.note}</span>
                </li>
              ))}
            </ul>

            <p className="mt-300 font-mono text-xs uppercase tracking-[0.14em] text-ink-muted">
              cmux.json
            </p>
            <pre className="mt-75 overflow-x-auto rounded-control bg-sheet-raised p-200 font-mono text-xs leading-relaxed text-ink">
              {programmable.config}
            </pre>
          </div>
        </Reveal>

        <Reveal delay={100} className="h-full">
          <div id="foundation" className="flex h-full flex-col rounded-card bg-panel p-300 prose:p-500">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-ink-muted">
              {foundation.eyebrow}
            </p>
            <h2 className="mt-100 text-2xl font-semibold leading-tight tracking-tight">
              {foundation.heading}
            </h2>
            <p className="mt-200 text-base leading-relaxed text-ink-soft">{foundation.body}</p>

            <dl className="mt-auto grid gap-x-300 pt-300 prose:grid-cols-2">
              {foundation.facts.map((f) => {
                const Icon = pointIcons[f.icon];
                return (
                  <div key={f.k} className="flex items-start gap-100 border-t border-rule py-200">
                    {Icon ? (
                      <Icon
                        aria-hidden="true"
                        strokeWidth={1.75}
                        className="mt-25 size-[1.05em] shrink-0 text-ink-muted"
                      />
                    ) : null}
                    <div className="min-w-0">
                      <dt className="font-mono text-xs uppercase tracking-[0.14em] text-ink-muted">
                        {f.k}
                      </dt>
                      <dd className="mt-25 text-base text-ink">{f.v}</dd>
                    </div>
                  </div>
                );
              })}
            </dl>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}

/**
 * The new sidebar, live.
 *
 * The window sits on the same dark stage as the carousel panels, so the two
 * read as one product shown twice: once as states, once as something you can
 * drive. The notes beside it are the design reasoning, and every one of them
 * is something the window will do if you try it.
 */
export function SidebarShowcase() {
  return (
    <Section id="sidebar" labelledBy="sidebar-h">
      <Reveal>
        <div className="mx-auto max-w-[var(--container-measure)] text-center">
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-ink-muted">
            {sidebar.eyebrow}
          </p>
          <h2
            id="sidebar-h"
            className="mt-100 text-3xl font-semibold leading-tight tracking-tight"
          >
            {sidebar.heading}
          </h2>
          <p className="mt-200 text-base text-ink-muted">{sidebar.body}</p>
        </div>
      </Reveal>

      <Reveal delay={100}>
        <div className="mt-600 grid gap-400 rounded-card border border-stage-rule bg-stage p-75 prose:p-400 split:grid-cols-[minmax(0,1fr)_19rem] split:gap-500 split:p-500">
          <SidebarWindow />

          <div className="flex flex-col gap-300 px-100 pb-100 text-stage-ink prose:p-0">
            <ul className="flex flex-col gap-300">
              {sidebar.notes.map((n) => (
                <li key={n.title} className="border-t border-stage-rule pt-200">
                  <h3 className="text-base font-semibold leading-snug">{n.title}</h3>
                  <p className="mt-75 text-sm leading-relaxed text-stage-ink-soft">{n.text}</p>
                </li>
              ))}
            </ul>

            <div className="mt-auto border-t border-stage-rule pt-200">
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-stage-ink-muted">
                Try it
              </p>
              <dl className="mt-100 grid gap-x-200 gap-y-75 text-sm prose:grid-cols-2">
                {sidebar.keys.map((k) => (
                  <div key={k.label} className="flex items-center justify-between gap-100">
                    <dt className="text-stage-ink-soft">{k.label}</dt>
                    <dd className="shrink-0 font-mono text-stage-ink">{k.keys.join('')}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-100 text-xs leading-relaxed text-stage-ink-muted">
                Shortcuts work while the sidebar has focus.
              </p>
            </div>
          </div>
        </div>
      </Reveal>
    </Section>
  );
}

export function Testimonials() {
  return (
    <Section labelledBy="testimonials-h">
      <div className="mx-auto max-w-[var(--container-measure)] text-center">
        <h2 id="testimonials-h" className="text-3xl font-semibold leading-tight tracking-tight">
          {testimonialSection.heading}
        </h2>
        <p className="mt-200 text-base text-ink-muted">{testimonialSection.note}</p>
      </div>
      {/* No fixed height any more: this treatment shows one quote and sizes to
          it, with a floor under the quote so rotation does not shift the page. */}
      <div className="mt-500">
        <Testimonial />
      </div>
    </Section>
  );
}


export function Shortcuts() {
  return (
    <Section id="shortcuts" labelledBy="shortcuts-h">
      <Reveal>
        <div className="mx-auto max-w-[var(--container-measure)] text-center">
          <h2 id="shortcuts-h" className="text-3xl font-semibold leading-tight tracking-tight">
            {shortcuts.heading}
          </h2>
          <p className="mt-300 text-base leading-relaxed text-ink-soft">{shortcuts.body}</p>
        </div>

        <div className="mt-500 grid gap-500 prose:grid-cols-3 prose:gap-400">
          {shortcuts.groups.map((g) => (
            <div key={g.name} className="rounded-card bg-panel p-300">
              <p className="border-b border-rule pb-100 font-mono text-xs uppercase tracking-[0.14em] text-ink-muted">
                {g.name}
              </p>
              <ul className="flex flex-col">
                {g.items.map((it) => (
                  <li
                    key={it.label}
                    className="flex items-baseline justify-between gap-200 border-b border-rule py-200"
                  >
                    <span className="text-base text-ink-soft">{it.label}</span>
                    <Kbd keys={it.keys} className="shrink-0" />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Reveal>
    </Section>
  );
}


export function Platforms() {
  return (
    <Section labelledBy="platforms-h">
      <Reveal>
        <h2 id="platforms-h" className="text-center text-3xl font-semibold leading-tight tracking-tight">
          {platforms.heading}
        </h2>
        <ul className="mt-400 flex flex-col gap-200">
          {platforms.rows.map((r) => (
            <li
              key={r.name}
              className="flex flex-wrap items-baseline gap-x-300 gap-y-75 rounded-card bg-panel px-300 py-300"
            >
              <span className="min-w-[10rem] text-base font-medium text-ink">{r.name}</span>
              <span className="rounded-pill border border-rule-strong px-75 py-0 font-mono text-xs uppercase tracking-[0.1em] text-ink-soft">
                {r.state}
              </span>
              <span className="text-sm text-ink-muted">{r.note}</span>
            </li>
          ))}
        </ul>
      </Reveal>
    </Section>
  );
}

export function Install() {
  return (
    <Section labelledBy="install-h">
      <Reveal>
        <div className="flex flex-col items-center gap-400 text-center">
          <div className="flex flex-col items-center">
            <h2 id="install-h" className="text-3xl font-semibold leading-tight tracking-tight">
              {install.heading}
            </h2>
            <p className="mt-300 max-w-[46ch] text-base leading-relaxed text-ink-soft">
              {install.dmg}
            </p>
            <div className="mt-400">
              <Button href={site.download}>Download for Mac</Button>
            </div>
          </div>
          <div className="flex flex-col items-center">
            <p className="mb-200 font-mono text-xs uppercase tracking-[0.12em] text-ink-muted">
              Or with Homebrew
            </p>
            <CopyCommand command={install.brew} />
          </div>
        </div>
      </Reveal>
    </Section>
  );
}

export function OpenSource() {
  return (
    <Section id="open-source" labelledBy="os-h">
      <Reveal>
        <div className="mx-auto max-w-[var(--container-measure)] text-center">
          <h2 id="os-h" className="text-3xl font-semibold leading-tight tracking-tight">
            {openSource.heading}
          </h2>
          <p className="mt-300 text-lg leading-relaxed text-ink-soft">{openSource.body}</p>
          <div className="mt-400 flex flex-wrap justify-center gap-100">
            <Button href={site.repo} variant="quiet">
              Read the source
              <ArrowUpRight size={15} weight="regular" aria-hidden="true" />
            </Button>
            <Button href={site.discord} variant="quiet">
              Join the Discord
              <ArrowUpRight size={15} weight="regular" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </Reveal>
    </Section>
  );
}

export function Faq() {
  return (
    <Section id="faq" labelledBy="faq-h">
      <h2 id="faq-h" className="text-center text-3xl font-semibold leading-tight tracking-tight">
        Questions
      </h2>
      <div className="mt-400 grid gap-x-600 prose:grid-cols-2">
        {faq.map((f) => (
          <details key={f.q} className="group h-fit border-t border-rule">
            <summary className="flex cursor-pointer list-none items-baseline gap-200 py-300 text-lg font-medium text-ink [&::-webkit-details-marker]:hidden">
              <span
                aria-hidden="true"
                className="mt-[2px] font-mono text-ink-muted transition-transform duration-180 ease-out group-open:rotate-45"
              >
                +
              </span>
              {f.q}
            </summary>
            <p className="pb-300 ps-[1.6rem] text-base leading-relaxed text-ink-soft">
              {f.a}
            </p>
          </details>
        ))}
      </div>
    </Section>
  );
}

export function FinalCta() {
  return (
    <Section labelledBy="cta-h">
      <div className="flex flex-col items-center gap-300 text-center">
        <h2 id="cta-h" className="text-4xl font-semibold leading-[1.05] tracking-tight split:text-5xl">
          {finalCta.heading}
        </h2>
        <p className="text-lg text-ink-soft">{finalCta.body}</p>
        <div className="mt-200 flex flex-wrap gap-100">
          <InteractiveCta href={hero.primary.href}>{hero.primary.label}</InteractiveCta>
          <Button href={hero.secondary.href} variant="quiet">
            {hero.secondary.label}
            <ArrowUpRight size={15} weight="regular" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </Section>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-rule px-400 py-600 split:px-700">
      <div className="mx-auto flex w-full max-w-[var(--container-page)] flex-col gap-400">
        <div className="flex flex-wrap gap-x-600 gap-y-300">
          <nav aria-label="Sections" className="flex flex-wrap gap-x-400 gap-y-100">
            {nav.map((n) => (
              <a key={n.href} href={n.href} className="text-sm text-ink-soft hover:text-ink">
                {n.label}
              </a>
            ))}
          </nav>
          <nav aria-label="Elsewhere" className="flex flex-wrap gap-x-400 gap-y-100">
            <a href={site.repo} className="text-sm text-ink-soft hover:text-ink">
              GitHub
            </a>
            <a href={site.docs} className="text-sm text-ink-soft hover:text-ink">
              Docs
            </a>
            <a href={site.discord} className="text-sm text-ink-soft hover:text-ink">
              Discord
            </a>
            <a href={`mailto:${site.email}`} className="text-sm text-ink-soft hover:text-ink">
              Email
            </a>
          </nav>
          <nav aria-label="Legal" className="flex flex-wrap gap-x-400 gap-y-100">
            <a href="/privacy" className="text-sm text-ink-soft hover:text-ink">
              Privacy
            </a>
            <a href="/terms" className="text-sm text-ink-soft hover:text-ink">
              Terms
            </a>
          </nav>
        </div>

        {/* Honest about what this is, quietly. */}
        <p className="border-t border-rule pt-300 font-mono text-xs leading-relaxed text-ink-muted">
          {credit.text}{' '}
          <a href={credit.href} className="text-ink-soft underline underline-offset-2">
            {credit.author}
          </a>
        </p>
      </div>
    </footer>
  );
}

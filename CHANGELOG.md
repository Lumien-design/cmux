# Changelog

All notable changes to cmux are recorded here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Versioning follows [SemVer](https://semver.org/spec/v2.0.0.html) — see
[`docs/GITFLOW.md`](docs/GITFLOW.md) §4 for how surfaces version independently.

## [Unreleased]

## [0.2.0] - 2026-12-02

### Added
- macOS: an attention-first workspace sidebar, with a collapsed rail, triage
  ordering, density and sort modes, and tests (#3).
- Web: a live sidebar section built from the cmux Sidebar design file. Rows can
  be selected, filtered, sorted, set to three densities and closed from their
  clock with undo; it collapses to a rail with ⌘B, the bell lists everything
  waiting, and new workspaces open from + or a double click (#5).
- Web: triage is your own order. Hold a row and drag it with a mouse, pen or
  finger, or press ⌥⌘↑ / ⌥⌘↓ (#5).
- Web: the cmux wordmark in the nav (#5).
- Repo: a Prettier config (single quotes, 100 columns, Tailwind class order)
  and ignore file (#5).

### Changed
- Brand palette across the design tokens: White page, Bone cards, Deep Blue
  frame and terminal, Ink Grey ink and stage, Signal Blue for attention only.
  Every text pair is measured at WCAG AA. A visible token change, so MINOR (#5).
- Web: the window mocks use the new sidebar rows: status dot, scan line,
  context line, group headers and a neutral selection bar (#5).
- Web: the page draws three terminal windows instead of eight. The hero window
  and the attention and organize panels are gone, and programmability and the
  libghostty facts are text rather than windows (#5).

## [0.1.0] - 2026-09-09

### Added
- Gitflow branching model, hooks, PR/issue templates and CI conventions gate.
- Landing page for cmux.com: hero, tool strip, five state panel carousel,
  testimonials, shortcuts, platforms, install, open source, FAQ and footer.
- Lucide marks on the panel points, one per claim.
- Testimonials as a single rotating quote, sourced from the real attributed
  quotes and pausing on hover and focus.

### Changed
- The hero takes the first screen on its own, with the window mock below it.
- The problem section names the cost of not knowing which agent is waiting.

### Fixed
- The dot grid background answers the cursor again. It listened on an element
  that sits behind `main`, so the events never reached it.
- The download button's hover fill covers its corners instead of leaving
  slivers of the face behind.
- Arbitrary media variants no longer emit CSS that Turbopack rejects, which
  had made the dev server fail to compile.

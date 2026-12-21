# Priority Nav

One row of navigation that shows as many destinations as its container can fit.
A destination can shrink to an icon; whatever does not fit moves into a
disclosure panel with its full label restored.

[Resize the live demo](https://waldfalke.github.io/priority-nav/) ·
[All states in four themes](https://waldfalke.github.io/priority-nav/states.html)

## Install

In a shadcn-initialized project:

```sh
npx shadcn@latest add waldfalke/priority-nav/priority-nav
```

The registry copies seven files into your project: the component, its view and
parts, its types, the layout helper (`fit-navigation.ts`), the token reader
(`priority-nav-tokens.ts`) and the stylesheet. React is the only runtime
dependency. You supply the icons.

## Use

```tsx
import { PriorityNav } from "@/components/ui/priority-nav"
import { Inbox } from "lucide-react"

<PriorityNav
  label="Workspace"
  items={[
    { id: "overview", href: "/", label: "Overview", current: true },
    { id: "inbox", href: "/inbox", label: "Inbox", icon: <Inbox />, compact: "icon", badge: 3 },
    { id: "settings", href: "/settings", label: "Settings" },
  ]}
/>
```

- `items` is in priority order. Each item needs a stable, unique `id`, an `href`
  and a visible `label`. Set `current` on the item for the current page.
- `compact: "icon"` lets an item shrink to its icon when space runs short.
- `moreLabel`, `menuLabel` and `dir` localize the disclosure and set direction.
- `disclosure: "icon"` swaps the text disclosure for an icon button.
- `fitPolicy`: `"maximize-items"` (default) keeps the most items by compacting
  icon items first; `"preserve-labels"` keeps full labels and hides items
  instead.
- `showCurrentInOverflow` names the hidden current item on the trigger when its
  label fits.

`contracts/priority-nav.consumer.yaml` lists every prop, the slots, recipes and
the common mistakes.

## How it lays out

The component keeps the longest prefix of `items` that fits, then gives the
remaining space back to compact items, in priority order, so they show their
labels again. "More" opens the hidden links. When no item fits, "Menu" opens the
full list.

A hidden, inert copy of the row supplies the rendered width of every link and of
the disclosure trigger, including icons, labels, badges and padding. Resizing
the container reuses those widths, and a change in measured content refreshes
them. The browser measures whole controls; nothing is estimated from character
counts.

Keyboard and landmarks: a `nav` landmark, native links, a disclosure button. Tab
follows the visible order. Escape closes the panel and returns focus to its
trigger. If the focused link moves between the row and the panel during a
resize, focus moves with it.

## How it is built

### Three token layers

Colour and radius reach the component through three layers, each in one place.

1. **The host's semantic variables** (shadcn v4): `--foreground`, `--popover`,
   `--popover-foreground`, `--accent`, `--accent-foreground`, `--border`,
   `--primary`, `--primary-foreground` and `--radius`. The component reads these
   and defines none of them.
2. **`--pn-*`.** The component's own properties. All but one are declared on
   `.pn-root` at the top of `registry/priority-nav.css`; the exception,
   `--pn-panel-room`, is declared on `.pn-panel` as `100vh`, and the component
   sets it inline while the panel is open. A colour
   token reads at most one host variable, and falls back to a system value or to
   another `--pn-*` token, for example
   `--pn-ink: var(--foreground, CanvasText)`,
   `--pn-surface: var(--popover, Canvas)` and
   `--pn-badge-bg: var(--primary, var(--pn-ink))`. Some read none:
   `--pn-focus` is `var(--pn-ink)`. This is the only layer that knows the
   host's names. To restyle the component, override `--pn-*` on its root class.
   A token that mixes two host variables reads both through a private
   declaration with no fallback, so a host that has only one of them gets the
   fallback as a whole, never half a mix.
3. **Use.** Every rule in the stylesheet reads `--pn-*`; none reads a host
   variable.

With no theme on the page every token resolves to its system-colour fallback
(`CanvasText`, `Canvas`, mixes of `currentColor`), so the component works
outside shadcn. In a shadcn project its colours, radius and dark theme arrive
with no extra code.

The stylesheet declares 51 `--pn-*` properties. The supplier contract lists each
one with its default, in groups: theme, fit, geometry, panel, motion, private
and runtime.

**What a host theme cannot move.** Gap, control size, padding, font, border
width, icon size and badge geometry decide which items fit, so they are literal
`--pn-*` values and never read a host variable. A theme can change colour and
radius, never the fit. A test fails if one of them reads a host variable.

**Focus.** `--pn-focus` defaults to `var(--pn-ink)`: `CanvasText` with no theme,
the host's `--foreground` in shadcn. The ring is a 2 px inset outline. Its
contrast against what it sits on, computed from shadcn's neutral theme:

| | page | hover | current item |
|---|---|---|---|
| shadcn light | 19.79 | 18.15 | 13.99 |
| shadcn dark | 18.96 | 14.48 | 10.01 |
| no theme, black on white | 21.00 | 17.96 | 15.97 |

To follow shadcn's ring instead, set `--pn-focus: var(--ring)` on `.pn-root`.
That is an opt-in: shadcn's neutral ring drawn this way reaches only 1.83:1
against the current item in the light theme.

**Generic names.** The component reads the nine names above from the page. A
host that is not shadcn but defines any of them for another purpose will repaint
the nav; the demo did, with an `--accent` of its own, and it has been renamed.
If that happens, set the `--pn-*` tokens on `.pn-root`.

**Values the script reads.** Five tokens are read in JavaScript, when motion
starts or the panel is placed.
- `--pn-panel-offset` and `--pn-exit-shift` take any length, `calc()` included.
  The component reads the pixels the browser resolves; `em` counts the nav's
  font size.
- `--pn-motion-duration`, `--pn-motion-easing` and `--pn-enter-opacity` must each
  be one plain time, easing function or number. Anything else gives still
  motion.

### Pattern, view, parts

| Piece | File | Owns |
|---|---|---|
| `PriorityNav` | `registry/priority-nav.tsx` | the pattern: measuring, overflow, focus, motion |
| `PriorityNavView` | `registry/priority-nav-view.tsx` | markup and layout: the row, the disclosure, the motion layer, the measuring copy |
| parts | `registry/priority-nav-parts.tsx` | the link and the disclosure, with their accessible markup |
| fit logic | `registry/fit-navigation.ts` | the arithmetic of what fits; plain TypeScript, tested without a browser |
| token reader | `registry/priority-nav-tokens.ts` | reads the five tokens the script needs: times, easing, opacity, lengths |
| types | `registry/priority-nav-types.ts` | `PriorityNavItem`, `PriorityNavSlots`, `PriorityNavProps` |

`slots` replaces content without touching behaviour. The named slots are
`itemIcon`, `itemLabel`, `itemBadge`, `overflowIcon`, `overflowLabel` and
`overflowBadge`. Slot content must be non-interactive. Labels and icons are also
rendered in the measuring copy, so their size should not change between open and
closed. The demo fills the badge slots with a badge from a design system;
without badge slots the registry supplies a default.

### Three contracts

Each contract is a YAML file in `contracts/`, written for a reader who is about
to use or change the component.

| Contract | Answers | File |
|---|---|---|
| Supplier | what the component guarantees and how it is built: props, tokens with defaults, files | `contracts/priority-nav.contract.yaml` |
| Consumer | how to use it: when to use it and when not, props, slots, common mistakes, the theming surface, recipes | `contracts/priority-nav.consumer.yaml` |
| Behavioural | what it owns with no look applied: the fit, the disclosure, where focus goes, panel placement, motion, and what always holds | `contracts/priority-nav.behavior.yaml` |

Each follows one of three forms kept in `contracts/meta/`
(`SUPPLIER_METACONTRACT.yml`, `CONSUMER_METACONTRACT.yml`,
`BEHAVIORAL_METACONTRACT.yml`); `contracts/meta/README.md` says what each form
asks for. The forms keep three readers apart: someone who places the component
does not wade through how it is built, and someone who changes its behaviour
sees its boundary before its code.

### Checks

| Check | Command | What it stops |
|---|---|---|
| Hardcode guard | `node scripts/check-hardcodes.mjs` | in the CSS: a raw colour (a system colour too), length, shadow, duration, easing or opacity outside the `--pn-*` declarations. In `.ts` and `.tsx`, only these forms: inside a string or template literal, a hex colour, a colour function, an easing function, a length or a duration (named colours are not read there); a system colour on a style object's colour property; a number after `duration:` or `delay:`; a timer's last argument, only when nothing before it in the call holds parentheses; an opacity other than 0 or 1; a style object's length. Any other number in code is not read: `el.animate(frames, 180)` and `setTimeout(() => {}, 180)` both pass |
| Contract validator | `node scripts/validate-contracts.mjs` | a contract that lacks what its form requires; a `--pn-*` token it names that the stylesheet does not declare; a key under its top-level `slots` that is not a key of the component's slots; an entry in its top-level `parts` that is no `data-slot` in the markup (source read from the files directly in `registry/`); a field the form types as a path that points at no file; a token the stylesheet declares but the supplier contract omits; a stated default that differs from the declared value |
| Token tests | `npm test` (`tests/tokens.test.ts`) | a token that no longer resolves, with no theme, to the value it painted before; a host variable read by anything the fit measures; a token used but not declared |
| Token reader tests | `npm test` (`tests/priority-nav-tokens.test.ts`) | a time, length or opacity the script misreads |
| Layout tests | `npm test` (`tests/layout.test.ts`) | wrong fitting arithmetic, a split group, a wrong prefix |
| Browser tests | `npm run test:browser` | overflow, focus and keyboard; the panel standing the token's distance from its trigger; each state on the states page showing what its caption says; a theme changing paint and never the fit; right-to-left |

`npm test` runs the guard, the validator and the unit tests; CI runs the browser
tests in Chromium, Firefox and WebKit.

A check that has never failed proves little, so the guard and the validator
each have tests that plant a fault and expect red:
- `tests/hardcodes.test.mjs` puts back a literal colour, paints focus with a
  system colour, and adds a literal length, shadow, duration, easing and opacity.
- `tests/contracts.test.mjs` removes a required field, names a token the
  stylesheet does not declare, leaves a declared token out of the contract, adds
  a slot outside the API and a part outside the markup, points at a file that
  does not exist, states a wrong default, and breaks the path to the form.

Both report a folder with nothing to read as unchecked, never as green.

### States stand

`states.html` is a page of its own beside the demo, built with it. It shows each
state in four themes side by side: shadcn light and dark, and no theme in light
and dark. The states: current page, hover, keyboard focus, pressed, badge, icon
only, overflow into More, current page inside More, menu open, right to left
and long labels. Hover, focus and press are mirrored onto the control so they
can be seen at rest. Run `npm run dev` and open `/states.html`. The browser
tests read the same list, so a state added to the stand is checked.

## Development

```sh
npm ci
npm test
npm run typecheck
npx playwright install chromium
npm run test:browser
npm run dev
```

[MIT](LICENSE)

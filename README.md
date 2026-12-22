# Priority Nav

One row of navigation that shows as many destinations as its container can fit.
A destination can shrink to an icon; whatever does not fit moves into a
disclosure panel with its full label restored.

[Try the demo](https://waldfalke.github.io/priority-nav/) ·
[Browse the 11 states](https://waldfalke.github.io/priority-nav/?view=states) ·
[Compare light and dark examples](https://waldfalke.github.io/priority-nav/states.html)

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
  and a `label`. The label remains the accessible name when the item uses only an icon. Set `current` on the item for the current page.
- `compact: "icon"` lets an item shrink to its icon when space runs short.
- `moreLabel`, `menuLabel` and `dir` localize the disclosure and set direction.
- `disclosure: "icon"` uses an icon for the menu button. If
  `showCurrentInOverflow` is enabled, the hidden current item's label takes
  precedence when it fits.
- `fitPolicy: "maximize-items"` (default) keeps as many destinations as fit,
  using icons where needed. `"preserve-labels"` keeps full labels where
  possible. If none fit, it tries the first item or group in compact form.
- Set `lang` on the page or a containing element so the browser can hyphenate
  long menu labels in that language.

`contracts/priority-nav.consumer.yaml` lists every prop, the slots, recipes and
the common mistakes.

## How it lays out

The row always starts with the highest-priority items. Consecutive items with the
same group stay together. With the default policy, the component fits as many
items as it can, then restores full labels in priority order wherever space
allows. “More” opens the hidden links. When the row has no links, “Menu”
opens the full list.

Menu links use their full text and wrap when space runs short. The icon
stays next to the first line. A badge sits at the end of that line so
later lines can use the space beneath it.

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
3. **Use.** Component declarations consume `--pn-*`. Host variables are read
   only in the token layer.

With no theme on the page colours fall back to `CanvasText`, `Canvas` and
   mixes of `currentColor`, so the component works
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
  be one plain time, easing function or number (opacity also accepts a
  percentage). Invalid values fall back individually to zero duration, linear
  easing or fully visible opacity.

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

Start with the consumer contract if you’re adding Priority Nav to an app.
The supplier and behavioural contracts describe guarantees and implementation.

| Contract | What it covers |
|---|---|
| [Supplier](contracts/priority-nav.contract.yaml) | Props, tokens and defaults, markup, and browser support |
| [Consumer](contracts/priority-nav.consumer.yaml) | Integration, customization and examples |
| [Behavioural](contracts/priority-nav.behavior.yaml) | Fit policies, menu placement, focus and motion |

[Sokolov notation (Russian)](contracts/priority-nav.notation.md) describes the
same structure and interactions and shows how to verify them in a browser.

Each contract follows a metacontract. The metacontracts define the shape of the
three public contracts and live in the maintainer's local `contracts/meta/`.

### Checks

| Check | Command | What it stops |
|---|---|---|
| Hardcode guard | `node scripts/check-hardcodes.mjs` | a raw design value written into the component instead of a `--pn-*` token. The header of the script lists exactly what it reads |
| Contract verifier | `npm run test:contracts` (with local forms) | a contract that drifts from its metacontract or names source tokens, slots, parts or paths that do not exist |
| Token tests | `npm test` (`tests/tokens.test.ts`) | a token that no longer resolves, with no theme, to the value it painted before; a host variable read by anything the fit measures; a token used but not declared |
| Token reader tests | `npm test` (`tests/priority-nav-tokens.test.ts`) | a time, length or opacity the script misreads |
| Layout tests | `npm test` (`tests/layout.test.ts`) | wrong fitting arithmetic, a split group, a wrong prefix |
| Browser tests | `npm run test:browser` | Overflow, focus, menu placement, RTL, long labels, and switching between the demo and atlas |

`npm test` runs the guard and unit tests. CI also runs the browser tests in
Chromium, Firefox and WebKit.

A check that has never failed proves little, so the guard and the contract verifier
each have tests that plant a fault and expect red:
- `tests/hardcodes.test.mjs` puts back a literal colour, paints focus with a
  system colour, and adds a literal length, shadow, duration, easing and opacity.
- `tests/contracts.private.mjs` removes a required field, names a token the
  stylesheet does not declare, leaves a declared token out of the contract, adds
  a slot outside the API and a part outside the markup, points at a file that
  does not exist, states a wrong default, and breaks the path to the form.

Both report a folder with nothing to read as unchecked, never as green.

### Demo and atlas

**Demo** lets you resize the navigation. **States** is an atlas of 11 examples,
from hover and keyboard focus to an open menu and right-to-left layout.
Switching views preserves the demo’s width and settings without reloading
the page. The atlas at `?view=states` pairs short examples and shows
the whole row where it matters. For a side-by-side comparison of light and
dark with and without shadcn, open `states.html`. In the demo, selecting an
icon-only menu button disables the option to show the current section’s name.

The language menu offers English, Russian, German, Arabic, Simplified Chinese
and Spanish. Use `lang` in a shared link, for example
[`?view=states&lang=es`](https://waldfalke.github.io/priority-nav/?view=states&lang=es).

To embed one view, use `?embed=demo` or `?embed=states`. Both report their
rendered height to the host page. Existing links with `?embed` still open the
demo. The `?embed=combined` view keeps the demo and the state-by-state theme
comparison in one frame.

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

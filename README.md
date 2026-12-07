# Priority Nav

One row of navigation, as many destinations as the container can fit. Each
destination can opt into an icon-only state. Overflow restores its full label.

[Resize the live demo](https://waldfalke.github.io/priority-nav/)

## Install

In a shadcn-initialized project:

```sh
npx shadcn@latest add waldfalke/priority-nav/priority-nav
```

The registry copies the component, layout helper and stylesheet into your
project. React is the only runtime dependency. Icons are supplied by the caller.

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

The order of `items` is the priority order. Each item must have a unique stable
`id`, an `href` and a visible `label`. Set `current` on the current page’s item.
`moreLabel`, `menuLabel` and `dir` support localization. See [Appearance](#appearance)
for CSS customization.

## Appearance

Set the existing variables on `.pn-root` (or a class passed to the component),
in CSS loaded after the component stylesheet. The opening block of
[`priority-nav.css`](registry/priority-nav.css) lists the defaults.

| What changes | Where to change it |
| --- | --- |
| Paint, not fit | `--pn-ink`, `--pn-surface` (overflow panel), `--pn-radius`, `--pn-line` (trigger and panel border color), `--pn-hover`, `--pn-active` (current destination), `--pn-focus`, `--pn-badge-bg` and `--pn-badge-fg` (default badge only). |
| Fit inputs | `--pn-gap` (row spacing), `--pn-control-size` (compact and icon-trigger width; also minimum control height), `--pn-badge-inset` and `--pn-badge-dot-size` (space reserved for the current-label trigger). Fonts, horizontal padding, border widths, label text, icons and inline badges can also change the measured width. |

Use the shared control classes for any changes to padding, font or icon size.
Do not size only the visible row, or give hover, focus, current and open
states different box widths. The probes must see the same styles, content
and geometry as their visible counterparts. Change border **color**, not
border width, for a different state outline. Custom slot content owns its
own styling; the demo badge, for instance, does not use the registry's
default badge colors.

### Try it on the local demo

Run `npm ci` and `npm run dev`, then open the local URL Vite prints. Paste
either rule into a new style block in DevTools (or append it to
`demo/demo.css` for the experiment). Try them separately.

1. **Paint only.** At viewport widths 390 and 1280, compare the visible
   destinations with and without the rule. The current item, hover, panel,
   border and focus change appearance, but the same items fit. On the
   narrow view, open More, Tab into the panel, then Escape back to More.

   ```css
   .workspace-header .pn-root {
     --pn-ink: #263a30;
     --pn-surface: #f7f4e8;
     --pn-active: #cce2c4;
     --pn-hover: #e2ecd8;
     --pn-line: #607963;
     --pn-focus: #963b26;
     --pn-radius: 1rem;
   }
   ```

2. **Geometry.** On the wide viewport with the default demo controls,
   move the Navigation width slider down to where More first appears,
   then back up until all six links just fit. Focus Settings and add the
   rule at that same width. More opens and focus follows Settings into
   the panel. Widen the row until the six links fit again; the trigger
   disappears and focus follows Settings back to the row. The browser test
   checks both calculated thresholds at adjacent CSS pixels.

   ```css
   .workspace-header .pn-root { --pn-control-size: 4rem; }
   ```

The component observes both individual controls and the intrinsic width of
the measurement track. Changes to measured widths or row spacing refit the
navigation even if its available width stays fixed.

## Layout and keyboard behavior

The component keeps the longest priority prefix that fits, then restores full
labels in priority order with the remaining space. More opens hidden links.
When the entire row is hidden, Menu opens the full list. The component uses a
navigation landmark, native links and a disclosure button. Tab follows the
visible navigation order. Escape closes the panel and returns focus to its
trigger. If a focused link moves between the row and the panel during resize,
focus follows that link.

On browsers with the Popover API, the overflow panel opens above clipping
containers such as a sidebar with `overflow: hidden`. Older browsers use an
absolutely positioned panel that can be clipped by an ancestor.

A hidden, inert row supplies the rendered widths of links and the trigger,
including icons, labels, badges and control padding. Resizing the container
reuses those widths. Changes to measured content refresh them. This is the same
separation of measurement and repeated layout that makes
[Pretext](https://github.com/chenglou/pretext) useful for text; the browser is
measuring complete controls here.

## Adaptation options

Resize the navigation in the [live demo](https://waldfalke.github.io/priority-nav/). Use the controls below the demo to compare policies.

| Option | Behavior |
| --- | --- |
| `fitPolicy="preserve-labels"` | Keeps full labels at wider sizes. More space can stay empty before the next item fits. The default `maximize-items` exposes the longest fitting prefix. |
| `showCurrentInOverflow` | Shows the hidden current section name on the disclosure when it fits on one line. |
| `keepOpenLayout` | Keeps the open list stable while the row fits, item identities stay the same, and no group is split. A removed item disappears immediately. |
| `resizeControlRef` | With `keepOpenLayout`, lets a companion resize control stay usable while the menu is open. Escape on the control closes the menu. |
| `showOverflowBadge={false}` | Hides the overflow badge. Individual items retain their badges. |
| `item.group` | Give consecutive items the same group ID to keep them in the row or overflow together. |

Use stable item IDs when a label, badge or destination changes. Pass only destinations the current user may visit. The component presents the permissions supplied by the app. Regular application authorization still applies.

## Composition

`PriorityNav` is the pattern and owns measuring, overflow, focus and motion.
`PriorityNavView` lays out the row, disclosure, motion layer and measurement
region. The internal subcomponents provide the link, disclosure and their
accessible markup.

Use `slots` to replace content. The named slots are `itemIcon`, `itemLabel`,
`itemBadge`, `overflowIcon`, `overflowLabel` and `overflowBadge`. The two badge
slots are presentations of the same signal: the item slot receives the
badge value and item, and the overflow slot is called when a hidden item
has an active badge. Supply non-interactive content. Labels and icons also
render in the invisible measurement region, so their geometry should be
stable across open and closed states.

The demo fills both badge slots with the Catme design-system Badge. The
demo-only source and its generated utility and token subset live in
`demo/design-system`. The standalone registry provides a shared badge
renderer when no badge slots are supplied.

## Development

Open `/?workspace` on the local demo to compare three configurations of the
same toolbar. At an 800 CSS-pixel viewport, search for **Stock** and open
**Stock reconciliation**. With the file still open, switch between **Keep
search** (Projects is reachable in the menu) and **Keep current section**
(Projects stays in the row, the same search input moves underneath).
**Navigation alone** leaves the search slot out entirely. On a phone the
file stacks below the workspace instead of narrowing it further.

The demo's typed assembly names the navigation and optional search slots
and chooses the width allocation. It does not encode the query, current
section or open file. Priority Nav still owns its own overflow and focus.
The slot registry and width preferences are local to this example, not a
generic assembler or a promise to pin any destination at every width.

```sh
npm ci
npm test
npm run typecheck
npx playwright install chromium firefox webkit
npm run test:browser -- --browser=all
npm run dev
```

[MIT](LICENSE)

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
`moreLabel`, `menuLabel` and `dir` support localization. Override the
`--pn-*` CSS properties on the root class for theme colors, spacing and radius.

## Layout and keyboard behavior

The component keeps the longest priority prefix that fits, then restores full
labels in priority order with the remaining space. More opens hidden links.
When the entire row is hidden, Menu opens the full list. The component uses a
navigation landmark, native links and a disclosure button. Tab follows the
visible navigation order. Escape closes the panel and returns focus to its
trigger. If a focused link moves between the row and the panel during resize,
focus follows that link.

A hidden, inert row supplies the rendered widths of links and the trigger,
including icons, labels, badges and control padding. Resizing the container
reuses those widths. Changes to measured content refresh them. This is the same
separation of measurement and repeated layout that makes
[Pretext](https://github.com/chenglou/pretext) useful for text; the browser is
measuring complete controls here.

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

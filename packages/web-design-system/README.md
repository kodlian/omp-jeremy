# omp-web-design-system

Shared shadcn/ui components and Tailwind v4 theme for the Mission Control and Review web pages.

## Stack

- React 19
- shadcn/ui base-nova components backed by Base UI
- Tailwind CSS v4, bundled by Bun through `bun-plugin-tailwind`
- Lucide icons
- Sonner toasts

The `ui` directory is the component source. `components.json` records the shadcn style and aliases used when adding components. Domain components such as worktree cards and diff rows stay in their plugin.

## Theme

`theme.css` defines the neutral light and dark palettes and semantic Tailwind utilities. Its internal variables use the `--ui-` prefix so they do not collide with omp appearance variables such as `--accent`.

`omp-colors.css` maps the runtime terminal palette onto the shared semantic theme for surfaces that should match the terminal. Mission Control uses the neutral shadcn palette; Review imports this mapping.

`design-system.css` retains the shared terminal tokens, reset and non-component utilities used by the code-rendered diff. Review serves its generated copy as a plain stylesheet so CSS optimization cannot fold its runtime `color-mix()` tokens. New React controls use shadcn components rather than its legacy control classes.

## Components

Import components by name:

```jsx
import { Button } from "omp-web-design-system/ui/button";
import { Toaster } from "omp-web-design-system/ui/sonner";
```

Use `cn` from `omp-web-design-system/utils` when merging conditional Tailwind classes.

---
name: Tailwind v4 + Clerk CSS Layers
description: Required CSS layer and vite config for Clerk themes with Tailwind v4
---

## index.css ordering (Tailwind v4)

```css
@layer theme, base, clerk, components, utilities;
@import "tailwindcss";
@import "@clerk/themes/shadcn.css";
```

The `@layer` declaration MUST come before `@import "tailwindcss"`.

**Why:** Without this, nested @layer imports from @clerk/themes/*.css get reordered in prod builds causing Clerk UI to render correctly in dev but broken in prod.

## vite.config.ts

```ts
tailwindcss({ optimize: false })
```

Pass `optimize: false` to the @tailwindcss/vite plugin.

**Why:** LightningCSS optimization reorders nested @layer imports. Without disabling it, Clerk themes look fine in dev but break in prod builds.

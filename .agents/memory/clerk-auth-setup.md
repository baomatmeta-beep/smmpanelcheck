---
name: Clerk Auth Setup
description: Key patterns for Clerk Express + React setup in this monorepo
---

## clerkClient usage (Express server)

`clerkClient` from `@clerk/express` is already an **object** — do not call it as a function:

```ts
// WRONG
const client = await clerkClient();
await client.users.getUser(userId);

// CORRECT
const user = await clerkClient.users.getUser(userId);
```

**Why:** @clerk/express v1+ changed clerkClient to a pre-initialized singleton. Calling it throws "is not callable".

## Frontend publishableKey

Must use `publishableKeyFromHost` from `@clerk/react/internal`, not the raw env var:

```ts
const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
```

**Why:** This resolves the key from the incoming request host for multi-domain/custom-domain support.

## proxyUrl

Always `const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;` — empty in dev, auto-set in prod. Never gate on NODE_ENV.

## Admin check

Admin is detected server-side via Clerk user emails — never trust client-side claims.

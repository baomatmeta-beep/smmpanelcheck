---
name: Orval hooks queryKey requirement
description: Generated Orval hooks require queryKey in query options
---

## Problem

Generated Orval React Query hooks have `queryKey` as a required field in the `query` options type. Passing only `{ refetchInterval: 30000 }` causes TS2741.

## Workaround

Pass an empty array as queryKey when only refetchInterval is needed:

```ts
useGetDashboard({ query: { queryKey: [], refetchInterval: 30000 } });
```

**Why:** The generated types from this Orval version include queryKey as required. The empty array is safe — the actual query key is managed by the generated hook internally.

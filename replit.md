# SMM Order Tracker

Ứng dụng theo dõi đơn hàng tự động từ SMMpanel API (Hotrotuongtac.vn/api). Người dùng thêm ID đơn hàng, hệ thống tự động lấy trạng thái từ API và ghi nhật ký mọi thay đổi. Hỗ trợ thông báo Telegram.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm --filter @workspace/smm-tracker run dev` — run the frontend dev server
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string (auto-provisioned)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Tailwind CSS v4 (dark terminal theme)
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI contract (source of truth)
- `lib/db/src/schema/` — DB schema (profiles, telegram_settings, tracked_orders, status_events)
- `artifacts/api-server/src/routes/` — API routes (profile, telegram, orders, events, dashboard)
- `artifacts/api-server/src/lib/smm.ts` — SMMpanel API client
- `artifacts/api-server/src/lib/sync.ts` — Order sync logic
- `artifacts/api-server/src/lib/notify.ts` — Telegram notification sender
- `artifacts/smm-tracker/src/` — React frontend

## Architecture decisions

- Single-user by default (userId = "default") — no auth required for personal use
- SMMpanel API token stored in DB (profiles table); falls back to hardcoded default token if not set
- Sync calls SMM API in chunks of 100 orders, waits 2s between chunks to avoid rate limiting
- Status events logged on every state change (source: manual/cron/webhook)
- Frontend polls dashboard + order list every 30 seconds automatically

## Product

- Dashboard: stats by status, recent events feed, Sync Now button
- Order list: filterable by status, search by ID, batch add by pasting IDs
- Order detail: full info card + status event timeline
- Event log: paginated system-wide history of all status changes
- Settings: SMMpanel API token + Telegram bot config

## SMM API

- Base: `https://Hotrotuongtac.vn/api`
- Get orders by IDs: `POST /facebook/get_orders` (up to 100 IDs, array format)
- List orders paginated: `POST /orders` (page, per_page, status filter)
- Status codes: -1 Chờ xử lý, 0 Đang chạy, 1 Đã xong, 2 Đã hủy bởi admin, 3 Đã hoàn tiền, 4 Chờ hủy đơn, 10 Cần Check

## User preferences

- Vietnamese language UI
- Dark terminal aesthetic (trading terminal feel)
- Dense information layout
- Responsive on all devices

## Gotchas

- After any OpenAPI spec change: run `pnpm --filter @workspace/api-spec run codegen` before touching frontend code
- SMM API rate limit: max 100 order IDs per request, space requests 2s apart
- The `dark` CSS class cannot be used as a standalone `@apply` utility in Tailwind v4 — set variables on `:root` instead
- Deep imports like `@workspace/api-client-react/src/custom-fetch` are not exported — use `@workspace/api-client-react` only

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details

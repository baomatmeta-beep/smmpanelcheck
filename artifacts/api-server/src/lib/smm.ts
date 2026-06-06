import { logger } from "./logger";

export type ApiType = "traditional" | "v2";

export interface ApiConfig {
  baseUrl: string;
  token: string;
  apiType: ApiType;
}

export interface SMMOrder {
  order: string;
  status: number;
  charge: string;
  remains: number;
  start_count: number;
  link?: string;
  quantity?: number;
}

export function statusLabel(status: number): string {
  const map: Record<number, string> = {
    [-1]: "Chờ xử lý",
    0: "Đang chạy",
    1: "Đã xong",
    2: "Đã hủy bởi admin",
    3: "Đã hoàn tiền",
    4: "Chờ hủy đơn",
    10: "Cần Check",
  };
  return map[status] ?? `Trạng thái ${status}`;
}

// Map API V2 text status → integer code
function v2StatusToInt(s: string): number {
  const lower = (s ?? "").toLowerCase().trim();
  if (lower === "completed") return 1;
  if (lower === "canceled" || lower === "cancelled") return 2;
  if (lower === "partial") return 3;
  if (lower === "pending") return -1;
  if (lower === "in progress" || lower === "processing" || lower === "active") return 0;
  if (lower === "refunded") return 3;
  return -1;
}

// ──────────────────────────────────────────────
// Traditional API  (e.g. Hotrotuongtac.vn)
// POST {baseUrl}/facebook/get_orders
// body: token=TOKEN&order_ids[]=ID1&order_ids[]=ID2
// ──────────────────────────────────────────────
async function fetchOrdersTraditional(
  orderIds: number[],
  config: ApiConfig
): Promise<Record<string, SMMOrder>> {
  const params = new URLSearchParams();
  params.append("token", config.token);
  for (const id of orderIds) {
    params.append("order_ids[]", String(id));
  }

  try {
    const resp = await fetch(`${config.baseUrl}/facebook/get_orders`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });

    if (!resp.ok) {
      logger.warn({ status: resp.status, baseUrl: config.baseUrl }, "Traditional SMM API error");
      return {};
    }

    const data = await resp.json();
    return data as Record<string, SMMOrder>;
  } catch (err) {
    logger.error({ err, baseUrl: config.baseUrl }, "Failed to fetch orders (traditional)");
    return {};
  }
}

// ──────────────────────────────────────────────
// API V2  (standard SMMpanel modern format)
// POST {baseUrl}
// body: key=TOKEN&action=status&order=ID1,ID2,ID3
// Response: { "ID": { status, charge, start_count, remains, currency } }
// ──────────────────────────────────────────────
async function fetchOrdersV2(
  orderIds: number[],
  config: ApiConfig
): Promise<Record<string, SMMOrder>> {
  const params = new URLSearchParams();
  params.append("key", config.token);
  params.append("action", "status");
  params.append("orders", orderIds.join(","));

  try {
    const resp = await fetch(config.baseUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });

    if (!resp.ok) {
      logger.warn({ status: resp.status, baseUrl: config.baseUrl }, "V2 SMM API error");
      return {};
    }

    const raw = await resp.json();

    // Normalise V2 response → SMMOrder shape
    const result: Record<string, SMMOrder> = {};
    for (const [id, entry] of Object.entries(raw as Record<string, any>)) {
      if (entry && typeof entry === "object" && !entry.error) {
        result[id] = {
          order: id,
          status: typeof entry.status === "number"
            ? entry.status
            : v2StatusToInt(String(entry.status ?? "")),
          charge: String(entry.charge ?? "0"),
          remains: Number(entry.remains ?? 0),
          start_count: Number(entry.start_count ?? 0),
          link: entry.link,
          quantity: entry.quantity ? Number(entry.quantity) : undefined,
        };
      }
    }
    return result;
  } catch (err) {
    logger.error({ err, baseUrl: config.baseUrl }, "Failed to fetch orders (v2)");
    return {};
  }
}

// ──────────────────────────────────────────────
// Public entry points (dispatch by apiType)
// ──────────────────────────────────────────────

export async function fetchOrdersByIds(
  orderIds: number[],
  config: ApiConfig
): Promise<Record<string, SMMOrder>> {
  if (config.apiType === "v2") {
    return fetchOrdersV2(orderIds, config);
  }
  return fetchOrdersTraditional(orderIds, config);
}

// List orders (traditional only — V2 panels don't expose this endpoint uniformly)
export async function listOrdersFromApi(
  page: number,
  perPage: number,
  config: ApiConfig,
  status?: number | null
): Promise<{ orders: SMMOrder[]; total: number } | null> {
  if (config.apiType === "v2") {
    // V2 doesn't have a standard list endpoint — return null gracefully
    return null;
  }

  const params = new URLSearchParams();
  params.append("token", config.token);
  params.append("page", String(page));
  params.append("per_page", String(perPage));
  if (status !== null && status !== undefined) {
    params.append("status", String(status));
  }

  try {
    const resp = await fetch(`${config.baseUrl}/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    return data as { orders: SMMOrder[]; total: number };
  } catch (err) {
    logger.error({ err, baseUrl: config.baseUrl }, "Failed to list orders (traditional)");
    return null;
  }
}

// Build ApiConfig from a DB profile row
export function buildApiConfig(profile: {
  smmApiToken?: string | null;
  apiType?: string | null;
  apiBaseUrl?: string | null;
}): ApiConfig {
  return {
    token: profile.smmApiToken ?? "2580902|lT4MywYSgFLk64pvzQB1aZ1eeyuQkeFXs474C6k9ZoCaM2kU",
    apiType: (profile.apiType === "v2" ? "v2" : "traditional") as ApiType,
    baseUrl: profile.apiBaseUrl ?? "https://Hotrotuongtac.vn/api",
  };
}

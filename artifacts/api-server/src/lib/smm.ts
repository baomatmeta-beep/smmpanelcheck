import { logger } from "./logger";

const SMM_API_URL = "https://Hotrotuongtac.vn/api";
const DEFAULT_TOKEN = "2580902|lT4MywYSgFLk64pvzQB1aZ1eeyuQkeFXs474C6k9ZoCaM2kU";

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

export async function fetchOrdersByIds(
  orderIds: number[],
  token?: string | null
): Promise<Record<string, SMMOrder>> {
  const usedToken = token || DEFAULT_TOKEN;

  const params = new URLSearchParams();
  params.append("token", usedToken);
  for (const id of orderIds) {
    params.append("order_ids[]", String(id));
  }

  try {
    const resp = await fetch(`${SMM_API_URL}/facebook/get_orders`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });

    if (!resp.ok) {
      logger.warn({ status: resp.status }, "SMM API responded with error");
      return {};
    }

    const data = await resp.json();
    return data as Record<string, SMMOrder>;
  } catch (err) {
    logger.error({ err }, "Failed to fetch orders from SMM API");
    return {};
  }
}

export async function listOrdersFromApi(
  page: number,
  perPage: number,
  token?: string | null,
  status?: number | null
): Promise<{ orders: SMMOrder[]; total: number } | null> {
  const usedToken = token || DEFAULT_TOKEN;
  const params = new URLSearchParams();
  params.append("token", usedToken);
  params.append("page", String(page));
  params.append("per_page", String(perPage));
  if (status !== null && status !== undefined) {
    params.append("status", String(status));
  }

  try {
    const resp = await fetch(`${SMM_API_URL}/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    return data;
  } catch (err) {
    logger.error({ err }, "Failed to list orders from SMM API");
    return null;
  }
}

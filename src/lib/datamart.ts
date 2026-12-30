export async function checkTransaction(reference: string): Promise<any> {
  try {
    const headers: Record<string, string> = {
      "X-API-Key": process.env.DATAMART_API_KEY || "",
      Accept: "application/json",
    };
    if (process.env.DATAMART_API_SECRET) {
      headers["X-API-Secret"] = process.env.DATAMART_API_SECRET;
    }
    const res = await fetch(
      `${DATAMART_BASE}/order-status/${encodeURIComponent(reference)}`,
      { headers, cache: "no-store" }
    );
    const json = await res.json().catch(() => null);
    if (!res.ok) return null;
    return json;
  } catch {
    return null;
  }
}// DataMart developer API client.
// Docs: POST https://api.datamartgh.shop/api/developer/purchase
// Auth: X-API-Key header (DATAMART_API_KEY). Some accounts also
// require X-API-Secret (DATAMART_API_SECRET) — sent only if set.

const DATAMART_BASE =
  process.env.DATAMART_API_URL ||
  "https://api.datamartgh.shop/api/developer";

// Fixed capacities (GB) DataMart sells per network. Sending any other
// capacity is rejected, so callers must only pass one of these.
export const DATAMART_CAPACITIES: Record<string, number[]> = {
  mtn: [1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 25, 30, 40, 50],
    mashup: [10, 20, 30, 35, 40, 50, 55, 60, 75, 80, 85, 100],
  telecel: [5, 10, 15, 20, 25, 30, 40, 50, 100],
  airteltigo: [1, 2, 3, 4, 5, 6, 8, 10, 15, 20, 25, 30, 40, 50],
};

export function datamartSupports(network: string, capacityGb: number): boolean {
  return (DATAMART_CAPACITIES[network] ?? []).includes(capacityGb);
}

export interface DatamartResult {
  success: boolean;
  message?: string;
  transaction_code?: string | null;
  order_reference?: string | null;
}

export async function sendBundle(
  phone: string,
  network: string,
  capacityGb: number,
  reference?: string
): Promise<DatamartResult> {
  const apiKey = process.env.DATAMART_API_KEY;
  if (!apiKey) {
    return { success: false, message: "DataMart is not configured (DATAMART_API_KEY missing)" };
  }
  if (!datamartSupports(network, capacityGb)) {
    return { success: false, message: `DataMart does not sell ${capacityGb}GB on ${network}` };
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-API-Key": apiKey,
    Accept: "application/json",
  };
  if (process.env.DATAMART_API_SECRET) {
    headers["X-API-Secret"] = process.env.DATAMART_API_SECRET;
  }

  try {
    const res = await fetch(`${DATAMART_BASE}/purchase`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        phoneNumber: phone,
        network: network === "mashup" ? "mtn_combo" : network,
        capacity: capacityGb,
        ...(reference ? { reference } : {}),
      }),
    });

    const json = await res.json().catch(() => null);

    if (!res.ok || !json || json.status !== "success") {
      return {
        success: false,
        message: json?.message || `DataMart rejected the purchase (HTTP ${res.status})`,
      };
    }

    return {
      success: true,
      message: json.message,
      transaction_code: json.data?.orderReference ?? null,
      order_reference: json.data?.orderReference ?? null,
    };
  } catch (err) {
    return {
      success: false,
      message: err instanceof Error ? err.message : "Network error contacting DataMart",
    };
  }
}

export async function checkBalance() {
  try {
    const headers: Record<string, string> = {
      "X-API-Key": process.env.DATAMART_API_KEY || "",
      Accept: "application/json",
    };
    if (process.env.DATAMART_API_SECRET) {
      headers["X-API-Secret"] = process.env.DATAMART_API_SECRET;
    }
    const res = await fetch(`${DATAMART_BASE}/balance`, {
      headers,
      cache: "no-store",
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || json?.status !== "success") return null;
    return {
      value: { userWalletBalance: json.data?.balance ?? null },
    };
  } catch {
    return null;
  }
}

export async function getPackages() {
  const headers: Record<string, string> = {
    "X-API-Key": process.env.DATAMART_API_KEY || "",
    Accept: "application/json",
  };
  if (process.env.DATAMART_API_SECRET) {
    headers["X-API-Secret"] = process.env.DATAMART_API_SECRET;
  }
  const paths = ["/packages", "/package", "/bundles", "/data-packages", "/prices"];
  const attempts: any[] = [];
  for (const path of paths) {
    try {
      const res = await fetch(`${DATAMART_BASE}${path}`, { headers, cache: "no-store" });
      const json = await res.json().catch(() => null);
      attempts.push({ path, status: res.status, json });
      if (res.ok && json) return { success: true, path, data: json, attempts };
    } catch (err) {
      attempts.push({ path, error: err instanceof Error ? err.message : "Network error" });
    }
  }
  return { success: false, attempts };
}

const DATAMART_BASE =
  process.env.DATAMART_API_URL ||
  "https://api.datamartgh.shop/api/developer";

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

function headers() {
  const h: Record<string, string> = {
    "Content-Type": "application/json",
    "X-API-Key": process.env.DATAMART_API_KEY || "",
    Accept: "application/json",
  };
  if (process.env.DATAMART_API_SECRET) h["X-API-Secret"] = process.env.DATAMART_API_SECRET;
  return h;
}

export async function sendBundle(
  phone: string,
  network: string,
  capacityGb: number,
  reference?: string
): Promise<DatamartResult> {
  if (!process.env.DATAMART_API_KEY) {
    return { success: false, message: "DataMart is not configured (DATAMART_API_KEY missing)" };
  }
  if (!datamartSupports(network, capacityGb)) {
    return { success: false, message: `DataMart does not sell ${capacityGb}GB on ${network}` };
  }

  const upper: Record<string, string> = {
    mtn: "MTN",
    telecel: "Telecel",
    airteltigo: "AT",
    mashup: "MTN_MASHUP",
  };
  const net = upper[network] ?? network;
  const capStr = network === "mashup" ? String(capacityGb) : `${capacityGb}GB`;

  const attempts: Record<string, unknown>[] = [
    { phoneNumber: phone, network: net, capacity: capStr, reference },
    { phoneNumber: phone, network, capacity: capStr, reference },
    { recipient: phone, networkKey: net, capacity: capacityGb, reference },
    { recipientPhone: phone, network: net, capacity: capacityGb, amount: capacityGb, reference },
    { phone, network: net, bundle: capStr, capacity: capStr, reference },
    { phoneNumber: phone, network: net, package: capStr, amount: capacityGb, reference },
  ];

  let last = "DataMart rejected the purchase";

  for (let i = 0; i < attempts.length; i++) {
    const body = { ...attempts[i], reference: reference ? `${reference}-${i}` : undefined };
    try {
      const res = await fetch(`${DATAMART_BASE}/purchase`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);

      if (res.ok && json?.status === "success") {
        return {
          success: true,
          message: json.message,
          transaction_code: json.data?.orderReference ?? null,
          order_reference: json.data?.orderReference ?? null,
        };
      }

      last = `${json?.message || `HTTP ${res.status}`} (try=${i + 1})`;
      if (!/missing|invalid|required/i.test(last)) break;
    } catch (err) {
      return {
        success: false,
        message: err instanceof Error ? err.message : "Network error contacting DataMart",
      };
    }
  }

  return { success: false, message: last };
}

export async function checkTransaction(reference: string): Promise<any> {
  try {
    const res = await fetch(
      `${DATAMART_BASE}/order-status/${encodeURIComponent(reference)}`,
      { headers: headers(), cache: "no-store" }
    );
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch {
    return null;
  }
}

export async function checkBalance() {
  try {
    const res = await fetch(`${DATAMART_BASE}/balance`, {
      headers: headers(),
      cache: "no-store",
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || json?.status !== "success") return null;
    return { value: { userWalletBalance: json.data?.balance ?? null } };
  } catch {
    return null;
  }
}

export async function getPackages() {
  const paths = ["/packages", "/package", "/bundles", "/data-packages", "/prices"];
  const attempts: any[] = [];
  for (const path of paths) {
    try {
      const res = await fetch(`${DATAMART_BASE}${path}`, {
        headers: headers(),
        cache: "no-store",
      });
      const json = await res.json().catch(() => null);
      attempts.push({ path, status: res.status, json });
      if (res.ok && json) return { success: true, path, data: json, attempts };
    } catch (err) {
      attempts.push({ path, error: err instanceof Error ? err.message : "Network error" });
    }
  }
  return { success: false, attempts };
}

import { createLogger } from "./logger";

const log = createLogger("datamart");
const DATAMART_BASE = "https://api.datamartgh.shop/api/developer";

export type SendBundleResult = {
  success: boolean;
  message: string;
  transaction_code?: string;
};

const NETWORK_MAP: Record<string, string> = {
  mtn: "YELLO",
  telecel: "TELECEL",
  airteltigo: "AT_PREMIUM",
};

export async function sendBundle(
  recipientMsisdn: string,
  network: string,
  volumeMB: number,
  orderId: string
): Promise<SendBundleResult> {
  const datamartNetwork = NETWORK_MAP[network.toLowerCase()];
  if (!datamartNetwork) {
    return { success: false, message: `Unknown network ${network}` };
  }

  const capacity = String(volumeMB / 1024);
  const payload = {
    phoneNumber: recipientMsisdn,
    network: datamartNetwork,
    capacity,
    gateway: "wallet",
  };

  log("sendBundle request %o", payload);

  const headers: Record<string, string> = {
    "X-API-Key": process.env.DATAMART_API_KEY || "",
    "Content-Type": "application/json",
    Accept: "application/json",
    "X-Idempotency-Key": orderId,
  };
  if (process.env.DATAMART_API_SECRET) {
    headers["X-API-Secret"] = process.env.DATAMART_API_SECRET;
  }

  const res = await fetch(`${DATAMART_BASE}/purchase`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });

  const json = await res.json().catch(() => ({}));
  log("sendBundle response %o", json);

  if (!res.ok || json.success === false) {
    return {
      success: false,
      message: json.message || json.error || `DataMart failed (${res.status})`,
    };
  }

  return {
    success: true,
    message: json.message || "Sent to DataMart",
    transaction_code:
      json.orderReference ||
      json.data?.orderReference ||
      json.transaction_code ||
      json.reference ||
      json.ref ||
      json.orderId ||
      json.id,
  };
}

export async function checkTransaction(
  reference: string
): Promise<{ status: string }> {
  const headers: Record<string, string> = {
    "X-API-Key": process.env.DATAMART_API_KEY || "",
    Accept: "application/json",
  };
  if (process.env.DATAMART_API_SECRET) {
    headers["X-API-Secret"] = process.env.DATAMART_API_SECRET;
  }

  const res = await fetch(
    `${DATAMART_BASE}/order-status/${encodeURIComponent(reference)}`,
    {
      method: "GET",
      headers,
      cache: "no-store",
    }
  );

  const json = await res.json().catch(() => ({}));
  log("checkTransaction response %o", json);

  const orderStatus = (
    json.data?.orderStatus ||
    json.orderStatus ||
    json.data?.status ||
    json.status ||
    ""
  ).toLowerCase();

  if (orderStatus === "completed") return { status: "DELIVERED" };
  if (
    orderStatus === "failed" ||
    orderStatus === "refunded" ||
    orderStatus === "cancelled"
  ) {
    return { status: "FAILED" };
  }
  return { status: "PROCESSING" };
}
export async function checkBalance() {
  try {
    const res = await fetch(`${BASE_URL}/balance`, {
      headers: { "x-api-key": API_KEY ?? "" },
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
import { OrderModel } from "./models/order";
import { getSettings } from "./models/settings";
import { sendBundle as sendDataMart } from "./datamart";
import { sendBundle as sendJaybart, fetchPackages } from "./jaybart";

function log(...args: unknown[]) {
  console.log("[auto-send]", ...args);
}

type Provider = "jaybart" | "datamart";
type ProviderResult = {
  success: boolean;
  transaction_code?: string | null;
  message?: string | null;
};

async function resolveJaybartPackageId(
  jaybartPackageId: number | null | undefined,
  network?: string | null,
  capacityGb?: number | null
): Promise<number> {
  if (jaybartPackageId) return jaybartPackageId;
  if (!capacityGb || capacityGb <= 0) throw new Error("Missing bundle capacity");

  const net = (network ?? "").toLowerCase();
  const pkgs = await fetchPackages();
  const pkg = pkgs.find((p) => {
    const n = p.network.toLowerCase();
    let netOk = false;
    if (net === "mashup") netOk = n.includes("mash");
    else if (net === "mtn") netOk = n.includes("mtn") && !n.includes("mash");
    else if (net === "telecel") netOk = n.includes("telecel") || n.includes("vodafone");
    else if (net === "airteltigo" || net === "at") netOk = n.includes("airtel") || n.includes("tigo");
    return netOk && Math.round(parseFloat(p.volumeGB) * 1024) === Math.round(capacityGb * 1024);
  });

  if (!pkg) throw new Error(`No Jaybart package for ${network} ${capacityGb}GB`);
  return Number(pkg.id);
}

export async function tryAutoSend(
  orderId: string,
  recipientMsisdn: string,
  jaybartPackageId: number | null | undefined,
  network?: string | null,
  capacityGb?: number | null,
  bundleProvider?: Provider | null
): Promise<boolean> {
  // Atomic claim: only one caller fit send this order
  const claimed = await OrderModel.findOneAndUpdate(
    { _id: orderId, status: "paid", sentToProvider: { $ne: true } },
    { $set: { status: "processing", sentToProvider: true, jaybartError: null } },
    { new: true }
  );
  if (!claimed) {
    log("tryAutoSend skipped, already claimed/finished orderId=%s", orderId);
    return false;
  }

  const errors: string[] = [];

  try {
    const settings = await getSettings();
    const provider = settings.fulfillmentProvider;

    // jaybart mode: all to Jaybart first
    // datamart mode: all to DataMart first
    // auto mode: bundle provider decide
    const first: Provider =
      provider === "jaybart"
        ? "jaybart"
        : provider === "datamart"
          ? "datamart"
          : bundleProvider ?? (jaybartPackageId ? "jaybart" : "datamart");

    const order: Provider[] =
      first === "jaybart" ? ["jaybart", "datamart"] : ["datamart", "jaybart"];

    log("tryAutoSend orderId=%s mode=%s first=%s", orderId, provider, first);

    for (const p of order) {
      let result: ProviderResult;

      try {
        if (p === "jaybart") {
          const pkgId = await resolveJaybartPackageId(jaybartPackageId, network, capacityGb);
          result = await sendJaybart(recipientMsisdn, pkgId);
        } else {
          if (!network || !capacityGb) throw new Error("Missing network/capacity for DataMart");
          result = await sendDataMart(recipientMsisdn, network, capacityGb);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/insufficient|balance|fund|wallet|low/i.test(msg)) {
          log("tryAutoSend no funds orderId=%s provider=%s", orderId, p);
          errors.push(`${p}: ${msg}`);
          continue; // try fallback provider
        }
        throw err; // timeout/unknown: no fallback, avoid double-send
      }

      if (result.success) {
        log("tryAutoSend success orderId=%s provider=%s txn=%s", orderId, p, result.transaction_code);
        await OrderModel.updateOne(
          { _id: orderId, status: "processing", sentToProvider: true },
          {
            $set: {
              status: "processing",
              jaybartTransactionCode: result.transaction_code ?? null,
              jaybartError: errors.length ? `Fallback used: ${errors.join(" | ")}` : null,
            },
          }
        );
        return true;
      }

      const msg = `${p}: ${result.message ?? "Provider rejected"}`;
      log("tryAutoSend rejected orderId=%s %s", orderId, msg);
      errors.push(msg); // explicit rejection: try fallback
    }

    throw new Error(errors.join(" | ") || "All providers failed");
  } catch (err) {
    const message = err instanceof Error ? err.message : "Auto-send error";
    log("tryAutoSend failed orderId=%s message=%s", orderId, message);

    // Both fail: remain paid for manual work
    await OrderModel.updateOne(
      { _id: orderId, status: "processing", sentToProvider: true },
      { $set: { status: "paid", sentToProvider: false, jaybartError: message } }
    );
    return false;
  }
}

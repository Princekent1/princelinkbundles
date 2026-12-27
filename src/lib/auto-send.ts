import { OrderModel } from "./models/order";
import { getSettings } from "./models/settings";
import { sendBundle as sendDataMart } from "./datamart";
import { sendBundle as sendJaybart } from "./jaybart";

function log(...args: unknown[]) {
  console.log("[auto-send]", ...args);
}

export async function tryAutoSend(
  orderId: string,
  recipientMsisdn: string,
  jaybartPackageId: number | null | undefined,
  network?: string | null,
  capacityGb?: number | null
) {
  try {
    const settings = await getSettings();
    const provider = settings.fulfillmentProvider;

    const useJaybart =
      provider === "jaybart" ||
      (provider === "auto" && !!jaybartPackageId);

    log("tryAutoSend orderId=%s provider=%s useJaybart=%s", orderId, provider, useJaybart);

    let result;
    if (useJaybart) {
      if (!jaybartPackageId) throw new Error("No Jaybart package ID for this bundle");
      result = await sendJaybart(recipientMsisdn, jaybartPackageId);
    } else {
      result = await sendDataMart(recipientMsisdn, jaybartPackageId ?? 0, network, capacityGb);
    }

    if (result.success) {
      log("tryAutoSend success orderId=%s txn=%s", orderId, result.transaction_code);
      await OrderModel.updateOne(
        { _id: orderId },
        {
          status: "processing",
          jaybartTransactionCode: result.transaction_code ?? null,
          jaybartError: null,
        }
      );
    } else {
      log("tryAutoSend rejected orderId=%s message=%s", orderId, result.message);
      await OrderModel.updateOne(
        { _id: orderId },
        { status: "paid", jaybartError: result.message ?? "Provider rejected" }
      );
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Auto-send error";
    log("tryAutoSend error orderId=%s message=%s", orderId, message);
    await OrderModel.updateOne(
      { _id: orderId },
      { status: "paid", jaybartError: message }
    );
  }
}
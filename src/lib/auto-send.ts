import mongoose from "mongoose";
import { OrderModel } from "./models/order";
import { sendBundle } from "./datamart";
import { createLogger } from "./logger";
import { BundleModel } from "./models/bundle";

const log = createLogger("auto-send");

export async function tryAutoSend(
  orderId: mongoose.Types.ObjectId,
  customerPhone: string,
  jaybartPackageId?: number | null | undefined,
): Promise<void> {
  const claimed = await OrderModel.findOneAndUpdate(
    { _id: orderId, status: "paid" },
    { status: "fulfilling" }
  );
  if (!claimed) {
    log("tryAutoSend skipped - order not in paid status orderId=%s", orderId);
    return;
  }

  log("tryAutoSend claimed orderId=%s, calling sendBundle", orderId);

  try {
    const bundle = await BundleModel.findById(claimed.bundleId).lean();
    const result = bundle
      ? await sendBundle(
          customerPhone,
          claimed.networkSnapshot || bundle.network,
        bundle.volumeMB,
          String(orderId)
      
        )
      
: { success: false, message: "Bundle not found", transaction_code: undefined };
    if (result.success) {
      log("tryAutoSend success orderId=%s", orderId);
      await OrderModel.updateOne(
        { _id: orderId },
        {
          jaybartTransactionCode: result.transaction_code ?? null,
          jaybartError: null,
        }
      );
    } else {
      log("tryAutoSend rejected orderId=%s message=%s", orderId, result.message);
      await OrderModel.updateOne(
        { _id: orderId },
        { status: "paid", jaybartError: result.message ?? "DataMart rejected" }
      );
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "DataMart auto-send error";
    log("tryAutoSend error orderId=%s message=%s", orderId, message);
    await OrderModel.updateOne(
      { _id: orderId },
      { status: "paid", jaybartError: message }
    );
  }
}

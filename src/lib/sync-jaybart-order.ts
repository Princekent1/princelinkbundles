import { OrderModel } from "./models/order";
import { checkTransaction } from "./datamart";
import { createLogger } from "./logger";
import connectMongo from "./mongo";
import mongoose from "mongoose";

const log = createLogger("sync-jaybart");

export async function syncJaybartOrder(orderId: mongoose.Types.ObjectId): Promise<{ status: string }> {
  await connectMongo();

  const order = await OrderModel.findById(orderId).select("status jaybartTransactionCode").lean();

  const syncable =
    order?.status === "fulfilling" ||
    (order?.status === "failed" && !!order.jaybartTransactionCode);

  if (!order || !syncable) {
    return { status: order?.status ?? "unknown" };
  }

  if (!order.jaybartTransactionCode) {
    log("syncJaybartOrder skipped, no transaction code orderId=%s", orderId);
    return { status: order.status };
  }

  log("syncJaybartOrder checking txn=%s orderId=%s", order.jaybartTransactionCode, orderId);

  const txn = await checkTransaction(order.jaybartTransactionCode);
  log("syncJaybartOrder datamartResponse=%s", JSON.stringify(txn));

  const rawStatus =
    txn?.data?.status ??
    txn?.data?.orderStatus ??
    txn?.data?.deliveryStatus ??
    txn?.orderStatus ??
    txn?.deliveryStatus ??
    (txn?.status !== "success" ? txn?.status : null);

  const itemStatus = String(rawStatus ?? "").toUpperCase();
  log("syncJaybartOrder datamartStatus=%s orderId=%s", itemStatus, orderId);

  if (["DELIVERED", "COMPLETED", "SUCCESSFUL", "SUCCESS"].includes(itemStatus)) {
    await OrderModel.updateOne(
      { _id: orderId },
      { status: "completed", completedAt: new Date(), jaybartError: null }
    );
    return { status: "completed" };
  }

  if (["FAILED", "CANCELLED", "CANCELED", "REJECTED"].includes(itemStatus)) {
    await OrderModel.updateOne(
      { _id: orderId },
      { status: "failed", failedAt: new Date(), jaybartError: `Datamart: ${itemStatus}` }
    );
    return { status: "failed" };
  }

  return { status: "fulfilling" };
}

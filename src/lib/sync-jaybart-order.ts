import { OrderModel } from "./models/order";
import { checkTransaction as checkDatamart } from "./datamart";
import { checkTransaction as checkJaybart } from "./jaybart";
import { createLogger } from "./logger";
import connectMongo from "./mongo";
import mongoose from "mongoose";

const log = createLogger("sync-order");

const DONE = ["DELIVERED", "COMPLETED", "SUCCESSFUL", "SUCCESS"];
const BAD = ["FAILED", "CANCELLED", "CANCELED", "REJECTED"];

function datamartStatus(txn: any): string {
  const raw =
    txn?.data?.status ??
    txn?.data?.orderStatus ??
    txn?.data?.deliveryStatus ??
    txn?.orderStatus ??
    txn?.deliveryStatus ??
    (txn?.status !== "success" ? txn?.status : null);
  return String(raw ?? "").toUpperCase();
}

function jaybartStatus(txn: any): string {
  const raw = txn?.order_items?.[0]?.status ?? txn?.data?.order_items?.[0]?.status ?? null;
  return String(raw ?? "").toUpperCase();
}

export async function syncJaybartOrder(orderId: mongoose.Types.ObjectId): Promise<{ status: string }> {
  await connectMongo();

  const order = await OrderModel.findById(orderId)
    .select("status jaybartTransactionCode networkSnapshot")
    .lean();

  const syncable =
    order?.status === "fulfilling" ||
    order?.status === "processing" ||
    (order?.status === "failed" && !!order.jaybartTransactionCode);

  if (!order || !syncable) return { status: order?.status ?? "unknown" };
  if (!order.jaybartTransactionCode) return { status: order.status };

  const code = order.jaybartTransactionCode;
  const isDatamart = order.networkSnapshot === "mashup" || code.toUpperCase().startsWith("DM-");

  let itemStatus = "";
  let provider = "";

  if (isDatamart) {
    provider = "Datamart";
    const txn = await checkDatamart(code);
    log("sync datamartResponse=%s", JSON.stringify(txn));
    itemStatus = datamartStatus(txn);
  } else {
    provider = "Jaybart";
    const txn: any = await checkJaybart(code).catch(() => null);
    log("sync jaybartResponse=%s", JSON.stringify(txn));
    itemStatus = jaybartStatus(txn);

    if (!itemStatus) {
      provider = "Datamart";
      const txn2 = await checkDatamart(code);
      log("sync datamartResponse=%s", JSON.stringify(txn2));
      itemStatus = datamartStatus(txn2);
    }
  }

  log("sync provider=%s status=%s orderId=%s", provider, itemStatus, orderId);

  if (DONE.includes(itemStatus)) {
    await OrderModel.updateOne(
      { _id: orderId },
      { status: "completed", completedAt: new Date(), jaybartError: null }
    );
    return { status: "completed" };
  }

  if (BAD.includes(itemStatus)) {
    await OrderModel.updateOne(
      { _id: orderId },
      { status: "failed", failedAt: new Date(), jaybartError: `${provider}: ${itemStatus}` }
    );
    return { status: "failed" };
  }

  return { status: "fulfilling" };
}

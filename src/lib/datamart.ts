import { createErrorResponse } from "@/lib/errors";
import { getAuthUser } from "@/lib/get-auth-user";
import { OrderModel } from "@/lib/models/order";
import { BundleModel, type Bundle } from "@/lib/models/bundle";
import connectMongo from "@/lib/mongo";
import mongoose from "mongoose";
import { sendBundle } from "@/lib/datamart";

export const PATCH = async (
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) => {
  const authUser = await getAuthUser();
  if (!authUser) return createErrorResponse("Unauthorized");
  if (authUser.role !== "admin") return createErrorResponse("Forbidden");

  const { id } = await params;
  let bundleSent = false;
  let claimedOrderId: mongoose.Types.ObjectId | null = null;

  try {
    await connectMongo();

    const order = await OrderModel.findOneAndUpdate(
      {
        _id: id,
        status: { $in: ["paid", "fulfilling"] },
        jaybartTransactionCode: null,
      },
      { status: "fulfilling" },
    ).populate<{
      bundleId: Bundle & { _id: mongoose.Types.ObjectId };
    }>({
      path: "bundleId",
      model: BundleModel,
    });

    if (!order) return createErrorResponse("NotFound");
    claimedOrderId = order._id;

    const bundle = order.bundleId as any;
    const o = order as any;

    const rawPhone =
      o.customerPhone || o.recipientPhone || o.phoneNumber || o.phone || "";
    const phone = String(rawPhone).replace(/\D/g, "").replace(/^233/, "0");

    if (!bundle || !phone) {
      await OrderModel.updateOne({ _id: order._id }, { status: "paid" });
      return Response.json(
        { message: `Missing phone/bundle. phone=${phone}` },
        { status: 400 },
      );
    }

    const bundleText = JSON.stringify(bundle).toLowerCase();
    const isMashup = bundleText.includes("mashup");

    const amountMatch =
      bundleText.match(/gh\s?(\d+)/) ||
      bundleText.match(/"amount"\s*:\s*(\d+)/) ||
      bundleText.match(/"price"\s*:\s*(\d+)/);

    const networkMap: Record<string, string> = {
      mtn: "mtn",
      telecel: "telecel",
      vodafone: "telecel",
      airteltigo: "airteltigo",
      at: "airteltigo",
      mashup: "mashup",
    };

    const network = isMashup
      ? "mashup"
      : networkMap[String(bundle.network ?? "").toLowerCase()] ??
        String(bundle.network ?? "").toLowerCase();

    const capacity = isMashup
      ? Number(amountMatch?.[1] ?? Math.round(bundle.volumeMb / 1024))
      : Math.round(bundle.volumeMb / 1024);

    const result = await sendBundle(phone, network, capacity, String(order._id));

    if (!result.success) {
      await OrderModel.updateOne(
        { _id: order._id },
        {
          status: "paid",
          jaybartError: result.message ?? "DataMart rejected the bundle.",
        },
      );
      return Response.json(
        {
          message: `${result.message} | sent: phone=${phone} network=${network} capacity=${capacity}`,
        },
        { status: 502 },
      );
    }

    bundleSent = true;

    await OrderModel.updateOne(
      { _id: order._id },
      {
        jaybartTransactionCode: result.transaction_code ?? null,
        jaybartError: null,
      },
    );

    return Response.json({
      status: "fulfilling",
      jaybartTransactionCode: result.transaction_code ?? null,
    });
  } catch (err: unknown) {
    if (claimedOrderId && !bundleSent) {
      await OrderModel.updateOne(
        { _id: claimedOrderId },
        { status: "paid" },
      ).catch(() => {});
    }
    const message =
      err instanceof Error ? err.message : "Something went wrong";
    return Response.json({ message }, { status: 500 });
  }
};

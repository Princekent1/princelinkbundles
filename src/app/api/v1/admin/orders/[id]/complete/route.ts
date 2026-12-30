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
      select: "network volumeMb name",
    });

    if (!order) return createErrorResponse("NotFound");
    claimedOrderId = order._id;

    const bundle = order.bundleId as
      | (Bundle & { _id: mongoose.Types.ObjectId })
      | null;

    if (!bundle?.network || !bundle?.volumeMb) {
      await OrderModel.updateOne(
        { _id: order._id },
        { status: "paid" },
      );
      return Response.json(
        { message: "Bundle network/volume not set." },
        { status: 400 },
      );
    }

    const bundleName = (bundle as { name?: string }).name ?? "";
    const isMashup = /mashup/i.test(bundleName);
    const mashupAmount = Number(bundleName.match(/GH\s?(\d+)/i)?.[1]);

    const network = isMashup ? "mashup" : bundle.network;
    const capacity = isMashup && mashupAmount
      ? mashupAmount
      : Math.round(bundle.volumeMb / 1024);

    const result = await sendBundle(
      order.customerPhone,
      network,
      capacity,
      String(order._id),
    );

    if (!result.success) {
      await OrderModel.updateOne(
        { _id: order._id },
        {
          status: "paid",
          jaybartError: result.message ?? "DataMart rejected the bundle.",
        },
      );
      return Response.json(
        { message: result.message ?? "DataMart rejected the bundle." },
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

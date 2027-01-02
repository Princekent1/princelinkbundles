import { createErrorResponse } from "@/lib/errors";
import { getAuthUser } from "@/lib/get-auth-user";
import { BundleModel } from "@/lib/models/bundle";
import { OrderModel } from "@/lib/models/order";
import connectMongo from "@/lib/mongo";
import { tryAutoSend } from "@/lib/auto-send";
import { effectiveBundleName } from "@/lib/bundle-name";

export const POST = async (req: Request) => {
  try {
    const authUser = await getAuthUser();
    if (!authUser) return createErrorResponse("Unauthorized");
    if (authUser.role !== "admin") return createErrorResponse("Forbidden");
    const body = await req.json().catch(() => ({}));
    const phone = String(body.customerPhone ?? "").replace(/\s+/g, "");
    const amountGhs = body.amountGhs;
    if (!/^0\d{9}$/.test(phone)) return createErrorResponse("ValidationError", "Enter a valid 10-digit phone number");
    if (amountGhs != null && (!Number.isInteger(amountGhs) || amountGhs <= 0)) return createErrorResponse("ValidationError", "Amount must be greater than 0");
    await connectMongo();
    const bundle: any = await BundleModel.findOne({ _id: body.bundleId, archivedAt: null }).lean();
    if (!bundle) return createErrorResponse("ValidationError", "Bundle not found");
    const amount = amountGhs ?? bundle.priceGhs;
    const reference = "PLB-M-" + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase();
    const order: any = await OrderModel.create({
      reference, placedBy: authUser._id, paymentMethod: "manual",
      customerPhone: phone, bundleId: bundle._id,
      bundleNameSnapshot: effectiveBundleName(bundle),
      networkSnapshot: bundle.network, amountGhs: amount,
      totalPaidGhs: amount, priceType: "public",
      status: "paid", paidAt: new Date(),
    });
        await tryAutoSend(
      order._id.toString(),
      phone,
      bundle.jaybartPackageId,
      bundle.network,
      bundle.volumeMb / 1024,
      bundle.jaybartPackageId ? "jaybart" : "datamart"
    );
    await OrderModel.updateOne({ _id: order._id, status: "processing" as any }, { status: "fulfilling" });
    const fresh: any = await OrderModel.findById(order._id).lean();
    return Response.json({ reference: fresh.reference, status: fresh.status, error: fresh.jaybartError ?? null, customerPhone: fresh.customerPhone, bundleName: fresh.bundleNameSnapshot, network: fresh.networkSnapshot, amountGhs: fresh.amountGhs });
  } catch (err) {
    console.error("[admin/sell]", err);
    return createErrorResponse("SomethingWentWrong");
  }
};

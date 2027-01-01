import { createErrorResponse } from "@/lib/errors";
import { getAuthUser } from "@/lib/get-auth-user";
import { BundleModel } from "@/lib/models/bundle";
import { SettingsModel, getSettings } from "@/lib/models/settings";
import connectMongo from "@/lib/mongo";

// pesewas. Datamart cost is stored in cedis, Jaybart in pesewas.
// Use the higher cost so profit is protected whichever provider sends it.
function costPesewas(b: any): number | null {
  const costs: number[] = [];
  if (b.datamartCostGhs != null && b.datamartCostGhs > 0) costs.push(Math.round(b.datamartCostGhs * 100));
  if (b.jaybartCostGhs != null && b.jaybartCostGhs > 0) costs.push(Math.round(b.jaybartCostGhs));
  return costs.length ? Math.max(...costs) : null;
}

// markup, then round UP to nearest GHS 0.10
function markedUp(cost: number, percent: number): number {
  return Math.ceil((cost * (1 + percent / 100)) / 10) * 10;
}

export const POST = async (req: Request) => {
  try {
    const authUser = await getAuthUser();
    if (!authUser) return createErrorResponse("Unauthorized");
    if (authUser.role !== "admin") return createErrorResponse("Forbidden");

    const body = await req.json().catch(() => ({}));
    await connectMongo();
    const settings = await getSettings();

    const publicPercent =
      typeof body.publicMarkupPercent === "number" ? body.publicMarkupPercent : settings.publicMarkupPercent;
    const vendorPercent =
      typeof body.vendorMarkupPercent === "number" ? body.vendorMarkupPercent : settings.vendorMarkupPercent;

    if (publicPercent < 0 || publicPercent > 500 || vendorPercent < 0 || vendorPercent > 500) {
      return createErrorResponse("ValidationError", "Percentage must be between 0 and 500");
    }

    await SettingsModel.findOneAndUpdate(
      {},
      { $set: { publicMarkupPercent: publicPercent, vendorMarkupPercent: vendorPercent } },
      { upsert: true }
    );

    const bundles = await BundleModel.find({ archivedAt: null }).lean();
    let updated = 0;
    let skipped = 0;

    for (const b of bundles as any[]) {
      const cost = costPesewas(b);
      if (!cost) { skipped++; continue; }
      await BundleModel.updateOne(
        { _id: b._id },
        {
          $set: {
            priceGhs: markedUp(cost, publicPercent),
            vendorPriceGhs: markedUp(cost, vendorPercent),
          },
        }
      );
      updated++;
    }

    return Response.json({ updated, skipped, publicMarkupPercent: publicPercent, vendorMarkupPercent: vendorPercent });
  } catch (err) {
    console.error("[apply-pricing]", err);
    return createErrorResponse("SomethingWentWrong");
  }
};

import { NextResponse } from "next/server";
import { createErrorResponse } from "@/lib/errors";
import { getAuthUser } from "@/lib/get-auth-user";
import { BundleModel } from "@/lib/models/bundle";
import connectMongo from "@/lib/mongo";
import { getPackages } from "@/lib/datamart";

const NETWORK_MAP: Record<string, string> = {
  YELLO: "mtn",
  MTN_COMBO: "mashup",
  at: "airteltigo",
  AT_PREMIUM: "airteltigo",
  TELECEL: "telecel",
};

export const POST = async () => {
  try {
    const authUser = await getAuthUser();
    if (!authUser) return createErrorResponse("Unauthorized");
    if (authUser.role !== "admin") return createErrorResponse("Forbidden");

    const result: any = await getPackages();
    const groups = result?.data?.data ?? {};

    const priceMap = new Map<string, number>();
    for (const [group, pkgs] of Object.entries(groups)) {
      const network = NETWORK_MAP[group];
      if (!network || !Array.isArray(pkgs)) continue;
      for (const p of pkgs as any[]) {
        const capacity = parseFloat(p.capacity);
        const price = parseFloat(p.price);
        if (!isNaN(capacity) && !isNaN(price)) {
          priceMap.set(`${network}-${capacity}`, Math.round(price * 100) / 100);
        }
      }
    }

    await connectMongo();
    const bundles = await BundleModel.find({});
    let updated = 0, unchanged = 0, unresolved = 0;

    for (const bundle of bundles) {
      const gb = Math.round(bundle.volumeMb / 1024);
      const datamartCostGhs = priceMap.get(`${bundle.network}-${gb}`);
      if (datamartCostGhs === undefined) { unresolved++; continue; }
      if (bundle.datamartCostGhs === datamartCostGhs) { unchanged++; continue; }
      await BundleModel.updateOne({ _id: bundle._id }, { $set: { datamartCostGhs } });
      updated++;
    }

    return NextResponse.json({ updated, unchanged, unresolved, groups: Object.entries(groups).map(([name, pkgs]: any) => `${name}:${Array.isArray(pkgs) ? pkgs.length : 0}`) });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Datamart sync failed";
    return createErrorResponse("SomethingWentWrong", message);
  }
};

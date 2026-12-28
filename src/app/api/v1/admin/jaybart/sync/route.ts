import { createErrorResponse } from "@/lib/errors";
import { getAuthUser } from "@/lib/get-auth-user";
import { BundleModel } from "@/lib/models/bundle";
import connectMongo from "@/lib/mongo";
import { fetchPackages } from "@/lib/jaybart";

export const POST = async () => {
  try {
    const authUser = await getAuthUser();
    if (!authUser) return createErrorResponse("Unauthorized");
    if (authUser.role !== "admin") return createErrorResponse("Forbidden");

    const [jaybartPackages] = await Promise.all([fetchPackages(), connectMongo()]);

    const pkgMap = new Map(jaybartPackages.map(p => [p.id, p]));

    const bundles = await BundleModel.find({ archivedAt: null}).lean();/*const pkg = pkgMap.get(bundle.jaybartPackageId) ?? jaybartPackages.find(p => { const n = p.network.toLowerCase(); const netOk = bundle.network === "mtn" ? n.includes("mtn") : bundle.network === "telecel" ? n.includes("telecel") || n.includes("vodafone") : n.includes("airtel") || n.includes("tigo"); return netOk && Math.round(parseFloat(p.volumeGB) * 1024) === bundle.volumeMb; }); }).lean();*/

    let updated = 0;
    let unchanged = 0;
    let unresolved = 0;

    for (const bundle of bundles) {  bundle.network = bundle.network.toLowerCase() as typeof bundle.network;const bundle of bundles) {  const pkg = pkgMap.get(bundle.jaybartPackageId!) ?? jaybartPackages.find(p => { const n = p.network.toLowerCase(); const netOk = bundle.network === "mtn" ? n.includes("mtn") : bundle.network === "telecel" ? n.includes("telecel") || n.includes("vodafone") : n.includes("airtel") || n.includes("tigo"); return netOk && Math.round(parseFloat(p.volumeGB) * 1024) === bundle.volumeMb; }) { bundle.network = bundle.network.toLowerCase() as typeof bundle.network; const pkg = pkgMap.get(bundle.jaybartPackageId!) ?? jaybartPackages.find(p => { const n = p.network.toLowerCase(); const netOk = bundle.network === "mtn" ? n.includes("mtn") : bundle.network === "telecel" ? n.includes("telecel") || n.includes("vodafone") : n.includes("airtel") || n.includes("tigo"); return netOk && Math.round(parseFloat(p.volumeGB) * 1024) === bundle.volumeMb; });
     { bundle.network = bundle.network.toLowerCase() as typeof bundle.network; const pkg = pkgMap.get(bundle.jaybartPackageId!) ?? jaybartPackages.find(p => { const n = p.network.toLowerCase(); const netOk = bundle.network === "mtn" ? n.includes("mtn") : bundle.network === "telecel" ? n.includes("telecel") || n.includes("vodafone") : n.includes("airtel") || n.includes("tigo"); return netOk && Math.round(parseFloat(p.volumeGB) * 1024) === bundle.volumeMb; });                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    
      if (!pkg) { unresolved++; continue; }

      const jaybartCostGhs = Math.round(parseFloat(pkg.console_price) * 100);
      if (isNaN(jaybartCostGhs)) { unresolved++; continue; }

      if (bundle.jaybartCostGhs === jaybartCostGhs && bundle.jaybartPackageId === pkg.id) { unchanged++; continue; }

      await BundleModel.updateOne({ _id: bundle._id }, { jaybartCostGhs, jaybartPackageId: pkg.id });
      updated++;
    }

    return Response.json({ updated, unchanged, unresolved });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Sync failed";
    return Response.json({ message }, { status: 502 });
  }
};

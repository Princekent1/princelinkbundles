import { createErrorResponse } from "@/lib/errors";
import { getAuthUser } from "@/lib/get-auth-user";
import { getPackages } from "@/lib/datamart";

export const dynamic = "force-dynamic";

export const GET = async () => {
  try {
    const authUser = await getAuthUser();
    if (!authUser) return createErrorResponse("Unauthorized");
    if (authUser.role !== "admin") return createErrorResponse("Forbidden");
    const result = await getPackages();
    return Response.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch DataMart packages";
    return Response.json({ message }, { status: 502 });
  }
};
import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/admin-auth";
import { getPackages } from "@/lib/datamart";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const result = await getPackages();
  return NextResponse.json(result);
}

import { createErrorResponse } from "@/lib/errors";
import { getAuthUser } from "@/lib/get-auth-user";
import { SettingsModel } from "@/lib/models/settings";
import connectMongo from "@/lib/mongo";
import { checkBalance as checkJaybartBalance } from "@/lib/jaybart";
import { checkBalance as checkDatamartBalance } from "@/lib/datamart";
import { PAYSTACK_FEE_RATE_BPS } from "@/lib/paystack-fees";
import { quoteFees } from "@/lib/floatvault";

const FEE_PROBE_GHS = 10_000;

async function getFloatVaultFeePolicy(): Promise<{ feePayer: "customer" | "app_owner"; probeFeeGhs: number } | null> {
  try {
    const quote = await quoteFees(FEE_PROBE_GHS);
    return { feePayer: quote.feePayer, probeFeeGhs: quote.fees.total };
  } catch {
    return null;
  }
}

export const GET = async () => {
  try {
    const authUser = await getAuthUser();
    if (!authUser) return createErrorResponse("Unauthorized");
    if (authUser.role !== "admin") return createErrorResponse("Forbidden");

    await connectMongo();

    const [settings, jaybartBalanceResult, datamartBalanceResult] = await Promise.allSettled([
      SettingsModel.findOne().lean(),
      checkJaybartBalance(),
      checkDatamartBalance(),
    ]);

    const s = settings.status === "fulfilled" ? settings.value : null;
    const floatvault = s?.paymentMode === "floatvault" ? await getFloatVaultFeePolicy() : null;
    const b = jaybartBalanceResult.status === "fulfilled" ? jaybartBalanceResult.value?.userWalletBalance ?? null : null;
    const d = datamartBalanceResult.status === "fulfilled" ? datamartBalanceResult.value?.value?.userWalletBalance ?? null : null;

    return Response.json({
      paymentMode: s?.paymentMode ?? "paystack",
      fulfillmentProvider: s?.fulfillmentProvider ?? "auto",
      floatvaultFeePolicy: floatvault,
      autoSendVendors: s?.autoSendVendors ?? false,
      autoSendGuests: s?.autoSendGuests ?? false,
      autoApproveVendors: s?.autoApproveVendors ?? false,
      passPaystackFeesToCustomers: s?.passPaystackFeesToCustomers ?? false,
      contactPhone: s?.contactPhone ?? "",
      whatsappCommunityUrl: s?.whatsappCommunityUrl ?? "",
      disabledNetworks: s?.disabledNetworks ?? [],
      requireVendorSignupFee: s?.requireVendorSignupFee ?? false,
      vendorSignupFeeGhs: s?.vendorSignupFeeGhs ?? 0,
      publicMarkupPercent: s?.publicMarkupPercent ?? 20,
      vendorMarkupPercent: s?.vendorMarkupPercent ?? 10,
      paystackFeeRateBps: PAYSTACK_FEE_RATE_BPS,
      jaybartBalance: b,
      datamartBalance: d,
    });
  } catch {
    return createErrorResponse("SomethingWentWrong");
  }
};

export const PATCH = async (req: Request) => {
  try {
    const authUser = await getAuthUser();
    if (!authUser) return createErrorResponse("Unauthorized");
    if (authUser.role !== "admin") return createErrorResponse("Forbidden");

    const body = await req.json().catch(() => ({}));
    const update: Record<string, boolean | string | string[] | number> = {};
    if (typeof body.autoSendVendors === "boolean") update.autoSendVendors = body.autoSendVendors;
    if (typeof body.autoSendGuests === "boolean") update.autoSendGuests = body.autoSendGuests;
    if (typeof body.autoApproveVendors === "boolean") update.autoApproveVendors = body.autoApproveVendors;
    if (typeof body.passPaystackFeesToCustomers === "boolean") {
      update.passPaystackFeesToCustomers = body.passPaystackFeesToCustomers;
    }
    if (body.paymentMode !== undefined) {
      if (body.paymentMode !== "paystack" && body.paymentMode !== "floatvault") {
        return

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
    if (body.fulfillmentProvider !== undefined) {
      if (body.fulfillmentProvider !== "auto" && body.fulfillmentProvider !== "jaybart" && body.fulfillmentProvider !== "datamart") {
        return createErrorResponse("ValidationError", "fulfillmentProvider must be auto, jaybart or datamart");
      }
      update.fulfillmentProvider = body.fulfillmentProvider;
    }
    if (typeof body.contactPhone === "string") update.contactPhone = body.contactPhone.trim();
    if (typeof body.whatsappCommunityUrl === "string") update.whatsappCommunityUrl = body.whatsappCommunityUrl.trim();
    if (typeof body.requireVendorSignupFee === "boolean") update.requireVendorSignupFee = body.requireVendorSignupFee;
    if (typeof body.vendorSignupFeeGhs === "number" && Number.isInteger(body.vendorSignupFeeGhs) && body.vendorSignupFeeGhs >= 0) {
      update.vendorSignupFeeGhs = body.vendorSignupFeeGhs;
    }
    if (typeof body.publicMarkupPercent === "number" && body.publicMarkupPercent >= 0 && body.publicMarkupPercent <= 500) {
      update.publicMarkupPercent = body.publicMarkupPercent;
    }
    if (typeof body.vendorMarkupPercent === "number" && body.vendorMarkupPercent >= 0 && body.vendorMarkupPercent <= 500) {
      update.vendorMarkupPercent = body.vendorMarkupPercent;
    }
    if (Array.isArray(body.disabledNetworks)) {
      const VALID_NETWORKS = ["mtn", "mashup", "telecel", "airteltigo"];
      update.disabledNetworks = body.disabledNetworks.filter(
        (n: unknown) => typeof n === "string" && VALID_NETWORKS.includes(n)
      );
    }
    if (!Object.keys(update).length) {
      return Response.json({ message: "Nothing to update" }, { status: 400 });
    }
    await connectMongo();
    const current = await SettingsModel.findOne().lean();
    const effectiveMode = (update.paymentMode as string | undefined) ?? current?.paymentMode ?? "paystack";
    const effectivePassFees = (update.passPaystackFeesToCustomers as boolean | undefined) ?? current?.passPaystackFeesToCustomers ?? false;
    if (effectiveMode === "floatvault" && (update.paymentMode === "floatvault" || update.passPaystackFeesToCustomers === true)) {
      const policy = await getFloatVaultFeePolicy();
      if (!policy) {
        return createErrorResponse("ValidationError", "FloatVault can't be reached with the configured API URL and key, so it can't be switched on yet");
      }
      if (effectivePassFees && policy.feePayer === "customer") {
        return createErrorResponse("ValidationError", "This would double charge fees: FloatVault is already set to charge the customer's fees. Turn off pass fees to customers here, or change the fee payer on the FloatVault app.");
      }
    }
    const settings = await SettingsModel.findOneAndUpdate(
      {},
      { $set: update },
      { upsert: true, new: true }
    ).lean();
    return Response.json({
      paymentMode: settings!.paymentMode ?? "paystack",
      fulfillmentProvider: settings!.fulfillmentProvider ?? "auto",
      autoSendVendors: settings!.autoSendVendors,
      autoSendGuests: settings!.autoSendGuests,
      autoApproveVendors: settings!.autoApproveVendors,
      passPaystackFeesToCustomers: settings!.passPaystackFeesToCustomers ?? false,
      contactPhone: settings!.contactPhone ?? "",
      whatsappCommunityUrl: settings!.whatsappCommunityUrl ?? "",
      disabledNetworks: settings!.disabledNetworks ?? [],
      requireVendorSignupFee: settings!.requireVendorSignupFee ?? false,
      vendorSignupFeeGhs: settings!.vendorSignupFeeGhs ?? 0,
      publicMarkupPercent: settings!.publicMarkupPercent ?? 20,
      vendorMarkupPercent: settings!.vendorMarkupPercent ?? 10,
    });
  } catch {
    return createErrorResponse("SomethingWentWrong");
  }
};

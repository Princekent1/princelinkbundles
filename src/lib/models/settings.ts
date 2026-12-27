import mongoose from "mongoose";

export type Settings = {
  autoSendVendors: boolean;
  autoSendGuests: boolean;
  autoApproveVendors: boolean;
  paymentMode: "paystack" | "floatvault";fulfillmentProvider: "auto" | "jaybart" | "datamart";
  passPaystackFeesToCustomers: boolean;
  contactPhone: string;
  whatsappCommunityUrl: string;
  disabledNetworks: string[];
  requireVendorSignupFee: boolean;
  vendorSignupFeeGhs: number; // pesewas
};

const schema = new mongoose.Schema<Settings>({
  autoSendVendors: { type: Boolean, default: false },
  autoSendGuests: { type: Boolean, default: false },
  autoApproveVendors: { type: Boolean, default: false },
  paymentMode: { type: String, enum: ["paystack", "floatvault"], default: "paystack" },fulfillmentProvider: { type: String, enum: ["auto", "jaybart", "datamart"], default: "auto" },
  passPaystackFeesToCustomers: { type: Boolean, default: false },
  contactPhone: { type: String, default: "" },
  whatsappCommunityUrl: { type: String, default: "" },
  disabledNetworks: { type: [String], enum: ["mtn", "telecel", "airteltigo"], default: [] },
  requireVendorSignupFee: { type: Boolean, default: false },
  vendorSignupFeeGhs: { type: Number, default: 0 }, // pesewas
});

export const SettingsModel =
  mongoose.models.Settings || mongoose.model<Settings>("Settings", schema);

export async function getSettings(): Promise<Settings> {
  const doc = await SettingsModel.findOne().lean();
  return {fulfillmentProvider: doc?.fulfillmentProvider ?? "auto",
    autoSendVendors: doc?.autoSendVendors ?? false,
    autoSendGuests: doc?.autoSendGuests ?? false,
    autoApproveVendors: doc?.autoApproveVendors ?? false,
    paymentMode: doc?.paymentMode ?? "paystack",
    passPaystackFeesToCustomers: doc?.passPaystackFeesToCustomers ?? false,
    contactPhone: doc?.contactPhone ?? "",
    whatsappCommunityUrl: doc?.whatsappCommunityUrl ?? "",
    disabledNetworks: doc?.disabledNetworks ?? [],
    requireVendorSignupFee: doc?.requireVendorSignupFee ?? false,
    vendorSignupFeeGhs: doc?.vendorSignupFeeGhs ?? 0,
  };
}

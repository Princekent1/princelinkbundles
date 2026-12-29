import mongoose from "mongoose";

export type Bundle = {
  network: "mtn" | "mashup" | "telecel" | "airteltigo";
  name: string;
  volumeMb: number;
  validityDays: number;
  priceGhs: number;  validityLabel?: string | null;
  vendorPriceGhs?: number | null;
  sortOrder: number;
  jaybartPackageId?: number | null;
  jaybartNetworkId?: number | null;
  jaybartCostGhs?: number | null;
  datamartCostGhs?: number | null;
  displayName?: string | null;
  archivedAt?: Date | null;
  archivedBy?: mongoose.Types.ObjectId | null;
  createdAt?: Date;
  updatedAt?: Date;
};

export function effectiveVendorPrice(
  bundle: Pick<Bundle, "priceGhs" | "vendorPriceGhs">
): number {
  return bundle.vendorPriceGhs ?? bundle.priceGhs;
}

const schema = new mongoose.Schema<Bundle>(
  {
    network: {
      type: String,
      enum: ["mtn", "mashup", "telecel", "airteltigo"],
      required: true,
    },
    name: { type: String, required: true },
    volumeMb: { type: Number, required: true },
    validityDays: { type: Number, required: true },    validityLabel: { type: String, default: null },
    priceGhs: { type: Number, required: true },
    vendorPriceGhs: { type: Number, default: null },
    sortOrder: { type: Number, default: 0 },
    jaybartPackageId: { type: Number, default: null },
    jaybartNetworkId: { type: Number, default: null },
    jaybartCostGhs: { type: Number, default: null },
    datamartCostGhs: { type: Number, default: null },
    displayName: { type: String, default: null },
    archivedAt: { type: Date, default: null },
    archivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
  },
  { timestamps: true }
);

export const BundleModel =
  mongoose.models.Bundle ||
  mongoose.model<Bundle>("Bundle", schema);

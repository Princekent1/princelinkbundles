export const MASHUP_DETAILS: Record<number, { data: string; mtn: number; other: number; sms: number }> = {
  10: { data: "511 MB", mtn: 176, other: 22, sms: 45 },
  20: { data: "1015 MB", mtn: 353, other: 88, sms: 88 },
  30: { data: "1.97 GB", mtn: 397, other: 114, sms: 88 },
  35: { data: "3.45 GB", mtn: 88, other: 26, sms: 88 },
  40: { data: "3.95 GB", mtn: 176, other: 45, sms: 88 },
  50: { data: "3.46 GB", mtn: 529, other: 176, sms: 88 },
  55: { data: "5.43 GB", mtn: 264, other: 88, sms: 88 },
  60: { data: "5.92 GB", mtn: 353, other: 105, sms: 88 },
  75: { data: "6.93 GB", mtn: 441, other: 133, sms: 88 },
  80: { data: "6.47 GB", mtn: 705, other: 264, sms: 88 },
  85: { data: "7.88 GB", mtn: 529, other: 176, sms: 88 },
  100: { data: "7.89 GB", mtn: 881, other: 441, sms: 88 },
};

export function mashupAmount(bundle: {
  name?: string | null;
  displayName?: string | null;
  network?: string | null;
}): number | null {
  if ((bundle.network ?? "").toLowerCase() !== "mashup") return null;
  const m = `${bundle.name ?? ""} ${bundle.displayName ?? ""}`.match(/\d+/);
  const amount = m ? Number(m[0]) : NaN;
  return MASHUP_DETAILS[amount] ? amount : null;
}

export function mashupSubtitle(bundle: {
  name?: string | null;
  displayName?: string | null;
  network?: string | null;
}): string | null {
  const amount = mashupAmount(bundle);
  if (!amount) return null;
  const d = MASHUP_DETAILS[amount];
  return `${d.data} • ${d.mtn} MTN mins • ${d.other} other mins • ${d.sms} SMS`;
}

export function deriveBundleName(volumeMb: number): string {
  if (volumeMb >= 1024) {
    const gb = volumeMb / 1024;
    return `${Number.isInteger(gb) ? gb : gb.toFixed(1)}GB`;
  }
  return `${volumeMb}MB`;
}

export function effectiveBundleName(bundle: {
  name?: string | null;
  displayName?: string | null;
  network?: string | null;
  volumeMb?: number | null;
}): string {
  const amount = mashupAmount(bundle);
  if (amount) return `GH₵${amount} MTN Mashup`;
  const custom = bundle.displayName?.trim();
return custom || (bundle.volumeMb ? deriveBundleName(bundle.volumeMb) : (bundle.name ?? ""));
}

export function formatValidity(days?: number | null): string {
  if (!days) return "No expiry";
  return days === 1 ? "1 day" : `${days} days`;
}

"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { NetMark } from "@/components/ui/network-mark";
import { Icon } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { getBundles, type PublicBundle } from "@/api";
import { ghsp } from "@/lib/data";
import { VendorFlowBar } from "@/components/ui/vendor-flow-bar";

const NETWORK_LABELS: Record<string, string> = {
  mtn:        "MTN",
  telecel:    "Telecel",
  airteltigo: "AirtelTigo",
};
const MASHUP_DETAILS: Record<number, { data: string; mtn: number; other: number; sms: number }> = {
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
export default function BundlesPage() {
  const params = useParams();
  const router = useRouter();
  const networkId = String(params.network).toLowerCase();

  const { data, isLoading } = useQuery({
    queryKey: getBundles.key(networkId),
    queryFn: () => getBundles.fn(networkId),
  });

  const bundles = data?.bundles ?? [];
  const [sel, setSel] = useState<string | null>(null);const [tab, setTab] = useState<"regular" | "express">("regular");

  useEffect(() => {
    if (bundles.length && !sel) {
      setSel((bundles.find(b => !b.express) ?? bundles[0])?._id ?? null);
  } }, [bundles, sel]);

  const selected = bundles.find(b => b._id === sel) ?? bundles[0];
  const networkLabel = NETWORK_LABELS[networkId] ?? networkId.toUpperCase();
const shown = bundles.filter(b => tab === "regular" ? !b.express : b.express);const isMashup = networkId.includes("mashup") || networkLabel.toLowerCase().includes("mashup");
  return (
    <div className="min-h-screen bg-[var(--ink-50)]">
      <VendorFlowBar />
      <div className="max-w-[480px] mx-auto px-6 pb-24 relative">
        <div className="pt-6">
          <Link href="/networks" className="inline-flex items-center gap-1.5 py-2 text-sm font-semibold text-[var(--ink-700)] no-underline">
            <Icon name="arrow-left" size={16} /> Back
          </Link>
        </div>

        <div className="flex items-center gap-3 mt-4 mb-1.5">
          <NetMark network={networkId === "mashup" ? "MTN" : networkId.toUpperCase()} size="sm" />
          <div className="text-[13px] text-[var(--brand-500)] font-bold uppercase tracking-widest">Step 2 / 3</div>
        </div>
        <h1 className="bh-display text-[30px] leading-[1.05] tracking-[-0.03em] m-0">
          Choose a {networkLabel} bundle.
        </h1>
        <p className="text-[var(--ink-500)] mt-2 mb-5">
          {isLoading ? "Loading packages…" : `${bundles.length} package${bundles.length !== 1 ? "s" : ""} available.`}
        </p>
        <div className="flex gap-2 mb-5 rounded-2xl bg-[var(--ink-100)] p-1.5">
<button type="button" onClick={() => { setTab("regular"); setSel([...bundles].filter(b => !b.express).sort((a, b) => a.priceGhs - b.priceGhs)[0]?._id ?? null); }} className={`flex-1 py-2.5 rounded-xl text-sm font-bold ${tab === "regular" ? "bg-white shadow" : "text-[var(--ink-500)]"}`}>Regular Data</button>
<button type="button" onClick={() => { setTab("express"); setSel([...bundles].filter(b => b.express).sort((a, b) => a.priceGhs - b.priceGhs)[0]?._id ?? null); }} className={`flex-1 py-2.5 rounded-xl text-sm font-bold ${tab === "express" ? "bg-amber-400 text-white shadow" : "text-[var(--ink-500)]"}`}>⚡ Express Data</button>
</div>

        {isLoading ? (
          <div className="flex flex-col gap-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-[76px] rounded-2xl bg-[var(--ink-100)] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {[...bundles].filter(b => tab === "express" ? b.express : !b.express).sort((a, b) => a.priceGhs - b.priceGhs).map((b: PublicBundle, i, arr) => {
              const active = sel === b._id;const d = isMashup ? MASHUP_DETAILS[Number(b.name.match(/\d+/)?.[0])] : undefined;
              return (<>
                <label
                  key={b._id}
                  className={`flex items-center gap-3.5 p-4 rounded-2xl cursor-pointer transition-colors ${
                    active
                      ? "border-2 border-[var(--brand-500)] bg-[var(--brand-50)]"
                      : "border border-[var(--ink-200)] bg-[var(--ink-100)]"
                  }`}
                >
                  <input type="radio" name="bundle" checked={active} onChange={() => setSel(b._id)} className="hidden" />
                  <div className="flex-1">
                    <div className="bh-display text-[22px]">{d ? `MTN MASHUP ₵${(b.vendorPriceGhs ?? b.priceGhs) / 100}` : b.name}</div>
{b.express && <div className="text-[11px] font-bold text-amber-600 mt-1">⚡ EXPRESS</div>}
                    {d ? (
  <div className="text-[13px] mt-2 space-y-1">
    <div className="font-semibold">30 days</div>
    <div className="flex justify-between"><span>Data</span><b>{d.data}</b></div>
    <div className="flex justify-between"><span>MTN to MTN minutes</span><b>{d.mtn} mins</b></div>
    <div className="flex justify-between"><span>To other networks</span><b>{d.other} mins</b></div>
    <div className="flex justify-between"><span>SMS</span><b>{d.sms} SMS</b></div>
  </div>
) : (
  <div className="text-[13px] text-[var(--ink-500)] mt-0.5">Valid for {b.validity}</div>
)}
                  </div>
                  {d ? null : b.vendorPriceGhs != null ? (
                    <div className="flex flex-col items-end gap-0">
                      <span className="text-[13px] text-[var(--ink-400)] line-through leading-none">{ghsp(b.priceGhs)}</span>
                      <span className="bh-display text-[22px] text-[var(--brand-500)] leading-tight">{ghsp(b.vendorPriceGhs)}</span>
                    </div>
                  ) : (
                    <div className="bh-display text-[22px]">{ghsp(b.priceGhs)}</div>
                  )}
                  <span
                    className="size-[22px] rounded-full shrink-0 bg-[var(--ink-100)]"
                    style={{
                      border: active ? "6px solid var(--brand-500)" : "2px solid var(--ink-300)",
                    }}
                  />
                </label>
              </>);
            })}
          </div>
        )}
      </div>

      <div className="fixed left-0 right-0 bottom-0 p-4 bg-[var(--ink-100)] border-t border-[var(--ink-200)] shadow-[0_-8px_24px_rgba(90,70,40,0.08)] flex justify-center">
        <div className="w-full max-w-[448px]">
          <Button
            disabled={!selected}
            onClick={() => selected && router.push(`/checkout?network=${networkId}&bundleId=${selected._id}`)}
            className="w-full rounded-full px-7 py-4 h-auto text-base font-semibold gap-2 shadow-[0_6px_20px_-8px_var(--brand-500)]"
          >
            Continue with {isMashup && selected ? `MTN MASHUP ₵${(selected.vendorPriceGhs ?? selected.priceGhs) / 100}` : selected?.name ?? "…"}
          </Button>
        </div>
      </div>
    </div>
  );
}

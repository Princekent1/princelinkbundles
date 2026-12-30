"use client";
import { useState } from "react";
import {
  useQuery, useMutation, useQueryClient,
} from "@tanstack/react-query";
import { AdminShell } from "@/components/admin/shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ghsp } from "@/lib/data";
import {
  getAdminBundles, createBundle, updateBundle,
  archiveBundle, restoreBundle, deleteBundle,
  syncJaybartBundles, syncDatamartBundles,
  getFulfillmentSettings,  getJaybartPackages, getDatamartPackages,
  updateFulfillmentSettings,
  type AdminBundleItem,
} from "@/api";
import toast from "react-hot-toast";
const NETWORKS = [
  { id: "mtn", label: "MTN" },  { id: "mashup", label: "MTN Mashup" },
  { id: "telecel", label: "Telecel" },
  { id: "airteltigo", label: "AirtelTigo" },
];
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
export default function AdminBundlesPage() {
  const qc = useQueryClient();
  const [net, setNet] = useState("mtn");
  const [view, setView] = useState("active");
  const [gb, setGb] = useState("");
  const [days, setDays] = useState("");
  const [price, setPrice] = useState("");
  const [vendor, setVendor] = useState("");
  const [edit, setEdit] =
    useState<AdminBundleItem | null>(null);
  const [ePrice, setEPrice] = useState("");
  const [eVendor, setEVendor] = useState(""); const [provider, setProvider] = useState("jaybart");
  const [eDays, setEDays] = useState("");const [label, setLabel] = useState("");
const [eLabel, setELabel] = useState("");  const settings = useQuery({
    queryKey: getFulfillmentSettings.key,
    queryFn: () => getFulfillmentSettings.fn(),
  });
  const disabled =
    settings.data?.disabledNetworks ?? [];
  const q = useQuery({
    queryKey: getAdminBundles.key(
      undefined, view as any),
    queryFn: () => getAdminBundles.fn(
      undefined, view as any),
  });
  const allBundles = (q.data?.bundles ?? [])
  .filter((b: any) => b.network === net);
const jaybartBundles = allBundles.filter(
  (b: any) => b.jaybartPackageId != null
);
const datamartBundles = allBundles.filter(
  (b: any) => b.jaybartPackageId == null
);
const bundles = [...jaybartBundles, ...datamartBundles];
  const pkgQ = useQuery({
    queryKey: ["provider-packages", provider],
    queryFn: () => provider === "jaybart"
      ? getJaybartPackages.fn()
      : getDatamartPackages.fn(),
  });
  const providerPkgs: any[] = (() => {
    const out: any[] = [];
    const walk = (v: any) => {
      if (!v || typeof v !== "object") return;
      if (Array.isArray(v)) return v.forEach(walk);
      const capRaw = v.capacity ?? v.gb ?? v.size ??
        v.volume ?? v.data ?? v.bundleSize;
      const priceRaw = v.price ?? v.cost ??
  v.providerPrice ?? v.sellingPrice ?? v.console_price ?? v.consolePrice;
      if (capRaw != null && priceRaw != null) {
        let gb = parseFloat(String(capRaw));
        if (gb > 200) gb = gb / 1000;
        const nw = String(v.network ?? v.networkName ?? "")
          .toLowerCase().replace(/[^a-z]/g, "").replace("yello", "mtn").replace("combo", "mashup");
        const price = parseFloat(String(priceRaw));
        if (gb > 0 && price > 0 &&
  (!nw || nw.includes(net) && !(net === "mtn" && nw.includes("mashup")) ||
  (net === "airteltigo" &&
  (nw.includes("airtel") || nw.startsWith("at")))))
          out.push({ gb, price,
            id: v.id ?? v.packageId ?? v.code ?? v._id ?? "" });
      }
      Object.values(v).forEach(walk);
    };
    walk(pkgQ.data);
    return out.filter((p, i) => out.findIndex(x =>
      x.gb === p.gb && x.price === p.price) === i)
      .sort((a, b) => a.gb - b.gb);
  })();
  const done = (m: string) => {
    toast.success(m);
    qc.invalidateQueries({
      queryKey: ["admin", "bundles"],
    });
  };
  const createM = useMutation({
    mutationFn: () => createBundle.fn({
      network: net,
      volumeMb: Math.round(
        parseFloat(gb) * 1024),
      validityDays: parseInt(days, 10),validityLabel: label.trim() || null,
      priceGhs: Math.round(
        parseFloat(price) * 100),
      vendorPriceGhs: vendor ? Math.round(
        parseFloat(vendor) * 100) : null,
      provider,
jaybartPackageId: provider === "jaybart"
  ? (providerPkgs.find(p =>
      p.gb === parseFloat(gb))?.id || null)
  : null,
datamartPackageId: provider === "datamart"
  ? (providerPkgs.find(p =>
      p.gb === parseFloat(gb))?.id || null)
  : null,
jaybartNetworkId: null,
    } as any),
    onSuccess: () => done(
      provider === "jaybart" ? "Created. Tap Sync Jaybart." : "Created. Tap Sync Datamart."),
    onError: () => toast.error("Create failed"),
  });
  const editM = useMutation({
    mutationFn: () => updateBundle.fn(
      edit!._id, {
        priceGhs: Math.round(
          parseFloat(ePrice) * 100),
        vendorPriceGhs: eVendor ? Math.round(
          parseFloat(eVendor) * 100) : null,
        validityDays: parseInt(eDays, 10),validityLabel: eLabel.trim() || null,
      } as any),
    onSuccess: () => { setEdit(null); done("Updated"); },
    onError: () => toast.error("Update failed"),
  });  const archM = useMutation({
    mutationFn: (id: string) =>
      archiveBundle.fn(id),
    onSuccess: () => done("Archived"),
  });
  const restM = useMutation({
    mutationFn: (id: string) =>
      restoreBundle.fn(id),
    onSuccess: () => done("Restored"),
  });
  const delM = useMutation({
  mutationFn: (id: string) =>
    deleteBundle.fn(id),
  onSuccess: () => done("Deleted"),
  onError: () =>
    toast.error("Delete failed"),
});
  const syncJ = useMutation({
    mutationFn: () => syncJaybartBundles.fn(),
    onSuccess: r => done(
      "Jaybart " + r.updated + " updated, " +
      r.unresolved + " unresolved"),
    onError: () => toast.error("Jaybart failed"),
  });
  const syncD = useMutation({
    mutationFn: () => syncDatamartBundles.fn(),
          onSuccess: r => done(
        "Datamart " + r.updated + " updated, " +
        r.unchanged + " unchanged, " +
        r.unresolved + " unresolved | " + (r.groups || []).join(", ")),
    onError: () => toast.error("Datamart failed"),
  });
  const toggleM = useMutation({
    mutationFn: (next: string[]) =>
      updateFulfillmentSettings.fn({
        disabledNetworks: next,
      }),
    onSuccess: () => {
      toast.success("Network updated");
      qc.invalidateQueries({
        queryKey: getFulfillmentSettings.key,
      });
    },
  });
  const toggleNet = (id: string) =>
    toggleM.mutate(disabled.includes(id)
      ? disabled.filter(n => n !== id)
      : [...disabled, id]);
  return (
    <AdminShell>
      <div className="p-4 md:p-8">
        <h1 className="text-2xl font-bold">
          Bundle catalog
        </h1>
        <p className="text-sm my-2">
          Create bundle, then Sync Datamart.
        </p>
        <div className="flex gap-2 flex-wrap my-4">
          <Button variant="outline"
            onClick={() => syncJ.mutate()}>
            Sync Jaybart
          </Button>
          <Button variant="outline"
            onClick={() => syncD.mutate()}>
            {syncD.isPending
              ? "Syncing..." : "Sync Datamart"}
          </Button>
          <Button variant="outline"
            onClick={() => setView(
              view === "active"
                ? "archived" : "active")}>
            {view === "active"
              ? "Show archived" : "Show active"}
          </Button>
        </div>        <div className="flex gap-2 flex-wrap my-4">
          {NETWORKS.map(n => (
            <div key={n.id}
              className="flex gap-1">
              <Button
                variant={net === n.id
                  ? "default" : "outline"}
                onClick={() => setNet(n.id)}>
                {n.label}
                {disabled.includes(n.id)
                  ? " (off)" : ""}
              </Button>
              <Button variant="ghost"
                onClick={() => toggleNet(n.id)}>
                {disabled.includes(n.id)
                  ? "Enable" : "Disable"}
              </Button>
            </div>
          ))}
        </div>
        <Card className="p-4 my-4">
          <h2 className="font-bold mb-3">
            New {net} bundle
          </h2>
          <div className="grid gap-3">
            <div><Label>Provider site</Label><select className="w-full border rounded-md p-2 bg-background" value={provider} onChange={e => setProvider(e.target.value)}><option value="jaybart">Jaybart</option><option value="datamart">Datamart</option></select></div><div><Label>Provider package</Label>
<select className="w-full border rounded-md p-2 bg-background"
  value={gb}
  onChange={e => {
    const p = providerPkgs.find(x =>
      String(x.gb) === e.target.value);
    if (p) { setGb(String(p.gb));
      setVendor(String(p.price)); }
  }}>
  <option value="">{pkgQ.isLoading
    ? "Loading packages..."
    : providerPkgs.length
      ? "Select package"
      : "No packages found"}</option>
  {providerPkgs.map(p => (
    <option key={p.gb + "-" + p.price}
      value={p.gb}>
      {net === "mashup" && MASHUP_DETAILS[p.gb]
  ? `GH₵${p.gb} Mashup: ${MASHUP_DETAILS[p.gb].data} • ${MASHUP_DETAILS[p.gb].mtn} MTN mins • ${MASHUP_DETAILS[p.gb].other} other mins • ${MASHUP_DETAILS[p.gb].sms} SMS - GHS ${p.price}`
  : `${p.gb}GB - GHS ${p.price}`}
    </option>))}
</select></div><p className="text-xs break-all">{provider} / {net} / count: {providerPkgs.length} / {[...new Set(((pkgQ.data as any)?.packages ?? []).map((p:any)=>p.network))].join(" | ")}</p><div><Label>Volume GB</Label>
              <Input type="number" step="0.5"
                value={gb}
                onChange={e =>
                  setGb(e.target.value)} />
            </div>
            <div><Label>Validity days</Label>
              <Input type="number" value={days}
                onChange={e =>
                  setDays(e.target.value)} />
            </div>
            <div><Label>Validity label</Label>
<Input placeholder="e.g. 30 Days" value={label} onChange={e => setLabel(e.target.value)} />
</div><div><Label>Public price GHS</Label>
              <Input type="number" step="0.01"
                value={price}
                onChange={e =>
                  setPrice(e.target.value)} />
            </div>
            <div><Label>Vendor price GHS</Label>
              <Input type="number" step="0.01"
                value={vendor}
                onChange={e =>
                  setVendor(e.target.value)} />
            </div>
            <Button disabled={createM.isPending}
              onClick={() => createM.mutate()}>Create bundle</Button></div></Card><div className="grid gap-3">
          {q.isLoading && <p>Loading...</p>}
          {bundles.map((b, i) => (
            <Card key={b._id} className="p-4">
              {i === 0 && jaybartBundles.length > 0 && (
  <div className="font-bold text-lg mb-2">Jaybart</div>
)}
{i === jaybartBundles.length && datamartBundles.length > 0 && (
  <div className="font-bold text-lg mb-2">Datamart</div>
)}
              <div className="font-bold">
                {b.name} · {b.volumeMb / 1024} GB
              </div>
              <div className="text-sm">
{b.validityLabel || `${b.validityDays} days`} · Public{" "}
                {ghsp(b.priceGhs)} · Vendor{" "}
                {b.vendorPriceGhs != null
                  ? ghsp(b.vendorPriceGhs) : "-"}
              </div>
              {b.network === "mashup" && MASHUP_DETAILS[Math.round(b.priceGhs)] && (
  <div className="text-sm">
    {MASHUP_DETAILS[Math.round(b.priceGhs)].data} · {MASHUP_DETAILS[Math.round(b.priceGhs)].mtn} MTN mins · {MASHUP_DETAILS[Math.round(b.priceGhs)].other} other mins · {MASHUP_DETAILS[Math.round(b.priceGhs)].sms} SMS
  </div>
)}
              <div className="text-sm">
                Provider cost:{" "}
                {b.jaybartPackageId != null && b.jaybartCostGhs != null
  ? ghsp(b.jaybartCostGhs)
  : b.datamartCostGhs != null
  ? ghsp(b.datamartCostGhs * 100)
  : "-"}
              </div>
              <div className="my-2">
                {b.jaybartPackageId != null ? (
  <Badge>Jaybart {b.jaybartPackageId}</Badge>
) : b.datamartCostGhs != null ? (
  <Badge>Datamart</Badge>
) : (
  <Badge>Not mapped</Badge>
)}
              </div>
              {edit?._id === b._id && (
  <div className="my-3 space-y-2 rounded-lg border p-3">
    <div className="font-bold">Edit bundle</div>
    <Input
      type="number"
      placeholder="Price GHS"
      value={ePrice}
      onChange={(e) => setEPrice(e.target.value)}
    />
    <Input
      type="number"
      placeholder="Vendor price GHS"
      value={eVendor}
      onChange={(e) => setEVendor(e.target.value)}
    />
    <Input
      type="number"
      placeholder="Validity days"
      value={eDays}
      onChange={(e) => setEDays(e.target.value)}
    /><Input placeholder="Validity label e.g. 30 Days" value={eLabel} onChange={(e) => setELabel(e.target.value)} />
    <div className="flex gap-2">
      <Button
        disabled={editM.isPending}
        onClick={() => editM.mutate()}
      >
        {editM.isPending ? "Saving..." : "Save"}
      </Button>
      <Button variant="outline" onClick={() => setEdit(null)}>
        Cancel
      </Button>
    </div>
  </div>
)}
              <div className="flex gap-2">
                <Button variant="outline"
                  onClick={() => {
                    setEdit(b);
                    setEPrice(
                      String(b.priceGhs / 100));
                    setEVendor(
                      b.vendorPriceGhs != null
                        ? String(
                            b.vendorPriceGhs / 100)
                        : "");
                    setEDays(
                      String(b.validityDays));setELabel(b.validityLabel ?? "");
                  }}>
                  Edit
                </Button>
                {b.archivedAt ? (
                  <Button variant="outline"
                    onClick={() =>
                      restM.mutate(b._id)}>
                    Restore
                  </Button>
                ) : (
                  <Button variant="outline"
                    onClick={() =>
                      archM.mutate(b._id)}>
                    Archive
                  </Button>
                )}
                <Button
  variant="destructive"
  disabled={delM.isPending}
  onClick={() => {
    if (confirm("Delete permanently?"))
      delM.mutate(b._id);
  }}
>
  Delete
</Button>
              </div>
            </Card>
          ))}
          {!q.isLoading &&
            bundles.length === 0 && (
              <p>No {view} bundles.</p>
            )}
        </div>
      </div>
    </AdminShell>
  );
        }

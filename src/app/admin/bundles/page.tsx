"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminShell } from "@/components/admin/shell";
import { NetMark } from "@/components/ui/network-mark";
import { Icon } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ghsp } from "@/lib/data";
import { getAdminBundles, createBundle, updateBundle, archiveBundle, restoreBundle, getJaybartPackages, syncJaybartBundles, syncDatamartBundles, getFulfillmentSettings, updateFulfillmentSettings, type AdminBundleItem, type CreateBundleInput, type JaybartPackage } from "@/api";
import toast from "react-hot-toast";
const NETWORKS = [{ id: "mtn", label: "MTN" }, { id: "telecel", label: "Telecel" }, { id: "airteltigo", label: "AirtelTigo" }] as const;
function formatValidity(days: number): string {
  if (days === 1) return "24 hours";
  if (days < 7) return days + " days";
  if (days % 7 === 0) return (days / 7) + " week" + (days / 7 > 1 ? "s" : "");
  if (days % 30 === 0) return (days / 30) + " month" + (days / 30 > 1 ? "s" : "");
  return days + " days";
}
type CreateForm = { network: string; volumeMb: string; validityDays: string; priceGhs: string; vendorPriceGhs: string; sortOrder: string; jaybartPackageId: string; jaybartNetworkId: number | null };
const EMPTY_FORM: CreateForm = { network: "mtn", volumeMb: "", validityDays: "", priceGhs: "", vendorPriceGhs: "", sortOrder: "", jaybartPackageId: "", jaybartNetworkId: null };
function filterByNetwork(packages: JaybartPackage[], network: string): JaybartPackage[] {
  const n = network.toLowerCase();
  return packages.filter(p => {
    const pn = p.network.toLowerCase();
    if (n === "airteltigo") return pn.includes("at") || pn.includes("airtel") || pn.includes("tigo");
    return pn.includes(n);
  });
}
export default function AdminBundlesPage() {
  const queryClient = useQueryClient();
  const [net, setNet] = useState("mtn");
  const [view, setView] = useState<"active" | "archived">("active");
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<CreateForm>(EMPTY_FORM);
  const [editBundle, setEditBundle] = useState<AdminBundleItem | null>(null);
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editVendorPrice, setEditVendorPrice] = useState("");
  const [editValidityDays, setEditValidityDays] = useState("");
  const [editJaybartId, setEditJaybartId] = useState("");
  const [archiveTarget, setArchiveTarget] = useState<AdminBundleItem | null>(null);
  const [archiveText, setArchiveText] = useState("");
  const [restoreTarget, setRestoreTarget] = useState<AdminBundleItem | null>(null);
  const [syncOpen, setSyncOpen] = useState(false);
  const [networkToggleTarget, setNetworkToggleTarget] = useState<{ id: string; label: string; action: "disable" | "enable" } | null>(null);
    const settingsQuery = useQuery({ queryKey: getFulfillmentSettings.key, queryFn: () => getFulfillmentSettings.fn() });
  const disabledNetworks: string[] = settingsQuery.data?.disabledNetworks ?? [];
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin", "bundles"] });
  const networkToggle = useMutation({
    mutationFn: (next: string[]) => updateFulfillmentSettings.fn({ disabledNetworks: next }),
    onSuccess: () => { toast.success("Network updated"); setNetworkToggleTarget(null); queryClient.invalidateQueries({ queryKey: getFulfillmentSettings.key }); },
    onError: () => toast.error("Failed to update network status"),
  });
  const bundlesQuery = useQuery({ queryKey: getAdminBundles.key(undefined, view), queryFn: () => getAdminBundles.fn(undefined, view) });
  const data = bundlesQuery.data;
  const isLoading = bundlesQuery.isLoading;
  const jaybartQuery = useQuery({ queryKey: getJaybartPackages.key, queryFn: () => getJaybartPackages.fn(), enabled: createOpen || editBundle !== null, staleTime: 5 * 60 * 1000 });
  const jaybartPackages: JaybartPackage[] = jaybartQuery.data?.packages ?? [];
  const createMutation = useMutation({
    mutationFn: (input: CreateBundleInput) => createBundle.fn(input),
    onSuccess: () => { toast.success("Bundle created. Now tap Sync Datamart."); setCreateOpen(false); setCreateForm(EMPTY_FORM); invalidate(); },
    onError: () => toast.error("Failed to create bundle"),
  });
  const editMutation = useMutation({
    mutationFn: (args: { id: string; data: any }) => updateBundle.fn(args.id, args.data),
    onSuccess: () => { toast.success("Bundle updated"); setEditBundle(null); invalidate(); },
    onError: () => toast.error("Failed to update bundle"),
  });
  const archiveMutation = useMutation({
    mutationFn: (id: string) => archiveBundle.fn(id),
    onSuccess: () => { toast.success("Bundle archived"); setArchiveTarget(null); setArchiveText(""); invalidate(); },
    onError: () => toast.error("Failed to archive bundle"),
  });
  const restoreMutation = useMutation({
    mutationFn: (id: string) => restoreBundle.fn(id),
    onSuccess: () => { toast.success("Bundle restored"); setRestoreTarget(null); invalidate(); },
    onError: () => toast.error("Failed to restore bundle"),
  });
  const syncMutation = useMutation({
    mutationFn: () => syncJaybartBundles.fn(),
    onSuccess: (res) => { setSyncOpen(false); invalidate(); toast.success("Jaybart: " + res.updated + " updated, " + res.unresolved + " unresolved"); },
    onError: () => toast.error("Jaybart sync failed"),
  });
  const syncDatamartMutation = useMutation({
    mutationFn: () => syncDatamartBundles.fn(),
    onSuccess: (r) => { invalidate(); toast.success("Datamart: " + r.updated + " updated, " + r.unchanged + " unchanged, " + r.unresolved + " unresolved"); },
    onError: () => toast.error("Datamart sync failed"),
  });  const counts = data?.counts ?? { active: { mtn: 0, telecel: 0, airteltigo: 0 }, archived: { mtn: 0, telecel: 0, airteltigo: 0 } };
  const bundles = (data?.bundles ?? []).filter(b => b.network === net);
  const visibleCounts = counts[view];
  const activeTotal = Object.values(counts.active).reduce((a, b) => a + b, 0);
  const archivedTotal = Object.values(counts.archived).reduce((a, b) => a + b, 0);
  const volumeNum = parseFloat(createForm.volumeMb);
  const liveName = !isNaN(volumeNum) && volumeNum > 0 ? volumeNum + " GB" : null;
  const createJaybartOptions = filterByNetwork(jaybartPackages, createForm.network);
  const editJaybartOptions = filterByNetwork(jaybartPackages, editBundle?.network ?? "");
  function submitCreate() {
    const volumeGb = parseFloat(createForm.volumeMb);
    const priceGhs = Math.round(parseFloat(createForm.priceGhs) * 100);
    const vendorPriceGhs = createForm.vendorPriceGhs ? Math.round(parseFloat(createForm.vendorPriceGhs) * 100) : null;
    const validityDays = parseInt(createForm.validityDays, 10);
    if (isNaN(volumeGb) || volumeGb <= 0) return toast.error("Enter a valid volume in GB");
    if (isNaN(validityDays) || validityDays <= 0) return toast.error("Enter valid validity days");
    if (isNaN(priceGhs) || priceGhs <= 0) return toast.error("Enter a valid public price");
    if (vendorPriceGhs !== null && (isNaN(vendorPriceGhs) || vendorPriceGhs >= priceGhs)) return toast.error("Vendor price must be less than public price");
    const jaybartPackageId = createForm.jaybartPackageId ? parseInt(createForm.jaybartPackageId, 10) : null;
    const pkg = createJaybartOptions.find(p => p.id === jaybartPackageId);
    createMutation.mutate({ network: createForm.network, volumeMb: Math.round(volumeGb * 1024), validityDays, priceGhs, vendorPriceGhs, sortOrder: createForm.sortOrder ? parseInt(createForm.sortOrder, 10) : undefined, jaybartPackageId, jaybartNetworkId: pkg?.network_id ?? null });
  }
  function submitEdit() {
    if (!editBundle) return;
    const priceGhs = Math.round(parseFloat(editPrice) * 100);
    const vendorPriceGhs = editVendorPrice ? Math.round(parseFloat(editVendorPrice) * 100) : null;
    const validityDays = parseInt(editValidityDays, 10);
    if (isNaN(priceGhs) || priceGhs <= 0) return toast.error("Enter a valid public price");
    if (vendorPriceGhs !== null && (isNaN(vendorPriceGhs) || vendorPriceGhs >= priceGhs)) return toast.error("Vendor price must be less than public price");
    if (isNaN(validityDays) || validityDays <= 0) return toast.error("Enter valid validity days");
    const jaybartPackageId = editJaybartId === "__none__" ? null : editJaybartId ? parseInt(editJaybartId, 10) : undefined;
    const pkg = editJaybartOptions.find(p => p.id === jaybartPackageId);
    editMutation.mutate({ id: editBundle._id, data: { displayName: editDisplayName, priceGhs, vendorPriceGhs, validityDays, ...(jaybartPackageId !== undefined ? { jaybartPackageId, jaybartNetworkId: pkg?.network_id ?? null } : {}) } });
  }
  function openEdit(b: AdminBundleItem) {
    setEditBundle(b); setEditDisplayName(b.displayName ?? ""); setEditPrice(String(b.priceGhs / 100));
    setEditVendorPrice(b.vendorPriceGhs != null ? String(b.vendorPriceGhs / 100) : "");
    setEditValidityDays(String(b.validityDays)); setEditJaybartId(b.jaybartPackageId != null ? String(b.jaybartPackageId) : "");
  }  return (
    <AdminShell>
      <div className="p-4 md:p-8">
        <div className="flex flex-wrap gap-3 justify-between items-start mb-6">
          <div>
            <h1 className="bh-display text-[28px] md:text-[32px] m-0">Bundle catalog</h1>
            <p className="text-[var(--ink-500)] mt-1">For Datamart: New bundle, leave Jaybart blank, create, then Sync Datamart.</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button onClick={() => setSyncOpen(true)} variant="outline" className="rounded-full gap-1.5" disabled={syncMutation.isPending}><Icon name="refresh" size={14} /> Sync from Jaybart</Button>
            <Button variant="outline" onClick={() => syncDatamartMutation.mutate()} disabled={syncDatamartMutation.isPending} className="rounded-full gap-1.5"><Icon name="refresh" size={14} /> {syncDatamartMutation.isPending ? "Syncing..." : "Sync Datamart"}</Button>
            {view === "active" && <Button onClick={() => setCreateOpen(true)} className="rounded-full gap-1.5 bg-[var(--brand-500)]"><Icon name="plus" size={14} /> New bundle</Button>}
          </div>
        </div>
        <div className="flex gap-0.5 p-1 border border-[var(--ink-200)] rounded-full w-fit mb-4">
          {[{ id: "active" as const, label: "Active", count: activeTotal }, { id: "archived" as const, label: "Archived", count: archivedTotal }].map(tab => (
            <Button key={tab.id} onClick={() => setView(tab.id)} className={"rounded-full px-3.5 py-1.5 h-auto text-xs font-semibold " + (view === tab.id ? "bg-[var(--ink-200)]" : "bg-transparent text-[var(--ink-500)]")}>{tab.label} {tab.count}</Button>
          ))}
        </div>
        <div className="flex gap-2 mb-4 flex-wrap">
          {NETWORKS.map(n => {
            const off = disabledNetworks.includes(n.id);
            const sel = net === n.id;
            return (
              <div key={n.id} className={"inline-flex items-center rounded-full border overflow-hidden " + (sel ? "bg-[var(--brand-500)]" : "bg-[var(--ink-100)]")}>
                <button onClick={() => setNet(n.id)} className={"flex items-center gap-2 px-3.5 py-2 text-[13px] font-semibold bg-transparent border-none " + (sel ? "text-white" : "")}>
                  <NetMark network={n.id.toUpperCase()} size="xs" /> {n.label} {visibleCounts[n.id] ?? 0}
                </button>
                <button onClick={() => setNetworkToggleTarget({ id: n.id, label: n.label, action: off ? "enable" : "disable" })} className="bg-transparent border-none px-2.5 py-2 text-[11px] font-bold uppercase">{off ? "Enable" : "Disable"}</button>
              </div>
            );
          })}
        </div>        <Card className="gap-0 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                {["Volume", "Validity", "Public Price", "Vendor Price", "Provider Cost", "Sort", "Fulfillment", "Status", ""].map(h => <TableHead key={h} className="px-4 py-3 text-xs font-semibold uppercase whitespace-nowrap">{h}</TableHead>)}
              </TableRow></TableHeader>
              <TableBody>
                {isLoading ? <TableRow><TableCell colSpan={9} className="px-4 py-12 text-center">Loading…</TableCell></TableRow>
                : bundles.length === 0 ? <TableRow><TableCell colSpan={9} className="px-4 py-12 text-center">No {view} bundles.</TableCell></TableRow>
                : bundles.map(b => (
                  <TableRow key={b._id}>
                    <TableCell className="px-4 py-4"><div className="flex items-center gap-3"><NetMark network={b.network.toUpperCase()} size="sm" /><div><div className="font-bold">{b.name}</div><div className="text-xs">{b.volumeMb / 1024} GB</div></div></div></TableCell>
                    <TableCell className="px-4 py-4 text-sm">{formatValidity(b.validityDays)}</TableCell>
                    <TableCell className="px-4 py-4 font-bold text-sm">{ghsp(b.priceGhs)}</TableCell>
                    <TableCell className="px-4 py-4 text-sm">{b.vendorPriceGhs != null ? ghsp(b.vendorPriceGhs) : "—"}</TableCell>
                    <TableCell className="px-4 py-4 text-sm">{b.datamartCostGhs != null ? ghsp(b.datamartCostGhs * 100) : b.jaybartCostGhs != null ? ghsp(b.jaybartCostGhs) : "—"}</TableCell>
                    <TableCell className="px-4 py-4 text-sm">{b.sortOrder}</TableCell>
                    <TableCell className="px-4 py-4">{b.datamartCostGhs != null ? <Badge className="rounded-full px-2.5 py-1 h-auto text-xs bg-[var(--ok-bg)]">Datamart</Badge> : b.jaybartPackageId != null ? <Badge className="rounded-full px-2.5 py-1 h-auto text-xs bg-[var(--ok-bg)]">Jaybart ID {b.jaybartPackageId}</Badge> : <Badge className="rounded-full px-2.5 py-1 h-auto text-xs bg-[var(--warn-bg)]">Not mapped</Badge>}</TableCell>
                    <TableCell className="px-4 py-4">{b.archivedAt ? <Badge className="rounded-full px-2.5 py-1 h-auto text-xs">Archived</Badge> : disabledNetworks.includes(b.network) ? <Badge className="rounded-full px-2.5 py-1 h-auto text-xs">Network off</Badge> : <Badge className="rounded-full px-2.5 py-1 h-auto text-xs bg-[var(--ok-bg)]">Live</Badge>}</TableCell>
                    <TableCell className="px-4 py-4 text-right whitespace-nowrap">{b.archivedAt ? <Button variant="ghost" size="sm" onClick={() => setRestoreTarget(b)}>Restore</Button> : <><Button variant="ghost" size="sm" onClick={() => openEdit(b)}>Edit</Button><Button variant="ghost" size="sm" onClick={() => setArchiveTarget(b)}>Archive</Button></>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      </div>      <Dialog open={createOpen} onOpenChange={open => { setCreateOpen(open); if (!open) setCreateForm(EMPTY_FORM); }}>
        <DialogContent className="max-w-[460px] rounded-2xl">
          <DialogHeader><DialogTitle>New bundle</DialogTitle></DialogHeader>
          <div className="flex flex-col gap-4 py-1">
            <div className="flex flex-col gap-1.5"><Label>Network</Label>
              <Select value={createForm.network} onValueChange={v => setCreateForm(f => ({ ...f, network: v, jaybartPackageId: "" }))}>
                <SelectTrigger className="rounded-xl px-3.5 py-3"><SelectValue /></SelectTrigger>
                <SelectContent>{NETWORKS.map(n => <SelectItem key={n.id} value={n.id}>{n.label}</SelectItem>)}</SelectContent>
              </Select></div>
            <div className="flex flex-col gap-1.5"><Label>Volume (GB)</Label>
              <Input type="number" step="0.5" value={createForm.volumeMb} onChange={e => setCreateForm(f => ({ ...f, volumeMb: e.target.value }))} className="rounded-xl px-3.5 py-3" />
              {liveName && <div className="text-xs">Bundle will be named <strong>{liveName}</strong></div>}</div>
            <div className="flex gap-3">
              <div className="flex-1 flex flex-col gap-1.5"><Label>Validity (days)</Label><Input type="number" value={createForm.validityDays} onChange={e => setCreateForm(f => ({ ...f, validityDays: e.target.value }))} className="rounded-xl px-3.5 py-3" /></div>
              <div className="flex-1 flex flex-col gap-1.5"><Label>Public price (GHS)</Label><Input type="number" step="0.01" value={createForm.priceGhs} onChange={e => setCreateForm(f => ({ ...f, priceGhs: e.target.value }))} className="rounded-xl px-3.5 py-3" /></div>
            </div>
            <div className="flex flex-col gap-1.5"><Label>Vendor price (GHS) optional</Label><Input type="number" step="0.01" value={createForm.vendorPriceGhs} onChange={e => setCreateForm(f => ({ ...f, vendorPriceGhs: e.target.value }))} className="rounded-xl px-3.5 py-3" /></div>
            <div className="flex flex-col gap-1.5"><Label>Sort order optional</Label><Input type="number" value={createForm.sortOrder} onChange={e => setCreateForm(f => ({ ...f, sortOrder: e.target.value }))      <Dialog open={editBundle !== null} onOpenChange={open => { if (!open) setEditBundle(null); }}>
                    <div className="flex flex-col gap-1.5"><Label>Jaybart package optional, leave blank for Datamart</Label>            </div>
              <Select value={createForm.jaybartPackageId} onValueChange={v => setCreateForm(f => ({ ...f, jaybartPackageId: v }))}>
                <SelectTrigger className="rounded-xl px-3.5 py-3"><SelectValue placeholder="Select package" /></SelectTrigger>
                <SelectContent>{createJaybartOptions.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.volumeGB} GB — GHS {p.console_price}</SelectItem>)}</SelectContent>
              </Select></div>
          </div>
          <DialogFooter><Button variant="outline" className="rounded-full" onClick={() => setCreateOpen(false)}>Cancel</Button><Button className="rounded-full bg-[var(--brand-500)]" disabled={createMutation.isPending} onClick={submitCreate}>{createMutation.isPending ? "Creating…" : "Create bundle"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={editBundle !== null} onOpenChange={open => { if (!open) setEditBundle(null); }}><DialogContent className="max-w-[400px] rounded-2xl">
                <DialogContent className="max-w-[400px] rounded-2xl">
          <DialogHeader><DialogTitle>Edit bundle</DialogTitle></DialogHeader>
          {editBundle && <div className="flex flex-col gap-4 py-1">
            <div className="font-semibold text-sm">{editBundle.name} · {editBundle.network.toUpperCase()}</div>
            <div className="flex flex-col gap-1.5"><Label>Display name</Label><Input value={editDisplayName} onChange={e => setEditDisplayName(e.target.value)} className="rounded-xl px-3.5 py-3" /></div>
            <div className="flex gap-3">
              <div className="flex-1 flex flex-col gap-1.5"><Label>Public price (GHS)</Label><Input type="number" step="0.01" value={editPrice} onChange={e => setEditPrice(e.target.value)} className="rounded-xl px-3.5 py-3" /></div>
              <div className="flex-1 flex flex-col gap-1.5"><Label>Vendor price</Label><Input type="number" step="0.01" value={editVendorPrice} onChange={e => setEditVendorPrice(e.target.value)} className="rounded-xl px-3.5 py-3" /></div>
            </div>
            <div className="flex flex-col gap-1.5"><Label>Validity (days)</Label><Input type="number" value={editValidityDays} onChange={e => setEditValidityDays(e.target.value)} className="rounded-xl px-3.5 py-3" /></div>
            <div className="flex flex-col gap-1.5"><Label>Jaybart package</Label>
              <Select value={editJaybartId} onValueChange={setEditJaybartId}>
                <SelectTrigger className="rounded-xl px-3.5 py-3"><SelectValue placeholder="Select package" /></SelectTrigger>
                <SelectContent><SelectItem value="__none__">— No mapping / Datamart</SelectItem>{editJaybartOptions.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.volumeGB} GB — GHS {p.console_price}</SelectItem>)}</SelectContent>
              </Select></div>
          </div>}
          <DialogFooter><Button variant="outline" className="rounded-full" onClick={() => setEditBundle(null)}>Cancel</Button><Button className="rounded-full bg-[var(--brand-500)]" disabled={editMutation.isPending || !editPrice} onClick={submitEdit}>{editMutation.isPending ? "Saving…" : "Save"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>      <ConfirmDialog open={syncOpen} onOpenChange={open => { if (!open) setSyncOpen(false); }} title="Sync bundles from Jaybart?" description="Updates Jaybart ID and cost by network + volume." confirmLabel={syncMutation.isPending ? "Syncing…" : "Run sync"} confirmDisabled={syncMutation.isPending} onConfirm={() => syncMutation.mutate()} />
      <ConfirmDialog open={archiveTarget !== null} onOpenChange={open => { if (!open) { setArchiveTarget(null); setArchiveText(""); } }} title={"Archive " + (archiveTarget?.name ?? "bundle") + "?"} description="This bundle will no longer appear for buyers or vendors." confirmLabel="Archive" variant="destructive" confirmDisabled={archiveMutation.isPending || archiveText !== "ARCHIVE"} onConfirm={() => archiveTarget && archiveMutation.mutate(archiveTarget._id)}>
        <div className="flex flex-col gap-1.5"><Label>Type ARCHIVE to confirm</Label><Input value={archiveText} onChange={e => setArchiveText(e.target.value)} placeholder="ARCHIVE" className="rounded-xl px-3.5 py-3" /></div>
      </ConfirmDialog>
      <ConfirmDialog open={restoreTarget !== null} onOpenChange={open => { if (!open) setRestoreTarget(null); }} title={"Restore " + (restoreTarget?.name ?? "bundle") + "?"} description="This bundle will become live again." confirmLabel={restoreMutation.isPending ? "Restoring…" : "Restore"} confirmDisabled={restoreMutation.isPending} onConfirm={() => restoreTarget && restoreMutation.mutate(restoreTarget._id)} />
      <Dialog open={networkToggleTarget !== null} onOpenChange={open => { if (!open) setNetworkToggleTarget(null); }}>
        <DialogContent className="max-w-[400px] rounded-2xl">
          <DialogHeader><DialogTitle>{networkToggleTarget?.action === "disable" ? "Disable " + networkToggleTarget.label + "?" : "Enable " + networkToggleTarget?.label + "?"}</DialogTitle></DialogHeader>
          <p className="text-sm">{networkToggleTarget?.action === "disable" ? "All bundles for this network will be hidden." : "Bundles for this network will reappear."}</p>
          <DialogFooter>
            <Button variant="outline" className="rounded-full" onClick={() => setNetworkToggleTarget(null)}>Cancel</Button>
            <Button className="rounded-full" disabled={networkToggle.isPending} onClick={() => { if (!networkToggleTarget) return; networkToggle.mutate(networkToggleTarget.action === "disable" ? [...disabledNetworks, networkToggleTarget.id] : disabledNetworks.filter(n => n !== networkToggleTarget.id)); }}>{networkToggle.isPending ? "Saving…" : networkToggleTarget?.action === "disable" ? "Disable" : "Enable"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
            }

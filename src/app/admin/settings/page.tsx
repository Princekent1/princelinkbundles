"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AdminShell } from "@/components/admin/shell";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { PasswordInput } from "@/components/ui/password-input";
import { getMe, changePassword, getFulfillmentSettings, updateFulfillmentSettings } from "@/api";
import { Input } from "@/components/ui/input";
import toast from "react-hot-toast";

function ToggleSwitch({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed ${
        checked ? "bg-[var(--brand-500)]" : "bg-[var(--ink-300)]"
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

export default function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const { data: meData, isLoading } = useQuery({ queryKey: getMe.key, queryFn: getMe.fn });
  const user = meData?.user;

  const { data: fulfillment, isLoading: fulfillmentLoading } = useQuery({
    queryKey: getFulfillmentSettings.key,
    queryFn: getFulfillmentSettings.fn,
  });

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [contactPhone, setContactPhone] = useState("");
  const [whatsappUrl, setWhatsappUrl] = useState("");
  const [signupFeeGhs, setSignupFeeGhs] = useState("");
  const [publicMarkup, setPublicMarkup] = useState("20");
  const [vendorMarkup, setVendorMarkup] = useState("10");
  useEffect(() => {
    if (fulfillment) {
      setContactPhone(fulfillment.contactPhone ?? "");
      setWhatsappUrl(fulfillment.whatsappCommunityUrl ?? "");
      setSignupFeeGhs(String((fulfillment.vendorSignupFeeGhs ?? 0) / 100));
            setPublicMarkup(String((fulfillment as any).publicMarkupPercent ?? 20));
      setVendorMarkup(String((fulfillment as any).vendorMarkupPercent ?? 10));
    }
  }, [fulfillment]);

  const contactDirty =
    contactPhone !== (fulfillment?.contactPhone ?? "") ||
    whatsappUrl !== (fulfillment?.whatsappCommunityUrl ?? "");

  const signupFeeDirty =
    Math.round((parseFloat(signupFeeGhs) || 0) * 100) !== (fulfillment?.vendorSignupFeeGhs ?? 0);

  const { mutate: saveContact, isPending: savingContact } = useMutation({
    mutationFn: () => updateFulfillmentSettings.fn({ contactPhone, whatsappCommunityUrl: whatsappUrl }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: getFulfillmentSettings.key });
      toast.success("Contact settings saved");
    },
    onError: (err: { message: string }) => toast.error(err.message ?? "Failed to save"),
  });

  const { mutate: submitPasswordChange, isPending } = useMutation({
    mutationFn: changePassword.fn,
    onSuccess: () => {
      toast.success("Password updated");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    },
    onError: (err: { message: string }) => toast.error(err.message),
  });

  const { mutate: updateSettings } = useMutation({
    mutationFn: updateFulfillmentSettings.fn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: getFulfillmentSettings.key });
    },
    onError: (err: { message: string }) => toast.error(err.message ?? "Failed to update settings"),
  });

  const { mutate: saveSignupFee, isPending: savingSignupFee } = useMutation({
    mutationFn: () => updateFulfillmentSettings.fn({ vendorSignupFeeGhs: Math.round((parseFloat(signupFeeGhs) || 0) * 100) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: getFulfillmentSettings.key });
      toast.success("Signup fee amount saved");
    },
    onError: (err: { message: string }) => toast.error(err.message ?? "Failed to save"),
  });

    const { mutate: applyPricing, isPending: applyingPricing } = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/v1/admin/bundles/apply-pricing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publicMarkupPercent: parseFloat(publicMarkup), vendorMarkupPercent: parseFloat(vendorMarkup) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message ?? "Failed to apply pricing");
      return data;
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: getFulfillmentSettings.key });
      toast.success(`Prices updated: ${data.updated} bundles, ${data.skipped} skipped`);
    },
    onError: (err: { message: string }) => toast.error(err.message ?? "Failed to apply pricing"),
  });
function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }
    submitPasswordChange({ currentPassword, newPassword });
  }

  return (
    <AdminShell>
      <div className="px-4 py-6 md:px-10 md:py-8 max-w-[600px] mx-auto">
        <div className="mb-6 md:mb-7">
          <h1 className="bh-display text-[28px] tracking-[-0.02em] mb-1">Settings</h1>
          <p className="text-[var(--ink-500)] text-sm m-0">Manage your admin account and fulfillment preferences.</p>
        </div>

        <Card className="p-4 md:p-6 gap-0 rounded-2xl border-[var(--ink-200)] mb-5">
  <div className="font-bold text-[15px] mb-1">Bundle pricing</div>
  <p className="text-[13px] text-[var(--ink-500)] mb-5 mt-1">Markup on provider cost. Apply updates all bundle prices, rounded up to nearest GHS 0.10.</p>
  <div className="flex flex-wrap gap-2.5 items-end">
    <div className="flex-1 min-w-[120px] flex flex-col gap-1.5">
      <Label className="text-[13px] font-semibold">Public markup %</Label>
      <Input type="number" value={publicMarkup} onChange={e => setPublicMarkup(e.target.value)} placeholder="20" />
    </div>
    <div className="flex-1 min-w-[120px] flex flex-col gap-1.5">
      <Label className="text-[13px] font-semibold">Vendor markup %</Label>
      <Input type="number" value={vendorMarkup} onChange={e => setVendorMarkup(e.target.value)} placeholder="10" />
    </div>
    <Button onClick={() => applyPricing()} disabled={applyingPricing || publicMarkup === "" || vendorMarkup === ""} className="rounded-full px-6 py-3.5 h-auto text-sm font-semibold bg-[var(--brand-500)] hover:bg-[var(--brand-600)] shadow-none disabled:opacity-50">
      {applyingPricing ? "Applying…" : "Apply to all bundles"}
    </Button>
  </div>
</Card>
<Card className="p-4 md:p-6 gap-0 rounded-2xl border-[var(--ink-200)] mb-5">
          <div className="flex items-center justify-between mb-1">
            <div className="font-bold text-[15px]">Fulfillment</div>
            <div className="flex flex-wrap items-center gap-2">
  {fulfillment?.jaybartBalance != null && (
    <div className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[var(--ok-bg)] text-[oklch(0.40_0.18_150)]">
      Jaybart: GHS {parseFloat(fulfillment.jaybartBalance).toFixed(2)}
    </div>
  )}
  {fulfillment?.datamartBalance != null && (
    <div className="text-xs font-semibold px-2.5 py-1 rounded-full bg-sky-50 text-sky-700">
      DataMart: GHS {Number(fulfillment.datamartBalance).toFixed(2)}
    </div>
  )}
</div>
          </div>
          <p className="text-[13px] text-[var(--ink-500)] mb-5 mt-1">
            When enabled, data bundles are sent automatically via Jaybart as soon as payment is confirmed — no admin action needed. Bundles without a Jaybart mapping are skipped and stay in the queue.
          </p>
          <div className="mb-5">
              <div className="font-semibold text-sm">Fulfillment provider</div>
                <div className="grid grid-cols-3 gap-2 mt-2">
                    {([["auto", "Automatic"], ["jaybart", "Jaybart"], ["datamart", "DataMart"]] as const).map(([value, label]) => (
                          <button
                                  key={value}
                                          type="button"
                                                  disabled={fulfillmentLoading}
                                                          onClick={() => updateSettings({ fulfillmentProvider: value })}
                                                                  className={"rounded-xl border px-2 py-2.5 text-[13px] font-semibold " + ((fulfillment?.fulfillmentProvider ?? "auto") === value ? "border-emerald-600 bg-emerald-50 text-emerald-700" : "border-[var(--ink-200)] text-[var(--ink-500)]")}
                                                                        >
                                                                                {label}
                                                                                      </button>
                                                                                          ))}
                                                                                            </div>
                                                                                            </div>
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-sm">Auto-send for guests</div>
                <div className="text-xs text-[var(--ink-500)] mt-0.5">
                  Automatically fulfil orders placed by unregistered customers
                </div>
              </div>
              <ToggleSwitch
                checked={fulfillment?.autoSendGuests ?? false}
                disabled={fulfillmentLoading}
                onChange={(v) => updateSettings({ autoSendGuests: v })}
              />
            </div>
            <div className="h-px bg-[var(--ink-100)]" />
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-sm">Auto-send for vendors</div>
                <div className="text-xs text-[var(--ink-500)] mt-0.5">
                  Automatically fulfil orders placed by approved vendor accounts
                </div>
              </div>
              <ToggleSwitch
                checked={fulfillment?.autoSendVendors ?? false}
                disabled={fulfillmentLoading}
                onChange={(v) => updateSettings({ autoSendVendors: v })}
              />
            </div>
          </div>
        </Card>

        <Card className="p-4 md:p-6 gap-0 rounded-2xl border-[var(--ink-200)] mb-5">
          <div className="font-bold text-[15px] mb-1">Payments</div>
          <p className="text-[13px] text-[var(--ink-500)] mb-5 mt-1">
            Choose the payment provider and control how processing fees are handled for guest checkout, vendor wallet top-ups and the vendor signup fee.
          </p>
          <div className="flex flex-col gap-2 mb-5">
            <div className="font-semibold text-sm">Payment provider</div>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Payment provider">
              {([
                { value: "paystack", label: "Paystack", hint: "Redirects to Paystack's checkout" },
                { value: "floatvault", label: "FloatVault", hint: "Redirects to FloatVault's hosted checkout" },
              ] as const).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={(fulfillment?.paymentMode ?? "paystack") === opt.value}
                  disabled={fulfillmentLoading}
                  onClick={() => updateSettings({ paymentMode: opt.value })}
                  className={`rounded-xl border px-3 py-2.5 text-left disabled:opacity-50 ${
                    (fulfillment?.paymentMode ?? "paystack") === opt.value ? "border-[var(--brand-500)] bg-[var(--brand-50)]" : "border-[var(--ink-200)] bg-[var(--ink-100)]"
                  }`}
                >
                  <div className="text-sm font-semibold">{opt.label}</div>
                  <div className="text-xs text-[var(--ink-500)] mt-0.5">{opt.hint}</div>
                </button>
              ))}
            </div>
            {fulfillment?.paymentMode === "floatvault" && (
              <div className="text-xs text-[var(--ink-500)]">
                {fulfillment.floatvaultFeePolicy
                  ? fulfillment.floatvaultFeePolicy.feePayer === "customer"
                    ? "FloatVault adds its fee on top of the amount. Keep \"Pass fees to customers\" off."
                    : "You pay FloatVault's fee out of what you receive. The customer pays the bundle price."
                  : "FloatVault can't be reached with the configured API URL and key."}
              </div>
            )}
          </div>
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-semibold text-sm">Pass Paystack fees to customers</div>
              <div className="text-xs text-[var(--ink-500)] mt-0.5">
                {fulfillment?.paymentMode === "floatvault"
                  ? "Not used with FloatVault: its own fee policy applies"
                  : `Adds a ${((fulfillment?.paystackFeeRateBps ?? 195) / 100).toFixed(2)}% Paystack fee to Paystack payments`}
              </div>
            </div>
            <ToggleSwitch
              checked={fulfillment?.passPaystackFeesToCustomers ?? false}
              disabled={fulfillmentLoading || fulfillment?.paymentMode === "floatvault"}
              onChange={(v) => updateSettings({ passPaystackFeesToCustomers: v })}
            />
          </div>
        </Card>

        <Card className="p-4 md:p-6 gap-0 rounded-2xl border-[var(--ink-200)] mb-5">
          <div className="font-bold text-[15px] mb-1">Vendors</div>
          <p className="text-[13px] text-[var(--ink-500)] mb-5 mt-1">
            Control how vendor accounts are handled when they sign up.
          </p>
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-semibold text-sm">Auto-approve registrations</div>
              <div className="text-xs text-[var(--ink-500)] mt-0.5">
                Newly registered vendor accounts are approved immediately without admin review
              </div>
            </div>
            <ToggleSwitch
              checked={fulfillment?.autoApproveVendors ?? false}
              disabled={fulfillmentLoading}
              onChange={(v) => updateSettings({ autoApproveVendors: v })}
            />
          </div>

          <div className="h-px bg-[var(--ink-100)] my-4" />

          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <div className="font-semibold text-sm">Require signup fee</div>
              <div className="text-xs text-[var(--ink-500)] mt-0.5">
                New vendors must pay a fee via Paystack before their application is reviewed (or auto-approved)
              </div>
            </div>
            <ToggleSwitch
              checked={fulfillment?.requireVendorSignupFee ?? false}
              disabled={fulfillmentLoading}
              onChange={(v) => updateSettings({ requireVendorSignupFee: v })}
            />
          </div>

          {fulfillment?.requireVendorSignupFee && (
            <div className="flex flex-wrap gap-2.5 items-end">
              <div className="flex-1 min-w-[160px] flex flex-col gap-1.5">
                <Label className="text-[13px] font-semibold text-[var(--ink-700)]">Signup fee amount (GHS)</Label>
                <Input
                  type="number"
                  value={signupFeeGhs}
                  onChange={e => setSignupFeeGhs(e.target.value)}
                  placeholder="e.g. 50"
                  className="h-auto rounded-xl border-[var(--ink-200)] bg-[var(--ink-100)] px-3.5 py-3 text-[15px] text-[var(--ink-900)] placeholder:text-[var(--ink-400)]"
                />
              </div>
              <Button
                onClick={() => saveSignupFee()}
                disabled={!signupFeeDirty || savingSignupFee}
                className="rounded-full px-6 py-3.5 h-auto text-sm font-semibold gap-2 bg-[var(--brand-500)] hover:bg-[var(--brand-600)] shadow-none disabled:opacity-50"
              >
                {savingSignupFee ? "Saving…" : "Save"}
              </Button>
            </div>
          )}
        </Card>

        <Card className="p-4 md:p-6 gap-0 rounded-2xl border-[var(--ink-200)] mb-5">
          <div className="font-bold text-[15px] mb-1">Contact & community</div>
          <p className="text-[13px] text-[var(--ink-500)] mb-5 mt-1">
            Shown on the landing page and in the vendor/admin sidebar. Leave blank to hide.
          </p>
          <div className="flex flex-col gap-3.5">
            <div className="flex flex-col gap-1.5">
              <Label className="text-[13px] font-semibold text-[var(--ink-700)]">Contact phone</Label>
              <Input
                value={contactPhone}
                onChange={e => setContactPhone(e.target.value)}
                placeholder="+233 XX XXX XXXX"
                className="h-auto rounded-xl border-[var(--ink-200)] bg-[var(--ink-100)] px-3.5 py-3 text-[15px] text-[var(--ink-900)] placeholder:text-[var(--ink-400)]"
              />
              <p className="text-[12px] text-[var(--ink-500)] m-0">Used as a tel: link on the landing page.</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-[13px] font-semibold text-[var(--ink-700)]">WhatsApp community URL</Label>
              <Input
                value={whatsappUrl}
                onChange={e => setWhatsappUrl(e.target.value)}
                placeholder="https://chat.whatsapp.com/..."
                className="h-auto rounded-xl border-[var(--ink-200)] bg-[var(--ink-100)] px-3.5 py-3 text-[15px] text-[var(--ink-900)] placeholder:text-[var(--ink-400)]"
              />
              <p className="text-[12px] text-[var(--ink-500)] m-0">Shown in the sidebar for admins and vendors.</p>
            </div>
            <Button
              onClick={() => saveContact()}
              disabled={!contactDirty || savingContact}
              className="rounded-full px-6 py-3.5 h-auto text-sm font-semibold self-start gap-2 bg-[var(--brand-500)] hover:bg-[var(--brand-600)] shadow-none disabled:opacity-50"
            >
              {savingContact ? "Saving…" : "Save"}
            </Button>
          </div>
        </Card>

        <Card className="p-4 md:p-6 gap-0 rounded-2xl border-[var(--ink-200)] mb-5">
          <div className="font-bold text-[15px] mb-5">Profile</div>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label className="text-[13px] font-semibold text-[var(--ink-700)]">Name</Label>
              <div className="px-3.5 py-3 rounded-xl bg-[var(--ink-50)] border border-[var(--ink-200)] text-[15px] text-[var(--ink-600)]">
                {isLoading ? <span className="opacity-40">—</span> : (user?.businessName ?? user?.email ?? "—")}
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-[13px] font-semibold text-[var(--ink-700)]">Email</Label>
              <div className="px-3.5 py-3 rounded-xl bg-[var(--ink-50)] border border-[var(--ink-200)] text-[15px] text-[var(--ink-600)]">
                {isLoading ? <span className="opacity-40">—</span> : user?.email}
              </div>
            </div>
          </div>
        </Card>

        <Card className="p-4 md:p-6 gap-0 rounded-2xl border-[var(--ink-200)]">
          <div className="font-bold text-[15px] mb-5">Change password</div>
          <form onSubmit={handlePasswordSubmit} className="flex flex-col gap-3.5">
            <div className="flex flex-col gap-1.5">
              <Label className="text-[13px] font-semibold text-[var(--ink-700)]">Current password</Label>
              <PasswordInput
                value={currentPassword}
                onChange={e => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="h-auto rounded-xl border-[var(--ink-200)] bg-[var(--ink-100)] px-3.5 py-3 text-[15px] text-[var(--ink-900)] placeholder:text-[var(--ink-400)]"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-[13px] font-semibold text-[var(--ink-700)]">New password</Label>
              <PasswordInput
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                placeholder="Min. 8 characters"
                className="h-auto rounded-xl border-[var(--ink-200)] bg-[var(--ink-100)] px-3.5 py-3 text-[15px] text-[var(--ink-900)] placeholder:text-[var(--ink-400)]"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label className="text-[13px] font-semibold text-[var(--ink-700)]">Confirm new password</Label>
              <PasswordInput
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                className="h-auto rounded-xl border-[var(--ink-200)] bg-[var(--ink-100)] px-3.5 py-3 text-[15px] text-[var(--ink-900)] placeholder:text-[var(--ink-400)]"
              />
            </div>
            <Button
              type="submit"
              disabled={isPending || !currentPassword || !newPassword || !confirmPassword}
              className="rounded-full px-6 py-3.5 h-auto text-sm font-semibold self-start gap-2 bg-[var(--brand-500)] hover:bg-[var(--brand-600)] shadow-none disabled:opacity-50"
            >
              {isPending ? "Updating…" : "Update password"}
            </Button>
          </form>
        </Card>
      </div>
    </AdminShell>
  );
}

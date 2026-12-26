"use client";

import * as React from "react";
import { Settings, Plus, Trash2, Upload, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/confirm-dialog";
import {
  getSettingsBundle,
  updateCompanySettings,
  uploadSignatureImage,
} from "@/actions/settings";
import { addServiceType, deleteServiceType } from "@/actions/service-types";
import type { CompanySettings, ServiceType } from "@/lib/types";

export function SettingsDialog() {
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [confirmSaveOpen, setConfirmSaveOpen] = React.useState(false);

  const [settings, setSettings] = React.useState<CompanySettings | null>(null);
  const [serviceTypes, setServiceTypes] = React.useState<ServiceType[]>([]);
  const [cleanUpSignature, setCleanUpSignature] = React.useState(true);
  const [uploadingSignature, setUploadingSignature] = React.useState(false);
  const [signatureDataUri, setSignatureDataUri] = React.useState<string | null>(
    null
  );
  const [newServiceType, setNewServiceType] = React.useState("");
  const [deletingSt, setDeletingSt] = React.useState<ServiceType | null>(null);
  const [reminderNumbersText, setReminderNumbersText] = React.useState("");

  React.useEffect(() => {
    if (!open) return;
    setLoading(true);
    getSettingsBundle()
      .then((res) => {
        if (!res.ok || !res.data) {
          toast.error(!res.ok ? res.error : "Failed to load settings");
          return;
        }
        setSettings(res.data.settings);
        setServiceTypes(res.data.serviceTypes);
        setSignatureDataUri(res.data.signatureDataUri);
        setReminderNumbersText(
          (res.data.settings.reminder_whatsapp_numbers ?? []).join(", ")
        );
      })
      .finally(() => setLoading(false));
  }, [open]);

  const handleSignatureUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file || !settings) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("cleanUp", String(cleanUpSignature));
    setUploadingSignature(true);
    try {
      const res = await uploadSignatureImage(fd);
      if (!res.ok || !res.data) {
        toast.error(!res.ok ? res.error : "Upload failed");
        return;
      }
      setSettings({ ...settings, signature_path: res.data.path });
      setSignatureDataUri(res.data.dataUri);
      toast.success(
        res.data.cleaned
          ? "Signature uploaded: background removed and cropped"
          : "Signature uploaded"
      );
    } finally {
      setUploadingSignature(false);
      input.value = ""; // allow re-uploading the same file
    }
  };

  const handleSaveSettings = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const numbers = reminderNumbersText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await updateCompanySettings({
        ...settings,
        reminder_whatsapp_numbers: numbers,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Company settings saved");
      setConfirmSaveOpen(false);
      setOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleAddSt = async () => {
    if (!newServiceType.trim()) return;
    const res = await addServiceType(newServiceType);
    if (!res.ok || !res.data) {
      toast.error(!res.ok ? res.error : "Failed to add");
      return;
    }
    setServiceTypes((prev) => [...prev, res.data!]);
    setNewServiceType("");
    toast.success(`Added "${res.data.name}"`);
  };

  const handleDeleteSt = async () => {
    if (!deletingSt) return;
    const res = await deleteServiceType(deletingSt.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setServiceTypes((prev) => prev.filter((s) => s.id !== deletingSt.id));
    toast.success(`Deleted "${deletingSt.name}"`);
    setDeletingSt(null);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Settings" title="Settings">
            <Settings className="h-4 w-4" />
          </Button>
        </DialogTrigger>
        {/* Fixed header + footer, scrolling body. `sm:` prefix needed: DialogContent defaults to sm:max-w-sm. */}
        <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
          <DialogHeader className="border-b px-4 py-3 pr-12 sm:px-6">
            <DialogTitle>Company Settings</DialogTitle>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          {loading || !settings ? (
            <div className="space-y-3 py-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
          ) : (
            <Tabs defaultValue="company" className="w-full">
              {/* 2×2 on phones, one row from sm up */}
              <TabsList className="grid w-full grid-cols-2 gap-1 group-data-horizontal/tabs:h-auto sm:grid-cols-4">
                <TabsTrigger value="company" className="h-8">Company</TabsTrigger>
                <TabsTrigger value="bank" className="h-8">Bank &amp; Terms</TabsTrigger>
                <TabsTrigger value="branding" className="h-8">Signatory</TabsTrigger>
                <TabsTrigger value="reminders" className="h-8">Reminders</TabsTrigger>
              </TabsList>

              <TabsContent value="company" className="space-y-3 pt-3 text-sm">
                <div className="space-y-1">
                  <Label>Company Name</Label>
                  <Input
                    value={settings.company_name}
                    onChange={(e) =>
                      setSettings({ ...settings, company_name: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Address Lines (one per line)</Label>
                  {settings.address_lines.map((line, i) => (
                    <Input
                      key={i}
                      value={line}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          address_lines: settings.address_lines.map((l, idx) =>
                            idx === i ? e.target.value : l
                          ),
                        })
                      }
                      className="mb-1.5"
                    />
                  ))}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Phone</Label>
                    <Input
                      value={settings.phone ?? ""}
                      onChange={(e) =>
                        setSettings({ ...settings, phone: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Email</Label>
                    <Input
                      value={settings.email ?? ""}
                      onChange={(e) =>
                        setSettings({ ...settings, email: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>GSTIN</Label>
                    <Input
                      value={settings.gstin}
                      onChange={(e) =>
                        setSettings({ ...settings, gstin: e.target.value })
                      }
                      className="uppercase font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>PAN</Label>
                    <Input
                      value={settings.pan ?? ""}
                      onChange={(e) =>
                        setSettings({ ...settings, pan: e.target.value })
                      }
                      className="uppercase font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>State Code (2 digits)</Label>
                    <Input
                      value={settings.state_code}
                      maxLength={2}
                      onChange={(e) =>
                        setSettings({ ...settings, state_code: e.target.value })
                      }
                      className="font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>MAGIEC Code</Label>
                    <Input
                      value={settings.magiec_code}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          magiec_code: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="bank" className="space-y-4 pt-3 text-sm">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Account Name</Label>
                    <Input
                      value={settings.bank_details.name}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          bank_details: {
                            ...settings.bank_details,
                            name: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Bank &amp; Branch</Label>
                    <Input
                      value={settings.bank_details.bank}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          bank_details: {
                            ...settings.bank_details,
                            bank: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Account Number</Label>
                    <Input
                      value={settings.bank_details.account_no}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          bank_details: {
                            ...settings.bank_details,
                            account_no: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>IFSC</Label>
                    <Input
                      value={settings.bank_details.ifsc}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          bank_details: {
                            ...settings.bank_details,
                            ifsc: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Default Terms &amp; Conditions</Label>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setSettings({
                          ...settings,
                          terms: [...settings.terms, ""],
                        })
                      }
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" /> Add
                    </Button>
                  </div>
                  {settings.terms.map((t, idx) => (
                    <div key={idx} className="flex items-start gap-1.5">
                      {/* Textarea grows with the text so long terms are fully visible */}
                      <Textarea
                        rows={1}
                        className="min-h-9 resize-none py-1.5"
                        value={t}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            terms: settings.terms.map((item, i) =>
                              i === idx ? e.target.value : item
                            ),
                          })
                        }
                      />
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={settings.terms.length <= 1}
                        onClick={() =>
                          setSettings({
                            ...settings,
                            terms: settings.terms.filter((_, i) => i !== idx),
                          })
                        }
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="branding" className="space-y-4 pt-3 text-sm">
                <div className="space-y-1">
                  <Label>Authorised Signatory Phone</Label>
                  <Input
                    value={settings.signatory_phone ?? ""}
                    placeholder="Enter phone"
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        signatory_phone: e.target.value,
                      })
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label>Signature Image</Label>
                  <p className="text-xs text-muted-foreground">
                    A phone photo of the signature on white paper works. It is cleaned up automatically.
                  </p>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="clean-signature"
                      checked={cleanUpSignature}
                      onCheckedChange={(v) => setCleanUpSignature(v === true)}
                    />
                    <Label htmlFor="clean-signature" className="text-xs font-normal">
                      Remove background &amp; crop (turn off for an already-clean PNG)
                    </Label>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <label
                      className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium hover:bg-accent ${uploadingSignature ? "pointer-events-none opacity-60" : "cursor-pointer"}`}
                    >
                      {uploadingSignature ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      {uploadingSignature ? "Processing..." : "Upload Signature"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        disabled={uploadingSignature}
                        onChange={handleSignatureUpload}
                      />
                    </label>
                    {signatureDataUri ? (
                      // Checkerboard shows which parts are transparent
                      <div className="rounded-md border bg-white bg-[repeating-conic-gradient(#e5e7eb_0_25%,#fff_0_50%)] bg-[length:12px_12px] p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={signatureDataUri}
                          alt="Signature preview"
                          className="h-12 w-auto object-contain"
                        />
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        No signature uploaded yet
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-2 border-t pt-3">
                  <Label>Service Types</Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="New service type..."
                      value={newServiceType}
                      onChange={(e) => setNewServiceType(e.target.value)}
                    />
                    <Button type="button" variant="outline" onClick={handleAddSt}>
                      Add
                    </Button>
                  </div>
                  <div className="space-y-1 max-h-36 overflow-y-auto">
                    {serviceTypes.map((st) => (
                      <div
                        key={st.id}
                        className="flex items-center justify-between rounded-md border px-2.5 py-1.5 text-xs"
                      >
                        <span>
                          {st.name}{" "}
                          {st.is_system && (
                            <span className="text-muted-foreground">
                              (system)
                            </span>
                          )}
                        </span>
                        {!st.is_system && (
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-6 w-6"
                            onClick={() => setDeletingSt(st)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="reminders" className="space-y-4 pt-3 text-sm">
                <div className="space-y-1.5">
                  <Label>Admin / Owner WhatsApp Numbers (comma-separated)</Label>
                  <Input
                    placeholder="Separate numbers with commas"
                    value={reminderNumbersText}
                    onChange={(e) => setReminderNumbersText(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    15-day service due reminders are sent to these numbers via
                    WhatsApp.
                  </p>
                </div>

                <div className="flex items-center justify-between rounded-md border p-3">
                  <div>
                    <Label htmlFor="remind_cust">
                      Also remind customer on WhatsApp
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      When enabled, 15-day reminders are also sent to the
                      customer&apos;s contact number.
                    </p>
                  </div>
                  <Switch
                    id="remind_cust"
                    checked={settings.remind_customer_on_whatsapp}
                    onCheckedChange={(val) =>
                      setSettings({
                        ...settings,
                        remind_customer_on_whatsapp: val,
                      })
                    }
                  />
                </div>
              </TabsContent>
            </Tabs>
          )}
          </div>

          <DialogFooter className="m-0 px-4 py-3 sm:px-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Close
            </Button>
            <Button
              type="button"
              disabled={loading || !settings}
              onClick={() => setConfirmSaveOpen(true)}
            >
              Save Settings
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmSaveOpen}
        onOpenChange={setConfirmSaveOpen}
        title="Save company settings?"
        description="New quotations will use these updated defaults."
        confirmLabel="Save"
        loading={saving}
        onConfirm={handleSaveSettings}
      />

      <ConfirmDialog
        open={Boolean(deletingSt)}
        onOpenChange={(o) => !o && setDeletingSt(null)}
        title={`Delete service type "${deletingSt?.name ?? ""}"?`}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDeleteSt}
      />
    </>
  );
}

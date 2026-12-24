"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Search,
  Check,
  ChevronsUpDown,
  X,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Kbd } from "@/components/ui/kbd";
import { focusSelector } from "@/lib/shortcuts";
import { computeQuotationTotals, inferTaxMode, type TaxMode } from "@/lib/gst";
import { amountInWords } from "@/lib/amount-in-words";
import { formatINR, formatNumberIN } from "@/lib/format";
import { todayIST } from "@/lib/fy";
import {
  getCustomerByEngineNo,
  getProductByMaterialNo,
  saveQuotation,
  searchCustomersForQuotation,
  searchProductsForQuotation,
} from "@/actions/quotations";
import { addServiceType, deleteServiceType } from "@/actions/service-types";
import type {
  BankDetails,
  CompanySettings,
  Customer,
  Product,
  Quotation,
  QuotationItem,
  ServiceType,
} from "@/lib/types";

interface DraftItem {
  key: string;
  product_id: string | null;
  material_no: string;
  description: string;
  hsn: string;
  qty: number;
  gst_rate: number;
  rate: number;
  rate_includes_gst: boolean;
}

function makeEmptyItem(): DraftItem {
  return {
    key: crypto.randomUUID(),
    product_id: null,
    material_no: "",
    description: "",
    hsn: "",
    qty: 1,
    gst_rate: 18,
    rate: 0,
    rate_includes_gst: true,
  };
}

interface QuotationFormProps {
  settings: CompanySettings;
  serviceTypes: ServiceType[];
  initialCustomers: Customer[];
  initialProducts: Product[];
  prefillCustomer?: Customer | null;
  existingQuotation?: Quotation | null;
  existingItems?: QuotationItem[];
}

export function QuotationForm({
  settings,
  serviceTypes: initialServiceTypes,
  initialCustomers,
  initialProducts,
  prefillCustomer,
  existingQuotation,
  existingItems,
}: QuotationFormProps) {
  const router = useRouter();
  const isEdit = Boolean(existingQuotation);

  const [serviceTypes, setServiceTypes] =
    React.useState<ServiceType[]>(initialServiceTypes);
  const [stOpen, setStOpen] = React.useState(false);
  const [newStName, setNewStName] = React.useState("");
  const [deletingSt, setDeletingSt] = React.useState<ServiceType | null>(null);

  const [qtnDate, setQtnDate] = React.useState(
    existingQuotation?.qtn_date ?? todayIST()
  );
  const [serviceType, setServiceType] = React.useState(
    existingQuotation?.service_type ??
      initialServiceTypes[0]?.name ??
      "OIL SERVICE"
  );

  // Customer & snapshot
  const [customerId, setCustomerId] = React.useState<string | null>(
    existingQuotation?.customer_id ?? prefillCustomer?.id ?? null
  );
  const [engineSerialNo, setEngineSerialNo] = React.useState(
    existingQuotation?.customer_snapshot.engine_serial_no ??
      prefillCustomer?.engine_serial_no ??
      ""
  );
  const [engineModel, setEngineModel] = React.useState(
    existingQuotation?.customer_snapshot.engine_model ??
      prefillCustomer?.engine_model ??
      ""
  );
  const [siteId, setSiteId] = React.useState(
    existingQuotation?.site_id ?? prefillCustomer?.engine_serial_no ?? ""
  );
  const [siteLocation, setSiteLocation] = React.useState(
    existingQuotation?.customer_snapshot.site_location ??
      prefillCustomer?.site_location ??
      ""
  );
  const [billName, setBillName] = React.useState(
    existingQuotation?.customer_snapshot.name ?? prefillCustomer?.name ?? ""
  );
  const [billAddress, setBillAddress] = React.useState(
    existingQuotation?.customer_snapshot.address ??
      prefillCustomer?.address ??
      ""
  );
  const [billGstin, setBillGstin] = React.useState(
    existingQuotation?.customer_snapshot.gstin ?? prefillCustomer?.gstin ?? ""
  );
  const [contactNumber, setContactNumber] = React.useState(
    existingQuotation?.customer_snapshot.contact_number ??
      prefillCustomer?.contact_number ??
      ""
  );
  const [contactEmail, setContactEmail] = React.useState(
    existingQuotation?.customer_snapshot.email ?? prefillCustomer?.email ?? ""
  );

  const [serviceDateFrom, setServiceDateFrom] = React.useState(
    existingQuotation?.service_date_from ?? ""
  );
  const [serviceDateTo, setServiceDateTo] = React.useState(
    existingQuotation?.service_date_to ?? ""
  );
  const [placeOfSupply, setPlaceOfSupply] = React.useState(
    existingQuotation?.place_of_supply ??
      (prefillCustomer?.site_location
        ? `SITE: ${prefillCustomer.site_location}`
        : "")
  );
  const [reverseCharge, setReverseCharge] = React.useState(
    existingQuotation?.reverse_charge ?? false
  );
  const [taxOverride, setTaxOverride] = React.useState<TaxMode | null>(
    existingQuotation ? existingQuotation.tax_mode : null
  );

  // Items
  const [items, setItems] = React.useState<DraftItem[]>(() => {
    if (existingItems && existingItems.length > 0) {
      return existingItems.map((it) => ({
        key: it.id,
        product_id: it.product_id,
        material_no: it.material_no ?? "",
        description: it.description,
        hsn: it.hsn ?? "",
        qty: Number(it.qty),
        gst_rate: Number(it.gst_rate),
        rate: Number(it.rate),
        rate_includes_gst: it.rate_includes_gst,
      }));
    }
    return [makeEmptyItem()];
  });

  // Footer
  const [bankDetails, setBankDetails] = React.useState<BankDetails>(
    existingQuotation?.bank_details ?? settings.bank_details
  );
  const [terms, setTerms] = React.useState<string[]>(
    existingQuotation?.terms ?? settings.terms
  );
  const [signatoryPhone, setSignatoryPhone] = React.useState(
    existingQuotation?.signatory_phone ?? settings.signatory_phone ?? ""
  );

  // Lookups
  const [custOpen, setCustOpen] = React.useState(false);
  const [custQuery, setCustQuery] = React.useState("");
  const [custResults, setCustResults] =
    React.useState<Customer[]>(initialCustomers);
  const [engineSuggestOpen, setEngineSuggestOpen] = React.useState(false);
  const [engineSuggestions, setEngineSuggestions] = React.useState<Customer[]>(
    []
  );

  const [activeProductRow, setActiveProductRow] = React.useState<string | null>(
    null
  );
  const [prodQuery, setProdQuery] = React.useState("");
  const [prodResults, setProdResults] =
    React.useState<Product[]>(initialProducts);

  const [saving, setSaving] = React.useState(false);
  const [confirmEditOpen, setConfirmEditOpen] = React.useState(false);

  // Keyboard flow
  const formRef = React.useRef<HTMLFormElement>(null);
  const engineInputRef = React.useRef<HTMLInputElement>(null);
  /** CSS selector to focus after the next render (e.g. a row that was just added). */
  const [pendingFocus, setPendingFocus] = React.useState<string | null>(null);
  /** Engine no. whose customer is currently filled in, so blur doesn't refetch. */
  const lastEngineLookup = React.useRef<string>(
    (existingQuotation?.customer_snapshot.engine_serial_no ??
      prefillCustomer?.engine_serial_no ??
      "").toUpperCase()
  );

  React.useEffect(() => {
    if (!pendingFocus) return;
    focusSelector(pendingFocus);
    setPendingFocus(null);
  }, [pendingFocus, items]);

  React.useEffect(() => {
    const t = setTimeout(() => {
      searchCustomersForQuotation(custQuery).then(setCustResults);
    }, 200);
    return () => clearTimeout(t);
  }, [custQuery]);

  React.useEffect(() => {
    const q = engineSerialNo.trim();
    if (!q || q.toUpperCase() === lastEngineLookup.current) {
      setEngineSuggestions([]);
      setEngineSuggestOpen(false);
      return;
    }
    const t = setTimeout(() => {
      searchCustomersForQuotation(q).then((results) => {
        setEngineSuggestions(results);
        setEngineSuggestOpen(results.length > 0);
      });
    }, 200);
    return () => clearTimeout(t);
  }, [engineSerialNo]);

  React.useEffect(() => {
    const t = setTimeout(() => {
      searchProductsForQuotation(prodQuery).then(setProdResults);
    }, 200);
    return () => clearTimeout(t);
  }, [prodQuery]);

  const taxInference = React.useMemo(
    () =>
      inferTaxMode({
        companyStateCode: settings.state_code,
        customerGstin: billGstin,
        placeOfSupply,
        override: taxOverride,
      }),
    [settings.state_code, billGstin, placeOfSupply, taxOverride]
  );

  const { lines: computedLines, totals } = React.useMemo(
    () => computeQuotationTotals(items, taxInference.taxMode),
    [items, taxInference.taxMode]
  );

  const words = React.useMemo(
    () => amountInWords(totals.grand_total),
    [totals.grand_total]
  );

  const selectCustomer = (c: Customer) => {
    lastEngineLookup.current = c.engine_serial_no.toUpperCase();
    setCustomerId(c.id);
    setEngineSerialNo(c.engine_serial_no);
    setEngineModel(c.engine_model ?? "");
    setSiteId(c.engine_serial_no);
    setSiteLocation(c.site_location ?? "");
    setBillName(c.name);
    setBillAddress(c.address ?? "");
    setBillGstin(c.gstin ?? "");
    setContactNumber(c.contact_number ?? "");
    setContactEmail(c.email ?? "");
    setPlaceOfSupply(c.site_location ? `SITE: ${c.site_location}` : "");
    setTaxOverride(null);
    setCustOpen(false);
    setEngineSuggestOpen(false);
    setEngineSuggestions([]);
  };

  const selectProductForRow = (rowKey: string, p: Product) => {
    setItems((prev) =>
      prev.map((row) =>
        row.key === rowKey
          ? {
              ...row,
              product_id: p.id,
              material_no: p.material_no,
              description: p.description,
              hsn: p.hsn ?? "",
              gst_rate: Number(p.gst_rate),
              rate: Number(p.rate),
              rate_includes_gst: p.rate_includes_gst,
            }
          : row
      )
    );
    setActiveProductRow(null);
  };

  const materialSel = (key: string) => `[data-material-key="${key}"]`;
  const qtySel = (key: string) => `[data-qty-key="${key}"]`;

  /** Append an empty line item and put the cursor in its Material No. */
  const addRowAndFocus = () => {
    const row = makeEmptyItem();
    setItems((prev) => [...prev, row]);
    setPendingFocus(materialSel(row.key));
  };

  /**
   * Type-to-fill: exact engine serial lookup. `announce` shows a toast when
   * nothing matches (Enter), but stays quiet on blur.
   */
  const lookupEngine = async (announce: boolean): Promise<boolean> => {
    const value = engineSerialNo.trim();
    if (!value) return false;
    if (value.toUpperCase() === lastEngineLookup.current) return true;
    const c = await getCustomerByEngineNo(value);
    if (c) {
      lastEngineLookup.current = c.engine_serial_no.toUpperCase();
      selectCustomer(c);
      toast.success(`Filled details for ${c.name}`);
      return true;
    }
    if (announce) {
      toast.info(`No customer with engine no. ${value}. Fill details manually or use Lookup.`);
    }
    return false;
  };

  /** Type-to-fill: exact material no. lookup; falls back to the search popover. */
  const lookupMaterial = async (rowKey: string, value: string): Promise<boolean> => {
    const q = value.trim();
    if (!q) return false;
    const p = await getProductByMaterialNo(q);
    if (p) {
      selectProductForRow(rowKey, p);
      return true;
    }
    setProdQuery(q);
    setActiveProductRow(rowKey);
    return false;
  };

  // Form-level shortcuts: Ctrl+E engine no., Ctrl+I add item, Ctrl+Enter / Ctrl+S save.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod || e.altKey || e.shiftKey) return;
      const key = e.key.toLowerCase();
      if (key === "e") {
        e.preventDefault();
        engineInputRef.current?.focus();
        engineInputRef.current?.select();
      } else if (key === "i") {
        e.preventDefault();
        addRowAndFocus();
      } else if (key === "enter" || key === "s") {
        e.preventDefault();
        if (!saving) formRef.current?.requestSubmit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /** Stop Enter in a plain input from submitting the whole quotation by accident. */
  const blockImplicitSubmit = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if (
      e.key === "Enter" &&
      !e.ctrlKey &&
      !e.metaKey &&
      e.target instanceof HTMLInputElement
    ) {
      e.preventDefault();
    }
  };

  const updateRow = (key: string, patch: Partial<DraftItem>) => {
    setItems((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row))
    );
  };

  const moveRow = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    setItems(copy);
  };

  const handleAddServiceType = async () => {
    if (!newStName.trim()) return;
    const res = await addServiceType(newStName);
    if (!res.ok || !res.data) {
      toast.error(!res.ok ? res.error : "Failed to add service type");
      return;
    }
    setServiceTypes((prev) => [...prev, res.data!]);
    setServiceType(res.data.name);
    setNewStName("");
    setStOpen(false);
    toast.success(`Added "${res.data.name}"`);
  };

  const handleDeleteServiceType = async () => {
    if (!deletingSt) return;
    const res = await deleteServiceType(deletingSt.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    setServiceTypes((prev) => prev.filter((s) => s.id !== deletingSt.id));
    if (serviceType === deletingSt.name) {
      setServiceType("OIL SERVICE");
    }
    toast.success(`Deleted "${deletingSt.name}"`);
    setDeletingSt(null);
  };

  const executeSave = async () => {
    setSaving(true);
    try {
      const res = await saveQuotation({
        id: existingQuotation?.id ?? null,
        qtn_date: qtnDate,
        customer_id: customerId,
        customer_snapshot: {
          name: billName,
          address: billAddress || null,
          gstin: billGstin || null,
          engine_serial_no: engineSerialNo,
          engine_model: engineModel || null,
          site_location: siteLocation || null,
          contact_number: contactNumber || null,
          email: contactEmail || null,
        },
        service_type: serviceType,
        site_id: siteId || engineSerialNo,
        service_date_from: serviceDateFrom || null,
        service_date_to: serviceDateTo || null,
        place_of_supply: placeOfSupply || null,
        reverse_charge: reverseCharge,
        tax_mode: taxInference.taxMode,
        bank_details: bankDetails,
        terms: terms.filter((t) => t.trim().length > 0),
        signatory_phone: signatoryPhone || null,
        items: items.map((it) => ({
          product_id: it.product_id,
          material_no: it.material_no || null,
          description: it.description,
          hsn: it.hsn || null,
          qty: Number(it.qty) || 0,
          gst_rate: Number(it.gst_rate) || 0,
          rate: Number(it.rate) || 0,
          rate_includes_gst: it.rate_includes_gst,
        })),
      });

      if (!res.ok || !res.data) {
        toast.error(!res.ok ? res.error : "Failed to save quotation");
        return;
      }

      toast.success(isEdit ? "Quotation updated" : "Quotation created");
      setConfirmEditOpen(false);
      router.push(`/quotations/${res.data.id}`);
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isEdit) {
      setConfirmEditOpen(true);
    } else {
      void executeSave();
    }
  };

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      onKeyDown={blockImplicitSubmit}
      className="space-y-6"
    >
      {/* Letterhead preview */}
      <Card>
        <CardContent className="pt-6 text-center space-y-1">
          <p className="text-base font-bold tracking-wide">
            {settings.company_name}
          </p>
          {settings.address_lines.map((line, i) => (
            <p key={i} className="text-xs text-muted-foreground">
              {line}
            </p>
          ))}
          <p className="text-xs text-muted-foreground">
            PH: {settings.phone} &nbsp; {settings.email}
          </p>
          <p className="text-xs font-medium">
            GSTIN - {settings.gstin} &nbsp;&nbsp; PAN - {settings.pan}
          </p>
          <div className="pt-1">
            <Badge variant="outline">QUOTATION</Badge>
          </div>
        </CardContent>
      </Card>

      {/* Top meta bands */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Left: Engine & Service */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Engine &amp; Service</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>MAGIEC Code</Label>
                <Input value={settings.magiec_code} disabled />
              </div>

              <div className="space-y-1">
                <Label>Service Type *</Label>
                <Popover open={stOpen} onOpenChange={setStOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full justify-between font-normal"
                    >
                      <span className="truncate">{serviceType}</span>
                      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-72 p-2" align="start">
                    <div className="space-y-1 max-h-52 overflow-y-auto">
                      {serviceTypes.map((st) => (
                        <div
                          key={st.id}
                          className="flex items-center justify-between rounded-sm px-2 py-1.5 text-sm hover:bg-accent cursor-pointer"
                          onClick={() => {
                            setServiceType(st.name);
                            setStOpen(false);
                          }}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <Check
                              className={`h-3.5 w-3.5 ${
                                serviceType === st.name
                                  ? "opacity-100"
                                  : "opacity-0"
                              }`}
                            />
                            <span className="truncate">{st.name}</span>
                          </div>
                          {!st.is_system && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 shrink-0"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeletingSt(st);
                              }}
                            >
                              <X className="h-3 w-3 text-destructive" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="mt-2 flex items-center gap-1 border-t pt-2">
                      <Input
                        placeholder="Add custom type..."
                        value={newStName}
                        onChange={(e) => setNewStName(e.target.value)}
                        className="h-8 text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        className="h-8"
                        onClick={handleAddServiceType}
                      >
                        Add
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="flex items-center justify-between">
                <span>Engine Serial No. *</span>
                <Kbd>Ctrl+E</Kbd>
              </Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    ref={engineInputRef}
                    placeholder="Type engine serial no. to search..."
                    value={engineSerialNo}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEngineSerialNo(val);
                      if (!val.trim()) {
                        setEngineSuggestions([]);
                        setEngineSuggestOpen(false);
                      }
                    }}
                    onFocus={() => {
                      if (
                        engineSerialNo.trim() &&
                        engineSerialNo.trim().toUpperCase() !==
                          lastEngineLookup.current &&
                        engineSuggestions.length > 0
                      ) {
                        setEngineSuggestOpen(true);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        setEngineSuggestOpen(false);
                        return;
                      }
                      if (e.key !== "Enter" || e.ctrlKey || e.metaKey) return;
                      e.preventDefault();
                      setEngineSuggestOpen(false);
                      void lookupEngine(true).then((found) => {
                        if (found && items[0]) setPendingFocus(materialSel(items[0].key));
                      });
                    }}
                    onBlur={() => {
                      setEngineSuggestOpen(false);
                      void lookupEngine(false);
                    }}
                    className="font-mono"
                    required
                  />
                  {engineSuggestOpen && engineSuggestions.length > 0 && (
                    <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-60 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
                      {engineSuggestions.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            selectCustomer(c);
                          }}
                          className="flex w-full flex-col items-start rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                        >
                          <span className="font-mono text-xs font-medium">
                            {c.engine_serial_no}
                          </span>
                          <span className="w-full truncate text-xs text-muted-foreground">
                            {c.name}
                            {c.site_location ? ` · ${c.site_location}` : ""}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <Popover open={custOpen} onOpenChange={setCustOpen}>
                  <PopoverTrigger asChild>
                    <Button type="button" variant="outline" className="shrink-0">
                      <Search className="mr-1.5 h-4 w-4" /> Lookup
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-80 p-0" align="end">
                    <Command shouldFilter={false}>
                      <CommandInput
                        placeholder="Search engine no or customer..."
                        value={custQuery}
                        onValueChange={setCustQuery}
                      />
                      <CommandList>
                        <CommandEmpty>No customers found.</CommandEmpty>
                        <CommandGroup>
                          {custResults.map((c) => (
                            <CommandItem
                              key={c.id}
                              value={c.id}
                              onSelect={() => selectCustomer(c)}
                            >
                              <div className="flex flex-col">
                                <span className="font-mono text-xs font-medium">
                                  {c.engine_serial_no}
                                </span>
                                <span className="text-xs text-muted-foreground truncate">
                                  {c.name}
                                </span>
                              </div>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>Model</Label>
                <Input
                  value={engineModel}
                  onChange={(e) => setEngineModel(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Site ID</Label>
                <Input
                  value={siteId}
                  onChange={(e) => setSiteId(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Site Location</Label>
                <Input
                  value={siteLocation}
                  onChange={(e) => {
                    setSiteLocation(e.target.value);
                    if (!placeOfSupply || placeOfSupply.startsWith("SITE:")) {
                      setPlaceOfSupply(
                        e.target.value ? `SITE: ${e.target.value}` : ""
                      );
                    }
                  }}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right: Quotation Meta */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Quotation Metadata</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>QTN No.</Label>
                <Input
                  value={existingQuotation?.qtn_no ?? "Assigned on save"}
                  disabled
                  className="font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label>Date *</Label>
                <Input
                  type="date"
                  value={qtnDate}
                  onChange={(e) => setQtnDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Service Date From</Label>
                <Input
                  type="date"
                  value={serviceDateFrom}
                  onChange={(e) => setServiceDateFrom(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Service Date To</Label>
                <Input
                  type="date"
                  value={serviceDateTo}
                  min={serviceDateFrom || undefined}
                  onChange={(e) => setServiceDateTo(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Place of Supply</Label>
              <Input
                placeholder="SITE: BELTHANGADY"
                value={placeOfSupply}
                onChange={(e) => setPlaceOfSupply(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-2.5">
              <div className="flex items-center gap-2">
                <Switch
                  id="reverse_charge"
                  checked={reverseCharge}
                  onCheckedChange={setReverseCharge}
                />
                <Label htmlFor="reverse_charge" className="text-xs">
                  Reverse Charge ({reverseCharge ? "YES" : "NO"})
                </Label>
              </div>

              <div className="flex items-center gap-2">
                <Label className="text-xs">Tax Mode:</Label>
                <Button
                  type="button"
                  size="sm"
                  variant={
                    taxInference.taxMode === "intra" ? "default" : "outline"
                  }
                  className="h-7 text-xs"
                  onClick={() => setTaxOverride("intra")}
                >
                  CGST+SGST
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={
                    taxInference.taxMode === "inter" ? "default" : "outline"
                  }
                  className="h-7 text-xs"
                  onClick={() => setTaxOverride("inter")}
                >
                  IGST
                </Button>
                {taxOverride && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs"
                    onClick={() => setTaxOverride(null)}
                  >
                    Auto
                  </Button>
                )}
              </div>
            </div>

            {taxInference.assumedIntra && (
              <p className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400">
                <Info className="h-3.5 w-3.5 shrink-0" />
                {taxInference.reason}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bill to Party */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm">Bill to Party</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-sm">
          <div className="space-y-1">
            <Label>Party Name *</Label>
            <Input
              value={billName}
              onChange={(e) => setBillName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1">
            <Label>GSTIN</Label>
            <Input
              value={billGstin}
              onChange={(e) => setBillGstin(e.target.value.toUpperCase())}
              className="uppercase font-mono"
            />
          </div>
          <div className="space-y-1">
            <Label>Contact Phone / Email</Label>
            <div className="flex gap-2">
              <Input
                placeholder="+91..."
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
              />
              <Input
                placeholder="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1 sm:col-span-3">
            <Label>Address</Label>
            <Textarea
              rows={2}
              value={billAddress}
              onChange={(e) => setBillAddress(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Items Grid */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-sm">Line Items</CardTitle>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={addRowAndFocus}
          >
            <Plus className="mr-1.5 h-4 w-4" /> Add Item
            <Kbd className="ml-2">Ctrl+I</Kbd>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead className="min-w-[160px]">Material No</TableHead>
                  <TableHead className="min-w-[220px]">Description *</TableHead>
                  <TableHead className="w-24">HSN</TableHead>
                  <TableHead className="w-20">Qty</TableHead>
                  <TableHead className="w-20">GST%</TableHead>
                  <TableHead className="w-28">Rate</TableHead>
                  <TableHead className="w-20">Incl.</TableHead>
                  <TableHead className="text-right w-24">Taxable</TableHead>
                  <TableHead className="text-right w-24">Tax</TableHead>
                  <TableHead className="w-24 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item, idx) => {
                  const calc = computedLines[idx];
                  const rowTax =
                    taxInference.taxMode === "intra"
                      ? (calc?.cgst_amount ?? 0) + (calc?.sgst_amount ?? 0)
                      : calc?.igst_amount ?? 0;

                  return (
                    <TableRow key={item.key}>
                      <TableCell className="text-xs text-muted-foreground">
                        {idx + 1}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Input
                            data-material-key={item.key}
                            value={item.material_no}
                            placeholder="Type + Enter"
                            onChange={(e) =>
                              // Editing the code unlinks the product until it is looked up again.
                              updateRow(item.key, {
                                material_no: e.target.value,
                                product_id: null,
                              })
                            }
                            onKeyDown={(e) => {
                              if (e.key !== "Enter" || e.ctrlKey || e.metaKey) return;
                              e.preventDefault();
                              const value = e.currentTarget.value;
                              if (!value.trim()) {
                                setPendingFocus(`[data-description-key="${item.key}"]`);
                                return;
                              }
                              void lookupMaterial(item.key, value).then((found) => {
                                if (found) setPendingFocus(qtySel(item.key));
                              });
                            }}
                            onBlur={(e) => {
                              // Quietly fill an unlinked row whose code matches a product.
                              const value = e.currentTarget.value.trim();
                              if (!value || item.product_id || activeProductRow === item.key) return;
                              void getProductByMaterialNo(value).then((p) => {
                                if (p) selectProductForRow(item.key, p);
                              });
                            }}
                            className="h-8 font-mono text-xs"
                          />
                          <Popover
                            open={activeProductRow === item.key}
                            onOpenChange={(open) =>
                              setActiveProductRow(open ? item.key : null)
                            }
                          >
                            <PopoverTrigger asChild>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-8 w-8 shrink-0"
                                title="Search product"
                              >
                                <Search className="h-3.5 w-3.5" />
                              </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-80 p-0" align="start">
                              <Command shouldFilter={false}>
                                <CommandInput
                                  placeholder="Search material no or description..."
                                  value={prodQuery}
                                  onValueChange={setProdQuery}
                                />
                                <CommandList>
                                  <CommandEmpty>No products found.</CommandEmpty>
                                  <CommandGroup>
                                    {prodResults.map((p) => (
                                      <CommandItem
                                        key={p.id}
                                        value={p.id}
                                        onSelect={() =>
                                          selectProductForRow(item.key, p)
                                        }
                                      >
                                        <div className="flex flex-col">
                                          <span className="font-mono text-xs font-medium">
                                            {p.material_no} · {formatINR(p.rate)}
                                          </span>
                                          <span className="text-xs text-muted-foreground truncate">
                                            {p.description}
                                          </span>
                                        </div>
                                      </CommandItem>
                                    ))}
                                  </CommandGroup>
                                </CommandList>
                              </Command>
                            </PopoverContent>
                          </Popover>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Input
                          data-description-key={item.key}
                          value={item.description}
                          required
                          placeholder="Item or service description"
                          onChange={(e) =>
                            updateRow(item.key, { description: e.target.value })
                          }
                          className="h-8 text-xs"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          value={item.hsn}
                          onChange={(e) =>
                            updateRow(item.key, { hsn: e.target.value })
                          }
                          className="h-8 font-mono text-xs"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          data-qty-key={item.key}
                          type="number"
                          step="0.01"
                          min="0.01"
                          value={item.qty}
                          onKeyDown={(e) => {
                            if (e.key !== "Enter" || e.ctrlKey || e.metaKey) return;
                            e.preventDefault();
                            const next = items[idx + 1];
                            if (next) setPendingFocus(materialSel(next.key));
                            else addRowAndFocus();
                          }}
                          onChange={(e) =>
                            updateRow(item.key, {
                              qty: Number(e.target.value) || 0,
                            })
                          }
                          className="h-8 text-xs"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          max="100"
                          value={item.gst_rate}
                          onChange={(e) =>
                            updateRow(item.key, {
                              gst_rate: Number(e.target.value) || 0,
                            })
                          }
                          className="h-8 text-xs"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          value={item.rate}
                          onChange={(e) =>
                            updateRow(item.key, {
                              rate: Number(e.target.value) || 0,
                            })
                          }
                          className="h-8 text-xs"
                        />
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={item.rate_includes_gst}
                          onCheckedChange={(val) =>
                            updateRow(item.key, { rate_includes_gst: val })
                          }
                        />
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">
                        {formatNumberIN(calc?.taxable_value ?? 0)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">
                        {formatNumberIN(rowTax)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={idx === 0}
                            onClick={() => moveRow(idx, -1)}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={idx === items.length - 1}
                            onClick={() => moveRow(idx, 1)}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={items.length <= 1}
                            onClick={() =>
                              setItems((prev) =>
                                prev.filter((r) => r.key !== item.key)
                              )
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Totals + Footer */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Bank & Terms */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">
              Bank Details, Terms &amp; Signatory
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Account Name</Label>
                <Input
                  value={bankDetails.name}
                  onChange={(e) =>
                    setBankDetails({ ...bankDetails, name: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Bank &amp; Branch</Label>
                <Input
                  value={bankDetails.bank}
                  onChange={(e) =>
                    setBankDetails({ ...bankDetails, bank: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Account No</Label>
                <Input
                  value={bankDetails.account_no}
                  onChange={(e) =>
                    setBankDetails({
                      ...bankDetails,
                      account_no: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">IFSC</Label>
                <Input
                  value={bankDetails.ifsc}
                  onChange={(e) =>
                    setBankDetails({ ...bankDetails, ifsc: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Terms &amp; Conditions</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  onClick={() => setTerms((prev) => [...prev, ""])}
                >
                  <Plus className="mr-1 h-3 w-3" /> Add Line
                </Button>
              </div>
              {terms.map((term, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <Input
                    value={term}
                    onChange={(e) =>
                      setTerms((prev) =>
                        prev.map((t, idx) => (idx === i ? e.target.value : t))
                      )
                    }
                    className="h-8 text-xs"
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 shrink-0"
                    disabled={terms.length <= 1}
                    onClick={() =>
                      setTerms((prev) => prev.filter((_, idx) => idx !== i))
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Authorised Signatory Phone</Label>
              <Input
                value={signatoryPhone}
                onChange={(e) => setSignatoryPhone(e.target.value)}
                placeholder="Optional phone shown under Authorised Signatory"
              />
            </div>
          </CardContent>
        </Card>

        {/* Totals Panel */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Qty</span>
              <span className="font-mono">{totals.total_qty}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">
                Total Amount Before Tax
              </span>
              <span className="font-mono">
                {formatINR(totals.taxable_total)}
              </span>
            </div>
            {taxInference.taxMode === "intra" ? (
              <>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Add: CGST</span>
                  <span className="font-mono">
                    {formatINR(totals.cgst_total)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Add: SGST / UTGST</span>
                  <span className="font-mono">
                    {formatINR(totals.sgst_total)}
                  </span>
                </div>
              </>
            ) : (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Add: IGST</span>
                <span className="font-mono">
                  {formatINR(totals.igst_total)}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Total Tax</span>
              <span className="font-mono">{formatINR(totals.total_tax)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Round Off</span>
              <span className="font-mono">
                {totals.round_off === 0
                  ? "-"
                  : `${totals.round_off > 0 ? "+" : ""}${totals.round_off.toFixed(
                      2
                    )}`}
              </span>
            </div>
            <div className="flex justify-between border-t pt-2 text-base font-bold">
              <span>Grand Total</span>
              <span className="font-mono">{formatINR(totals.grand_total)}</span>
            </div>
            <div className="rounded-md bg-muted/50 p-2.5 text-xs">
              <span className="text-muted-foreground">In words: </span>
              <span className="font-medium">{words}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Submit */}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
          disabled={saving}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving
            ? "Saving..."
            : isEdit
            ? "Save Changes"
            : "Save Quotation"}
          {!saving && <Kbd className="ml-2">Ctrl+↵</Kbd>}
        </Button>
      </div>

      <ConfirmDialog
        open={Boolean(deletingSt)}
        onOpenChange={(open) => !open && setDeletingSt(null)}
        title={`Delete service type "${deletingSt?.name ?? ""}"?`}
        description="Existing quotations using this type are not affected."
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDeleteServiceType}
      />

      <ConfirmDialog
        open={confirmEditOpen}
        onOpenChange={setConfirmEditOpen}
        title={`Save changes to ${existingQuotation?.qtn_no ?? "quotation"}?`}
        description="This will update the quotation and regenerate its PDF."
        confirmLabel="Save"
        loading={saving}
        onConfirm={executeSave}
      />
    </form>
  );
}

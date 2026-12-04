"use client";

import * as React from "react";
import Link from "next/link";
import Papa from "papaparse";
import { ArrowLeft, Upload, CheckCircle2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  productSchema,
  type ProductFormValues,
} from "@/lib/validators/product";
import { importProductsBatch } from "@/actions/products";

type TargetField =
  | "material_no"
  | "description"
  | "hsn"
  | "gst_rate"
  | "rate"
  | "rate_includes_gst"
  | "unit"
  | "brand"
  | "category";

const TARGET_FIELDS: {
  key: TargetField;
  label: string;
  required?: boolean;
  patterns: RegExp[];
}[] = [
  {
    key: "material_no",
    label: "Material No *",
    required: true,
    patterns: [/^sku$/i, /material\s*no/i, /part\s*no/i, /item\s*code/i],
  },
  {
    key: "description",
    label: "Description *",
    required: true,
    patterns: [/^name$/i, /description/i, /item\s*name/i],
  },
  { key: "hsn", label: "HSN", patterns: [/^hsn/i] },
  { key: "gst_rate", label: "GST %", patterns: [/^tax$/i, /gst/i] },
  {
    key: "rate",
    label: "Rate",
    patterns: [/sale\s*price$/i, /^rate$/i, /^mrp$/i, /^price$/i],
  },
  {
    key: "rate_includes_gst",
    label: "Rate Includes GST",
    patterns: [/sale\s*price\s*tax\s*included/i, /tax\s*included/i, /incl/i],
  },
  {
    key: "unit",
    label: "Unit",
    patterns: [/measuring\s*unit/i, /^unit$/i, /^uom$/i],
  },
  { key: "brand", label: "Brand", patterns: [/^brand$/i] },
  {
    key: "category",
    label: "Category",
    patterns: [/^category\s*1$/i, /^category$/i],
  },
];

const UNMAPPED = "__UNMAPPED__";

function guessMapping(headers: string[]): Record<TargetField, string> {
  const mapping = {} as Record<TargetField, string>;
  for (const field of TARGET_FIELDS) {
    const match = headers.find((h) =>
      field.patterns.some((re) => re.test(h.trim()))
    );
    mapping[field.key] = match ?? UNMAPPED;
  }
  return mapping;
}

function parseBoolean(val: unknown, fallback: boolean): boolean {
  if (val === undefined || val === null || val === "") return fallback;
  const s = String(val).trim().toLowerCase();
  if (["true", "yes", "y", "1"].includes(s)) return true;
  if (["false", "no", "n", "0"].includes(s)) return false;
  return fallback;
}

function parseNumber(val: unknown, fallback: number): number {
  if (val === undefined || val === null || val === "") return fallback;
  const cleaned = String(val).replace(/[₹,\s%]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

export function ProductImportClient() {
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [headers, setHeaders] = React.useState<string[]>([]);
  const [rawRows, setRawRows] = React.useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = React.useState<Record<TargetField, string>>(
    () =>
      Object.fromEntries(
        TARGET_FIELDS.map((f) => [f.key, UNMAPPED])
      ) as Record<TargetField, string>
  );
  const [defaultGst, setDefaultGst] = React.useState(18);
  const [defaultInclGst, setDefaultInclGst] = React.useState(true);
  const [importing, setImporting] = React.useState(false);
  const [summary, setSummary] = React.useState<{
    inserted: number;
    updated: number;
    skipped: number;
  } | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSummary(null);
    setFileName(file.name);

    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const cols = results.meta.fields ?? [];
        setHeaders(cols);
        setRawRows(results.data);
        setMapping(guessMapping(cols));
        toast.success(`Parsed ${results.data.length} rows from ${file.name}`);
      },
      error: (err) => {
        toast.error(`CSV parse error: ${err.message}`);
      },
    });
  };

  const mappedRows = React.useMemo(() => {
    return rawRows.map((row, idx) => {
      const getVal = (field: TargetField) => {
        const col = mapping[field];
        return col && col !== UNMAPPED ? row[col] : undefined;
      };

      const candidate: ProductFormValues = {
        material_no: String(getVal("material_no") ?? "").trim(),
        description: String(getVal("description") ?? "").trim(),
        hsn: String(getVal("hsn") ?? "").trim() || null,
        gst_rate: parseNumber(getVal("gst_rate"), defaultGst),
        rate: parseNumber(getVal("rate"), 0),
        rate_includes_gst: parseBoolean(
          getVal("rate_includes_gst"),
          defaultInclGst
        ),
        unit: String(getVal("unit") ?? "").trim() || "NOS",
        brand: String(getVal("brand") ?? "").trim() || null,
        category: String(getVal("category") ?? "").trim() || null,
        is_active: true,
      };

      const parsed = productSchema.safeParse(candidate);
      return {
        rowNum: idx + 1,
        candidate,
        valid: parsed.success,
        error: parsed.success ? null : parsed.error.issues[0]?.message ?? "Invalid",
      };
    });
  }, [rawRows, mapping, defaultGst, defaultInclGst]);

  const previewRows = mappedRows.slice(0, 20);
  const validCount = mappedRows.filter((r) => r.valid).length;
  const invalidCount = mappedRows.length - validCount;

  const handleImport = async () => {
    const validItems = mappedRows.filter((r) => r.valid).map((r) => r.candidate);
    if (!validItems.length) {
      toast.error("No valid rows to import");
      return;
    }

    setImporting(true);
    let totalInserted = 0;
    let totalUpdated = 0;
    let totalSkipped = invalidCount;

    try {
      const BATCH_SIZE = 500;
      for (let i = 0; i < validItems.length; i += BATCH_SIZE) {
        const batch = validItems.slice(i, i + BATCH_SIZE);
        const res = await importProductsBatch(batch);
        if (!res.ok) {
          toast.error(`Batch failed: ${res.error}`);
          return;
        }
        if (res.data) {
          totalInserted += res.data.inserted;
          totalUpdated += res.data.updated;
          totalSkipped += res.data.skipped;
        }
      }

      setSummary({
        inserted: totalInserted,
        updated: totalUpdated,
        skipped: totalSkipped,
      });
      toast.success(
        `Import complete: ${totalInserted} inserted, ${totalUpdated} updated`
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" asChild>
          <Link href="/products">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Products
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Upload Product CSV</CardTitle>
          <CardDescription>
            Upload a CSV export, map columns, preview the first 20 rows, and
            upsert by Material No in batches of 500.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="space-y-1.5 flex-1">
              <Label htmlFor="csv-file">CSV File</Label>
              <Input
                id="csv-file"
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
              />
            </div>

            <div className="space-y-1.5 w-36">
              <Label htmlFor="default-gst">Default GST %</Label>
              <Input
                id="default-gst"
                type="number"
                min="0"
                max="100"
                value={defaultGst}
                onChange={(e) =>
                  setDefaultGst(
                    e.target.value === "" ? 18 : Number(e.target.value)
                  )
                }
              />
            </div>

            <div className="flex items-center gap-2 pb-2">
              <Switch
                id="default-incl-gst"
                checked={defaultInclGst}
                onCheckedChange={setDefaultInclGst}
              />
              <Label htmlFor="default-incl-gst">Default Rate Incl. GST</Label>
            </div>
          </div>

          {fileName && (
            <p className="text-xs text-muted-foreground">
              Loaded <strong>{fileName}</strong> ({rawRows.length} rows)
            </p>
          )}
        </CardContent>
      </Card>

      {headers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Column Mapping</CardTitle>
            <CardDescription>
              Auto-guessed from CSV headers. Adjust any field before importing.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {TARGET_FIELDS.map((field) => (
                <div key={field.key} className="space-y-1.5">
                  <Label>{field.label}</Label>
                  <Select
                    value={mapping[field.key]}
                    onValueChange={(val) =>
                      setMapping((prev) => ({ ...prev, [field.key]: val }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={UNMAPPED}>— Not mapped —</SelectItem>
                      {headers.map((h) => (
                        <SelectItem key={h} value={h}>
                          {h}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {previewRows.length > 0 && (
        <Card>
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Preview (first 20 rows)</CardTitle>
              <CardDescription>
                {validCount} valid rows, {invalidCount} invalid rows (will be
                skipped)
              </CardDescription>
            </div>
            <Button
              onClick={handleImport}
              disabled={importing || validCount === 0}
            >
              <Upload className="mr-2 h-4 w-4" />
              {importing ? "Importing..." : `Import ${validCount} Products`}
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Material No</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>HSN</TableHead>
                    <TableHead>GST %</TableHead>
                    <TableHead>Rate</TableHead>
                    <TableHead>Unit</TableHead>
                    <TableHead>Validation</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {previewRows.map((r) => (
                    <TableRow key={r.rowNum}>
                      <TableCell className="text-xs text-muted-foreground">
                        {r.rowNum}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {r.candidate.material_no || "—"}
                      </TableCell>
                      <TableCell className="max-w-xs truncate">
                        {r.candidate.description || "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {r.candidate.hsn || "—"}
                      </TableCell>
                      <TableCell>{r.candidate.gst_rate}%</TableCell>
                      <TableCell>{r.candidate.rate}</TableCell>
                      <TableCell>{r.candidate.unit || "NOS"}</TableCell>
                      <TableCell>
                        {r.valid ? (
                          <Badge variant="outline" className="text-emerald-600">
                            <CheckCircle2 className="mr-1 h-3 w-3" /> Valid
                          </Badge>
                        ) : (
                          <Badge variant="destructive">
                            <AlertTriangle className="mr-1 h-3 w-3" /> {r.error}
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {summary && (
        <Card className="border-emerald-500/40">
          <CardHeader>
            <CardTitle className="text-base">Import Summary</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-4 text-sm">
            <Badge variant="default">Inserted: {summary.inserted}</Badge>
            <Badge variant="secondary">Updated: {summary.updated}</Badge>
            <Badge variant="outline">Skipped: {summary.skipped}</Badge>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

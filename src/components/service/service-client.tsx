"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { differenceInCalendarDays, differenceInMonths, parseISO } from "date-fns";
import {
  CheckCircle2,
  FilePlus2,
  FileSpreadsheet,
  History,
  Search,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MarkServicedDialog } from "@/components/service/mark-serviced-dialog";
import { CustomerViewDialog } from "@/components/customers/customer-view-dialog";
import { formatDateDisplay } from "@/lib/format";
import { todayIST } from "@/lib/fy";
import { cn } from "@/lib/utils";
import type { Customer, ServiceType } from "@/lib/types";

type ServiceStatus = "overdue" | "due_2" | "due_15" | "upcoming";

function getServiceStatus(nextServiceDate: string, todayStr: string): {
  status: ServiceStatus;
  daysLeft: number;
  label: string;
  badgeClass: string;
} {
  const target = parseISO(nextServiceDate);
  const today = parseISO(todayStr);
  const daysLeft = differenceInCalendarDays(target, today);

  if (daysLeft < 0) {
    const absDays = Math.abs(daysLeft);
    const absMonths = differenceInMonths(today, target);
    const overdueText =
      absMonths >= 1
        ? `${absMonths} month${absMonths === 1 ? "" : "s"}`
        : `${absDays} day${absDays === 1 ? "" : "s"}`;
    return {
      status: "overdue",
      daysLeft,
      label: `Overdue (${overdueText})`,
      badgeClass:
        "bg-red-600/15 text-red-700 dark:text-red-400 border-red-600/30",
    };
  }
  if (daysLeft <= 2) {
    return {
      status: "due_2",
      daysLeft,
      label:
        daysLeft === 0
          ? "Due Today"
          : `Due in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`,
      badgeClass:
        "bg-orange-500/15 text-orange-700 dark:text-orange-400 border-orange-500/30",
    };
  }
  if (daysLeft <= 15) {
    return {
      status: "due_15",
      daysLeft,
      label: `Due in ${daysLeft} days`,
      badgeClass:
        "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400 border-yellow-500/30",
    };
  }
  const monthsLeft = differenceInMonths(target, today);
  return {
    status: "upcoming",
    daysLeft,
    label:
      monthsLeft >= 1
        ? `In ${monthsLeft} month${monthsLeft === 1 ? "" : "s"}`
        : `In ${daysLeft} days`,
    badgeClass: "bg-muted text-muted-foreground border-border",
  };
}

interface ServiceClientProps {
  customers: Customer[];
  serviceTypes: ServiceType[];
}

export function ServiceClient({
  customers,
  serviceTypes,
}: ServiceClientProps) {
  const router = useRouter();
  const todayStr = React.useMemo(() => todayIST(), []);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | ServiceStatus
  >("all");
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");
  const [markCustomer, setMarkCustomer] = React.useState<Customer | null>(null);
  const [historyCustomerId, setHistoryCustomerId] = React.useState<
    string | null
  >(null);

  const enriched = React.useMemo(() => {
    return customers
      .filter((c) => Boolean(c.next_service_date))
      .map((c) => ({
        customer: c,
        meta: getServiceStatus(c.next_service_date!, todayStr),
      }));
  }, [customers, todayStr]);

  const counts = React.useMemo(() => {
    const c = { all: enriched.length, overdue: 0, due_2: 0, due_15: 0, upcoming: 0 };
    for (const item of enriched) {
      c[item.meta.status]++;
    }
    return c;
  }, [enriched]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter(({ customer, meta }) => {
      if (statusFilter !== "all" && meta.status !== statusFilter) return false;
      if (dateFrom && customer.next_service_date! < dateFrom) return false;
      if (dateTo && customer.next_service_date! > dateTo) return false;
      if (q) {
        const hay = `${customer.name} ${customer.engine_serial_no} ${
          customer.site_location ?? ""
        } ${customer.contact_number ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enriched, statusFilter, dateFrom, dateTo, search]);

  const chips: { key: "all" | ServiceStatus; label: string; count: number }[] = [
    { key: "all", label: "All", count: counts.all },
    { key: "overdue", label: "Overdue", count: counts.overdue },
    { key: "due_2", label: "Due ≤2 days", count: counts.due_2 },
    { key: "due_15", label: "Due ≤15 days", count: counts.due_15 },
    { key: "upcoming", label: "Upcoming", count: counts.upcoming },
  ];

  const handleExportExcel = async () => {
    if (filtered.length === 0) return;
    try {
      const ExcelJS = (await import("exceljs")).default;
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("Service Schedule");

      worksheet.columns = [
        { header: "Due Date", key: "dueDate", width: 15 },
        { header: "Status", key: "status", width: 22 },
        { header: "Customer", key: "customer", width: 30 },
        { header: "Customer Type", key: "customerType", width: 16 },
        { header: "Engine Serial No.", key: "engineSerialNo", width: 20 },
        { header: "Engine Model", key: "engineModel", width: 20 },
        { header: "Site Location", key: "siteLocation", width: 26 },
        { header: "Contact Person", key: "contactPerson", width: 22 },
        { header: "Contact Number", key: "contactNumber", width: 18 },
        { header: "Email", key: "email", width: 26 },
        { header: "Commissioning Date", key: "commissioningDate", width: 20 },
      ];

      for (const { customer, meta } of filtered) {
        worksheet.addRow({
          dueDate: formatDateDisplay(customer.next_service_date),
          status: meta.label,
          customer: customer.name,
          customerType: customer.customer_type,
          engineSerialNo: customer.engine_serial_no,
          engineModel: customer.engine_model ?? "",
          siteLocation: customer.site_location ?? "",
          contactPerson: customer.contact_person ?? "",
          contactNumber: customer.contact_number ?? "",
          email: customer.email ?? "",
          commissioningDate: customer.commissioning_date
            ? formatDateDisplay(customer.commissioning_date)
            : "",
        });
      }

      const thinBorder = {
        top: { style: "thin" as const },
        left: { style: "thin" as const },
        bottom: { style: "thin" as const },
        right: { style: "thin" as const },
      };

      const headerRow = worksheet.getRow(1);
      headerRow.height = 24;
      headerRow.eachCell((cell) => {
        cell.font = { bold: true, size: 13 };
        cell.alignment = { vertical: "middle" };
        cell.border = thinBorder;
      });

      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        row.eachCell({ includeEmpty: true }, (cell) => {
          cell.font = { size: 11 };
          cell.alignment = { vertical: "middle" };
          cell.border = thinBorder;
        });
      });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const suffix = statusFilter === "all" ? "" : `-${statusFilter}`;
      link.href = url;
      link.download = `service-schedule${suffix}-${todayStr}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      toast.success(
        `Exported ${filtered.length} service record${filtered.length === 1 ? "" : "s"} to Excel`
      );
    } catch (error) {
      console.error("Failed to export service schedule:", error);
      toast.error("Failed to export to Excel");
    }
  };

  return (
    <div className="space-y-4">
      {/* Status filter chips & export */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <Button
              key={chip.key}
              size="sm"
              variant={statusFilter === chip.key ? "default" : "outline"}
              onClick={() => setStatusFilter(chip.key)}
              className="h-8"
            >
              {chip.label}
              <span className="ml-1.5 rounded-full bg-background/20 px-1.5 py-0.5 text-xs">
                {chip.count}
              </span>
            </Button>
          ))}
        </div>
        <Button
          size="sm"
          variant="outline"
          className="h-8"
          disabled={filtered.length === 0}
          onClick={handleExportExcel}
        >
          <FileSpreadsheet className="mr-1.5 h-4 w-4" />
          Export to Excel
        </Button>
      </div>

      {/* Search & date range */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search customer, engine no, or site..."
            data-page-search
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-muted-foreground">From:</span>
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-36"
          />
          <span className="text-muted-foreground">To:</span>
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-36"
          />
          {(dateFrom || dateTo) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setDateFrom("");
                setDateTo("");
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center px-4">
              <Wrench className="h-10 w-10 text-muted-foreground mb-3" />
              <p className="text-sm font-medium">No scheduled services</p>
              <p className="text-xs text-muted-foreground mt-1">
                Customers with a Next Service Date will appear here sorted by
                due date.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table className="stack-table">
                <TableHeader>
                  <TableRow>
                    <TableHead>Due Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Engine Serial No.</TableHead>
                    <TableHead>Site Location</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(({ customer, meta }) => (
                    <TableRow key={customer.id}>
                      <TableCell data-label="Due Date" className="whitespace-nowrap font-medium">
                        {formatDateDisplay(customer.next_service_date)}
                      </TableCell>
                      <TableCell data-label="Status">
                        <Badge
                          variant="outline"
                          className={cn("whitespace-nowrap", meta.badgeClass)}
                        >
                          {meta.label}
                        </Badge>
                      </TableCell>
                      <TableCell data-title className="max-w-xs truncate font-medium">
                        {customer.name}
                      </TableCell>
                      <TableCell data-label="Engine Serial No." className="font-mono text-xs whitespace-nowrap">
                        {customer.engine_serial_no}
                      </TableCell>
                      <TableCell data-label="Site Location" className="text-xs max-w-[160px] truncate">
                        {customer.site_location || "—"}
                      </TableCell>
                      <TableCell data-label="Contact" className="text-xs whitespace-nowrap">
                        {customer.contact_number || "—"}
                      </TableCell>
                      <TableCell data-actions className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setMarkCustomer(customer)}
                          >
                            <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                            Mark Serviced
                          </Button>
                          <Button size="sm" variant="ghost" asChild>
                            <Link
                              href={`/quotations/new?engine=${encodeURIComponent(
                                customer.engine_serial_no
                              )}`}
                              title="Create quotation"
                            >
                              <FilePlus2 className="h-4 w-4" />
                            </Link>
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            title="View history"
                            onClick={() => setHistoryCustomerId(customer.id)}
                          >
                            <History className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <MarkServicedDialog
        customer={markCustomer}
        serviceTypes={serviceTypes}
        onOpenChange={(open) => !open && setMarkCustomer(null)}
        onSaved={() => router.refresh()}
      />

      <CustomerViewDialog
        customerId={historyCustomerId}
        onOpenChange={(open) => !open && setHistoryCustomerId(null)}
      />
    </div>
  );
}

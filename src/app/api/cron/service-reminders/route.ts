import { NextResponse } from "next/server";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { sendPush } from "@/lib/push/send";
import { buildServicePushes, type ServiceAlert } from "@/lib/push/service-alerts";
import { createAdminClient } from "@/lib/supabase/admin";
import { formatDateIST, todayIST } from "@/lib/fy";
import { sendWhatsAppServiceReminder } from "@/lib/whatsapp";
import type { CompanySettings, Customer } from "@/lib/types";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!secret || authHeader !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const today = todayIST();

  const [settingsRes, customersRes] = await Promise.all([
    admin.from("company_settings").select("*"),
    admin
      .from("customers")
      .select("*")
      .not("next_service_date", "is", null),
  ]);

  if (customersRes.error) {
    return NextResponse.json(
      { error: customersRes.error.message },
      { status: 500 }
    );
  }

  const settingsByUser = new Map<string, CompanySettings>();
  for (const row of (settingsRes.data ?? []) as CompanySettings[]) {
    if (row.user_id) {
      settingsByUser.set(row.user_id, row);
    }
  }
  const customers = (customersRes.data ?? []) as Customer[];

  let created = 0;
  let whatsappSent = 0;
  const newAlerts = new Map<string, ServiceAlert[]>();

  async function ensureNotification(
    customer: Customer,
    kind: string,
    title: string,
    body: string
  ) {
    const { data, error } = await admin
      .from("notifications")
      .upsert(
        {
          user_id: customer.user_id ?? null,
          customer_id: customer.id,
          kind,
          due_date: customer.next_service_date!,
          title,
          body,
        },
        { onConflict: "customer_id,kind,due_date", ignoreDuplicates: true }
      )
      .select("id");

    if (error) {
      console.error("Notification insert error:", error.message);
      return null;
    }
    if (data && data.length > 0) {
      created++;
      if (customer.user_id) {
        const alerts = newAlerts.get(customer.user_id) ?? [];
        alerts.push({ customerId: customer.id, title, body });
        newAlerts.set(customer.user_id, alerts);
      }
      return data[0].id as string;
    }
    return null;
  }

  async function findUnsentReminder(customer: Customer) {
    const { data } = await admin
      .from("notifications")
      .select("id")
      .eq("customer_id", customer.id)
      .eq("kind", "service_due_15")
      .eq("due_date", customer.next_service_date!)
      .in("whatsapp_status", ["skipped", "not_configured", "failed"])
      .maybeSingle();
    return (data?.id as string | undefined) ?? null;
  }

  for (const customer of customers) {
    const dueDate = customer.next_service_date!;
    const days = differenceInCalendarDays(parseISO(dueDate), parseISO(today));
    const dueFormatted = formatDateIST(dueDate);

    if (days >= 0 && days <= 15) {
      const insertedId = await ensureNotification(
        customer,
        "service_due_15",
        `Service due in ${days} day${days === 1 ? "" : "s"}: ${customer.name}`,
        `Engine ${customer.engine_serial_no} (${customer.site_location || "No site"}) due on ${dueFormatted}`
      );

      // Also retry a reminder that failed or wasn't set up on an earlier day.
      const notificationId =
        insertedId ?? (await findUnsentReminder(customer));

      const settings = customer.user_id
        ? settingsByUser.get(customer.user_id) ?? null
        : null;
      if (notificationId && settings) {
        const recipients = [...(settings.reminder_whatsapp_numbers ?? [])];
        if (
          settings.remind_customer_on_whatsapp &&
          customer.contact_number
        ) {
          recipients.push(customer.contact_number);
        }

        const uniqueRecipients = Array.from(
          new Set(recipients.map((r) => r.trim()).filter(Boolean))
        );

        let waStatus = "skipped";
        if (uniqueRecipients.length > 0) {
          const results = await Promise.all(
            uniqueRecipients.map((to) =>
              sendWhatsAppServiceReminder({
                to,
                customerName: customer.name,
                engineSerialNo: customer.engine_serial_no,
                siteLocation: customer.site_location ?? "-",
                dueDate: dueFormatted,
              })
            )
          );
          const anyOk = results.some((r) => r.ok);
          const allNotConfigured = results.every((r) => r.notConfigured);
          if (anyOk) {
            waStatus = "sent";
            whatsappSent++;
          } else if (allNotConfigured) {
            waStatus = "not_configured";
          } else {
            waStatus = "failed";
          }
        }

        await admin
          .from("notifications")
          .update({ whatsapp_status: waStatus })
          .eq("id", notificationId);
      }
    }

    if (days >= 0 && days <= 2) {
      await ensureNotification(
        customer,
        "service_due_2",
        `Service due in ${days} day${days === 1 ? "" : "s"}: ${customer.name}`,
        `Engine ${customer.engine_serial_no} due on ${dueFormatted}`
      );
    }

    if (days >= 0 && days <= 1) {
      await ensureNotification(
        customer,
        "service_due_1",
        `Service due ${days === 0 ? "today" : "tomorrow"}: ${customer.name}`,
        `Engine ${customer.engine_serial_no} due on ${dueFormatted}`
      );
    }

    if (days < 0) {
      await ensureNotification(
        customer,
        "service_overdue",
        `Service overdue: ${customer.name}`,
        `Engine ${customer.engine_serial_no} was due on ${dueFormatted}`
      );
    }
  }

  const pushes = await Promise.all(
    [...newAlerts].map(([userId, alerts]) =>
      sendPush(admin, userId, buildServicePushes(alerts))
    )
  );

  return NextResponse.json({
    ok: true,
    today,
    checked: customers.length,
    created,
    whatsappSent,
    pushSent: pushes.reduce((a, b) => a + b, 0),
  });
}

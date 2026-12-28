# WhatsApp templates

The message text lives in `src/lib/message-templates.ts`. Meta must approve each template before it can be sent.

| Template | Used for | Header | Variables |
|---|---|---|---|
| `quotation_under_warranty` | Send Quotation → Under warranty | Document (PDF) | client's name, quotation no. |
| `quotation_out_of_warranty` | Send Quotation → Out of warranty | Document (PDF) | client's name, quotation no. |
| `service_due_reminder` | Daily reminder, 15 days before service | none | customer, engine no., site, due date |

Set `WHATSAPP_BUSINESS_ACCOUNT_ID` in `.env`, then:

- `npm run whatsapp:templates` shows which are approved
- `npm run whatsapp:templates -- submit` submits missing ones and edits changed ones (Meta allows about one edit a day; category Utility, language `en`)

import { normalizeRole } from "@/lib/portalData";

const FEE_SCHEDULES_KEY = "edutrackx_shared_fee_schedules";
const FEE_INVOICES_KEY = "edutrackx_shared_fee_invoices";

function hasStorage() {
  return typeof window !== "undefined" && Boolean(window.localStorage);
}

function safeParse(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function readStore(key) {
  if (!hasStorage()) return [];
  return safeParse(window.localStorage.getItem(key), []);
}

function writeStore(key, value) {
  if (!hasStorage()) return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

function makeId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function nowIso() {
  return new Date().toISOString();
}

function toAmount(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function sortByDate(rows = [], field = "created_date") {
  return [...rows].sort((left, right) => String(right?.[field] || "").localeCompare(String(left?.[field] || "")));
}

function sanitizeSchedule(payload = {}) {
  return {
    id: payload.id,
    title: String(payload.title || "").trim(),
    category: String(payload.category || "tuition").trim().toLowerCase(),
    term_name: String(payload.term_name || "").trim(),
    scope: String(payload.scope || "class_section").trim().toLowerCase(),
    class_name: String(payload.class_name || "").trim(),
    section_name: String(payload.section_name || "").trim(),
    student_email: lower(payload.student_email),
    student_name: String(payload.student_name || "").trim(),
    parent_email: lower(payload.parent_email),
    amount_due: toAmount(payload.amount_due),
    due_date: String(payload.due_date || "").trim(),
    currency: String(payload.currency || "INR").trim().toUpperCase(),
    description: String(payload.description || "").trim(),
    created_by: lower(payload.created_by),
    created_by_name: String(payload.created_by_name || "").trim(),
    created_date: payload.created_date || nowIso(),
    updated_date: payload.updated_date || nowIso(),
    invoice_count: Number(payload.invoice_count || 0),
  };
}

function sanitizeInvoice(payload = {}) {
  return {
    id: payload.id,
    schedule_id: String(payload.schedule_id || "").trim(),
    title: String(payload.title || "").trim(),
    category: String(payload.category || "tuition").trim().toLowerCase(),
    term_name: String(payload.term_name || "").trim(),
    description: String(payload.description || "").trim(),
    currency: String(payload.currency || "INR").trim().toUpperCase(),
    student_email: lower(payload.student_email),
    student_name: String(payload.student_name || "").trim(),
    parent_email: lower(payload.parent_email),
    class_name: String(payload.class_name || "").trim(),
    section_name: String(payload.section_name || "").trim(),
    roll_number: String(payload.roll_number || "").trim(),
    amount_due: toAmount(payload.amount_due),
    amount_paid: toAmount(payload.amount_paid),
    due_date: String(payload.due_date || "").trim(),
    payments: Array.isArray(payload.payments) ? payload.payments : [],
    reminder_count: Number(payload.reminder_count || 0),
    last_reminder_at: String(payload.last_reminder_at || "").trim(),
    last_reminder_by: lower(payload.last_reminder_by),
    status: String(payload.status || "").trim().toLowerCase(),
    created_by: lower(payload.created_by),
    created_date: payload.created_date || nowIso(),
    updated_date: payload.updated_date || nowIso(),
  };
}

function sanitizePayment(payload = {}) {
  return {
    id: payload.id,
    amount: toAmount(payload.amount),
    method: String(payload.method || "cash").trim().toLowerCase(),
    reference: String(payload.reference || "").trim(),
    paid_on: String(payload.paid_on || "").trim(),
    note: String(payload.note || "").trim(),
    receipt_number: String(payload.receipt_number || "").trim(),
    gateway_provider: String(payload.gateway_provider || "").trim().toLowerCase(),
    gateway_order_id: String(payload.gateway_order_id || "").trim(),
    gateway_payment_id: String(payload.gateway_payment_id || "").trim(),
    gateway_signature: String(payload.gateway_signature || "").trim(),
    verified: Boolean(payload.verified),
    recorded_by: lower(payload.recorded_by),
    recorded_by_name: String(payload.recorded_by_name || "").trim(),
    created_date: payload.created_date || nowIso(),
  };
}

function getDueState(invoice) {
  const amountDue = toAmount(invoice.amount_due);
  const amountPaid = toAmount(invoice.amount_paid);
  const balanceDue = Math.max(0, Number((amountDue - amountPaid).toFixed(2)));
  const dueDate = String(invoice.due_date || "");
  const today = new Date().toISOString().slice(0, 10);
  const overdue = Boolean(balanceDue > 0 && dueDate && dueDate < today);

  let status = "pending";
  if (balanceDue <= 0) status = "paid";
  else if (amountPaid > 0 && overdue) status = "overdue";
  else if (amountPaid > 0) status = "partial";
  else if (overdue) status = "overdue";

  return {
    amountDue,
    amountPaid,
    balanceDue,
    overdue,
    status,
  };
}

function hydrateInvoice(invoice = {}) {
  const sanitized = sanitizeInvoice(invoice);
  const state = getDueState(sanitized);
  return {
    ...sanitized,
    amount_due: state.amountDue,
    amount_paid: state.amountPaid,
    balance_due: state.balanceDue,
    overdue: state.overdue,
    status: state.status,
  };
}

function validateSchedule(schedule) {
  if (!schedule.title) {
    throw new Error("Fee title is required.");
  }

  if (!schedule.amount_due || schedule.amount_due <= 0) {
    throw new Error("Fee amount must be greater than zero.");
  }

  if (!schedule.due_date) {
    throw new Error("Fee due date is required.");
  }

  if (schedule.scope === "student" && !schedule.student_email) {
    throw new Error("Student email is required for a student-specific fee.");
  }

  if (schedule.scope !== "student" && !schedule.class_name) {
    throw new Error("Class name is required for a class fee.");
  }
}

function buildStudentTargets({ schedule, enrollments = [] }) {
  if (schedule.scope === "student") {
    const match = enrollments.find(
      (enrollment) =>
        String(enrollment.status || "").toLowerCase() !== "dropped" &&
        lower(enrollment.student_email || enrollment.studentEmail || enrollment.created_by) === lower(schedule.student_email)
    );

    return [
      {
        student_email: schedule.student_email,
        student_name: schedule.student_name || match?.student_name || schedule.student_email.split("@")[0] || "Student",
        parent_email: schedule.parent_email || match?.parent_email || match?.parentEmail || "",
        class_name: schedule.class_name || match?.class_name || "",
        section_name: schedule.section_name || match?.section_name || "",
        roll_number: match?.roll_number || match?.student_id || "",
      },
    ];
  }

  const seen = new Set();
  return enrollments
    .filter((enrollment) => {
      if (String(enrollment.status || "").toLowerCase() === "dropped") {
        return false;
      }

      const sameClass = String(enrollment.class_name || "").trim() === schedule.class_name;
      const sameSection = !schedule.section_name || String(enrollment.section_name || "").trim() === schedule.section_name;
      return sameClass && sameSection;
    })
    .map((enrollment) => ({
      student_email: lower(enrollment.student_email || enrollment.studentEmail || enrollment.created_by),
      student_name: enrollment.student_name || enrollment.studentEmail?.split("@")[0] || enrollment.student_email?.split("@")[0] || "Student",
      parent_email: lower(enrollment.parent_email || enrollment.parentEmail),
      class_name: enrollment.class_name || "",
      section_name: enrollment.section_name || "",
      roll_number: enrollment.roll_number || enrollment.student_id || "",
    }))
    .filter((target) => {
      if (!target.student_email || seen.has(target.student_email)) {
        return false;
      }
      seen.add(target.student_email);
      return true;
    });
}

function buildReceiptNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randomPart = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `RCT-${datePart}-${randomPart}`;
}

export async function listFeeSchedules() {
  return sortByDate(readStore(FEE_SCHEDULES_KEY));
}

export async function listFeeInvoices() {
  return sortByDate(readStore(FEE_INVOICES_KEY)).map(hydrateInvoice);
}

export async function createFeeSchedule(payload, enrollments = []) {
  const schedules = readStore(FEE_SCHEDULES_KEY).map(sanitizeSchedule);
  const invoices = readStore(FEE_INVOICES_KEY).map(sanitizeInvoice);
  const schedule = sanitizeSchedule({
    ...payload,
    id: payload?.id || makeId(),
    created_date: payload?.created_date || nowIso(),
    updated_date: nowIso(),
  });

  validateSchedule(schedule);

  const targets = buildStudentTargets({ schedule, enrollments });
  if (targets.length === 0) {
    throw new Error("No active students matched this fee schedule.");
  }

  const nextInvoices = targets.map((target) =>
    sanitizeInvoice({
      id: makeId(),
      schedule_id: schedule.id,
      title: schedule.title,
      category: schedule.category,
      term_name: schedule.term_name,
      description: schedule.description,
      currency: schedule.currency,
      student_email: target.student_email,
      student_name: target.student_name,
      parent_email: target.parent_email,
      class_name: target.class_name || schedule.class_name,
      section_name: target.section_name || schedule.section_name,
      roll_number: target.roll_number,
      amount_due: schedule.amount_due,
      amount_paid: 0,
      due_date: schedule.due_date,
      payments: [],
      status: "pending",
      created_by: schedule.created_by,
      created_date: nowIso(),
      updated_date: nowIso(),
    })
  );

  const nextSchedule = sanitizeSchedule({
    ...schedule,
    invoice_count: nextInvoices.length,
  });

  writeStore(FEE_SCHEDULES_KEY, [nextSchedule, ...schedules]);
  writeStore(FEE_INVOICES_KEY, [...nextInvoices, ...invoices]);

  return {
    schedule: nextSchedule,
    invoices: nextInvoices.map(hydrateInvoice),
  };
}

export async function recordFeePayment(invoiceId, payload = {}) {
  const invoices = readStore(FEE_INVOICES_KEY).map(sanitizeInvoice);
  const target = invoices.find((invoice) => String(invoice.id) === String(invoiceId));

  if (!target) {
    throw new Error("Fee invoice not found.");
  }

  const current = hydrateInvoice(target);
  const payment = sanitizePayment({
    ...payload,
    id: payload?.id || makeId(),
    receipt_number: payload?.receipt_number || buildReceiptNumber(),
    created_date: nowIso(),
  });

  if (!payment.amount || payment.amount <= 0) {
    throw new Error("Payment amount must be greater than zero.");
  }

  if (payment.amount > current.balance_due) {
    throw new Error("Payment amount cannot exceed the remaining balance.");
  }

  const nextInvoice = hydrateInvoice({
    ...target,
    amount_paid: Number((current.amount_paid + payment.amount).toFixed(2)),
    payments: [...(target.payments || []), payment],
    updated_date: nowIso(),
  });

  const nextInvoices = invoices.map((invoice) => (String(invoice.id) === String(invoiceId) ? nextInvoice : invoice));
  writeStore(FEE_INVOICES_KEY, nextInvoices);

  return {
    invoice: nextInvoice,
    payment,
  };
}

export async function sendFeeReminder(invoiceId, payload = {}) {
  const invoices = readStore(FEE_INVOICES_KEY).map(sanitizeInvoice);
  const nextInvoices = invoices.map((invoice) => {
    if (String(invoice.id) !== String(invoiceId)) {
      return invoice;
    }

    return sanitizeInvoice({
      ...invoice,
      reminder_count: Number(invoice.reminder_count || 0) + 1,
      last_reminder_at: nowIso(),
      last_reminder_by: payload.by_email || "",
      updated_date: nowIso(),
    });
  });

  writeStore(FEE_INVOICES_KEY, nextInvoices);
  return nextInvoices.find((invoice) => String(invoice.id) === String(invoiceId)) || null;
}

export function filterFeeInvoicesForRole({ invoices = [], role, user }) {
  const normalizedRole = normalizeRole(role || user?.role);
  const email = lower(user?.email);
  const childEmail = lower(user?.child_email || user?.childEmail || user?.student_email || user?.studentEmail);

  if (normalizedRole === "admin") {
    return invoices.map(hydrateInvoice);
  }

  if (normalizedRole === "parent") {
    return invoices
      .filter(
        (invoice) =>
          lower(invoice.parent_email) === email ||
          lower(invoice.student_email) === childEmail
      )
      .map(hydrateInvoice);
  }

  return invoices.filter((invoice) => lower(invoice.student_email) === email).map(hydrateInvoice);
}

export function summarizeFeeInvoices(invoices = []) {
  return invoices.reduce(
    (summary, invoice) => {
      const current = hydrateInvoice(invoice);
      summary.total_due += current.amount_due;
      summary.total_paid += current.amount_paid;
      summary.total_balance += current.balance_due;
      if (current.status === "paid") summary.paid += 1;
      if (current.status === "partial") summary.partial += 1;
      if (current.status === "pending") summary.pending += 1;
      if (current.status === "overdue") summary.overdue += 1;
      return summary;
    },
    {
      total_due: 0,
      total_paid: 0,
      total_balance: 0,
      paid: 0,
      partial: 0,
      pending: 0,
      overdue: 0,
    }
  );
}

export function getFeeStatusBadgeClass(status) {
  if (status === "paid") return "bg-emerald-100 text-emerald-700";
  if (status === "partial") return "bg-blue-100 text-blue-700";
  if (status === "overdue") return "bg-red-100 text-red-700";
  return "bg-amber-100 text-amber-700";
}

export function openFeeReceiptWindow({ invoice, payment, organizationName = "EduTrackX" }) {
  if (typeof window === "undefined") {
    return;
  }

  const targetInvoice = hydrateInvoice(invoice);
  const targetPayment = sanitizePayment(payment);
  const receiptWindow = window.open("", "_blank", "width=900,height=700");

  if (!receiptWindow) {
    throw new Error("Allow pop-ups to open the receipt preview.");
  }

  const markup = `<!doctype html>
  <html>
    <head>
      <title>Receipt ${targetPayment.receipt_number}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 32px; color: #0f172a; }
        .wrap { max-width: 820px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 16px; overflow: hidden; }
        .head { background: linear-gradient(135deg, #2563eb, #4f46e5); color: white; padding: 24px; }
        .body { padding: 24px; }
        .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin-bottom: 24px; }
        .box { border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; }
        .label { font-size: 12px; color: #64748b; text-transform: uppercase; letter-spacing: 0.08em; }
        .value { margin-top: 8px; font-size: 18px; font-weight: 700; }
        table { width: 100%; border-collapse: collapse; margin-top: 16px; }
        th, td { text-align: left; padding: 12px 8px; border-bottom: 1px solid #e2e8f0; }
        .footer { margin-top: 24px; font-size: 12px; color: #64748b; }
      </style>
    </head>
    <body>
      <div class="wrap">
        <div class="head">
          <h1>${organizationName}</h1>
          <p>Fee Receipt</p>
        </div>
        <div class="body">
          <div class="grid">
            <div class="box">
              <div class="label">Receipt Number</div>
              <div class="value">${targetPayment.receipt_number}</div>
            </div>
            <div class="box">
              <div class="label">Payment Date</div>
              <div class="value">${targetPayment.paid_on || targetPayment.created_date.slice(0, 10)}</div>
            </div>
            <div class="box">
              <div class="label">Student</div>
              <div class="value">${targetInvoice.student_name || targetInvoice.student_email}</div>
            </div>
            <div class="box">
              <div class="label">Class / Section</div>
              <div class="value">${[targetInvoice.class_name, targetInvoice.section_name].filter(Boolean).join(" / ") || "Not set"}</div>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Fee</th>
                <th>Category</th>
                <th>Paid</th>
                <th>Method</th>
                <th>Reference</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>${targetInvoice.title}</td>
                <td>${targetInvoice.category}</td>
                <td>${targetInvoice.currency} ${targetPayment.amount.toFixed(2)}</td>
                <td>${targetPayment.method}</td>
                <td>${targetPayment.reference || "-"}</td>
              </tr>
            </tbody>
          </table>
          <div class="footer">
            Remaining balance: ${targetInvoice.currency} ${Math.max(0, targetInvoice.balance_due).toFixed(2)}
          </div>
        </div>
      </div>
      <script>window.onload = () => window.print();</script>
    </body>
  </html>`;

  receiptWindow.document.open();
  receiptWindow.document.write(markup);
  receiptWindow.document.close();
}

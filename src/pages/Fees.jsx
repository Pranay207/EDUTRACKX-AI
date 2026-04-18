import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BellRing,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  IndianRupee,
  Loader2,
  Plus,
  Printer,
  Receipt,
  Wallet,
} from "lucide-react";
import { entities, payments } from "@/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import StatsCard from "@/components/dashboard/StatsCard";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/AuthContext";
import {
  createFeeSchedule,
  filterFeeInvoicesForRole,
  getFeeStatusBadgeClass,
  listFeeInvoices,
  listFeeSchedules,
  openFeeReceiptWindow,
  recordFeePayment,
  sendFeeReminder,
  summarizeFeeInvoices,
} from "@/lib/fees";
import { normalizeRole, useAcademicEntities } from "@/lib/portalData";

const defaultScheduleForm = {
  title: "",
  category: "tuition",
  term_name: "",
  scope: "class_section",
  class_name: "",
  section_name: "",
  student_email: "",
  student_name: "",
  parent_email: "",
  amount_due: "",
  due_date: new Date().toISOString().slice(0, 10),
  description: "",
  currency: "INR",
};

const defaultPaymentForm = {
  amount: "",
  method: "cash",
  reference: "",
  paid_on: new Date().toISOString().slice(0, 10),
  note: "",
};

function formatCurrency(amount, currency = "INR") {
  return `${currency} ${Number(amount || 0).toFixed(2)}`;
}

function buildRazorpayReceipt(invoice) {
  const invoicePart = String(invoice?.id || "invoice").replace(/[^a-zA-Z0-9]/g, "").slice(0, 12);
  const timePart = Date.now().toString().slice(-8);
  return `EDX${invoicePart}${timePart}`.slice(0, 40);
}

function todayString() {
  return new Date().toISOString().slice(0, 10);
}

function uniqueClassSectionRows(enrollments = []) {
  const seen = new Set();

  return enrollments
    .filter((enrollment) => String(enrollment.status || "").toLowerCase() !== "dropped")
    .map((enrollment) => ({
      key: `${enrollment.class_name || ""}__${enrollment.section_name || ""}`,
      className: enrollment.class_name || "",
      sectionName: enrollment.section_name || "",
    }))
    .filter((entry) => {
      if (!entry.className || seen.has(entry.key)) {
        return false;
      }
      seen.add(entry.key);
      return true;
    })
    .sort((left, right) => `${left.className}-${left.sectionName}`.localeCompare(`${right.className}-${right.sectionName}`));
}

function buildClassSectionCatalog(enrollments = []) {
  const catalog = new Map();

  enrollments
    .filter((enrollment) => String(enrollment.status || "").toLowerCase() !== "dropped")
    .forEach((enrollment) => {
      const className = String(enrollment.class_name || "").trim();
      const sectionName = String(enrollment.section_name || "").trim();
      const studentEmail = String(enrollment.student_email || enrollment.studentEmail || enrollment.created_by || "").trim().toLowerCase();

      if (!className || !studentEmail) {
        return;
      }

      if (!catalog.has(className)) {
        catalog.set(className, {
          className,
          total: 0,
          sections: new Map(),
          seenStudents: new Set(),
        });
      }

      const entry = catalog.get(className);
      if (!entry.seenStudents.has(studentEmail)) {
        entry.seenStudents.add(studentEmail);
        entry.total += 1;
      }

      const sectionKey = sectionName || "";
      if (!entry.sections.has(sectionKey)) {
        entry.sections.set(sectionKey, {
          sectionName,
          total: 0,
          seenStudents: new Set(),
        });
      }

      const sectionEntry = entry.sections.get(sectionKey);
      if (!sectionEntry.seenStudents.has(studentEmail)) {
        sectionEntry.seenStudents.add(studentEmail);
        sectionEntry.total += 1;
      }
    });

  return Array.from(catalog.values())
    .map((entry) => ({
      className: entry.className,
      total: entry.total,
      sections: Array.from(entry.sections.values())
        .map((section) => ({
          sectionName: section.sectionName,
          total: section.total,
        }))
        .sort((left, right) => String(left.sectionName || "").localeCompare(String(right.sectionName || ""))),
    }))
    .sort((left, right) => left.className.localeCompare(right.className));
}

function FeeInvoiceCard({
  invoice,
  role,
  onSelect,
  onReminder,
  onPrint,
  onPayOnline,
  onlineEnabled,
  onlinePending,
  selected,
}) {
  const latestPayment = invoice.payments?.at(-1);

  return (
    <div
      className={`rounded-2xl border p-4 transition-all ${
        selected ? "border-blue-300 bg-blue-50 shadow-sm" : "border-slate-200 bg-white"
      }`}
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="font-semibold text-slate-900">{invoice.title}</p>
          <p className="text-sm text-slate-500">
            {invoice.student_name || invoice.student_email} {invoice.class_name ? `- ${invoice.class_name}` : ""}
            {invoice.section_name ? ` / ${invoice.section_name}` : ""}
          </p>
        </div>
        <Badge className={getFeeStatusBadgeClass(invoice.status)}>{invoice.status}</Badge>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-4">
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-xs text-slate-500">Total</p>
          <p className="mt-1 font-semibold text-slate-900">{formatCurrency(invoice.amount_due, invoice.currency)}</p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-xs text-slate-500">Paid</p>
          <p className="mt-1 font-semibold text-slate-900">{formatCurrency(invoice.amount_paid, invoice.currency)}</p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-xs text-slate-500">Balance</p>
          <p className="mt-1 font-semibold text-slate-900">{formatCurrency(invoice.balance_due, invoice.currency)}</p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-xs text-slate-500">Due Date</p>
          <p className="mt-1 font-semibold text-slate-900">{invoice.due_date || "Not set"}</p>
        </div>
      </div>

      <div className="mt-3 text-sm text-slate-500">
        {invoice.term_name ? <p>Term: {invoice.term_name}</p> : null}
        {invoice.description ? <p className="mt-1">{invoice.description}</p> : null}
        {invoice.reminder_count > 0 ? (
          <p className="mt-1">
            Reminders sent: {invoice.reminder_count} {invoice.last_reminder_at ? `- last on ${invoice.last_reminder_at.slice(0, 10)}` : ""}
          </p>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {role === "admin" ? (
          <Button type="button" variant={selected ? "default" : "outline"} size="sm" onClick={() => onSelect(invoice.id)}>
            <CreditCard className="mr-2 h-4 w-4" />
            Record Payment
          </Button>
        ) : null}
        {onlineEnabled && invoice.status !== "paid" ? (
          <Button type="button" variant="outline" size="sm" onClick={() => onPayOnline(invoice)} disabled={onlinePending}>
            {onlinePending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
            {onlinePending ? "Opening Checkout" : "Pay with Razorpay"}
          </Button>
        ) : null}
        {role === "admin" && invoice.status !== "paid" ? (
          <Button type="button" variant="outline" size="sm" onClick={() => onReminder(invoice)}>
            <BellRing className="mr-2 h-4 w-4" />
            Send Reminder
          </Button>
        ) : null}
        {latestPayment ? (
          <Button type="button" variant="outline" size="sm" onClick={() => onPrint(invoice, latestPayment)}>
            <Printer className="mr-2 h-4 w-4" />
            Print Receipt
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export default function Fees() {
  const { user } = useAuth();
  const role = normalizeRole(user?.role);
  const queryClient = useQueryClient();
  const { enrollments } = useAcademicEntities();
  const [statusMessage, setStatusMessage] = useState("");
  const [scheduleForm, setScheduleForm] = useState(defaultScheduleForm);
  const [paymentForm, setPaymentForm] = useState(defaultPaymentForm);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [onlinePaymentInvoiceId, setOnlinePaymentInvoiceId] = useState("");

  const { data: schedules = [] } = useQuery({
    queryKey: ["fee-schedules"],
    queryFn: listFeeSchedules,
    initialData: [],
  });

  const { data: allInvoices = [] } = useQuery({
    queryKey: ["fee-invoices"],
    queryFn: listFeeInvoices,
    initialData: [],
  });

  const { data: razorpayConfig = { enabled: false, keyId: "", companyName: "EduTrackX", webhookEnabled: false } } = useQuery({
    queryKey: ["razorpay-config"],
    queryFn: payments.getRazorpayConfig,
    initialData: { enabled: false, keyId: "", companyName: "EduTrackX", webhookEnabled: false },
    retry: false,
  });

  useEffect(() => {
    const sync = () => {
      queryClient.invalidateQueries({ queryKey: ["fee-schedules"] });
      queryClient.invalidateQueries({ queryKey: ["fee-invoices"] });
    };

    window.addEventListener("focus", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("focus", sync);
      window.removeEventListener("storage", sync);
    };
  }, [queryClient]);

  const visibleInvoices = useMemo(
    () => filterFeeInvoicesForRole({ invoices: allInvoices, role, user }),
    [allInvoices, role, user]
  );

  const filteredInvoices = useMemo(() => {
    if (statusFilter === "all") {
      return visibleInvoices;
    }
    return visibleInvoices.filter((invoice) => invoice.status === statusFilter);
  }, [visibleInvoices, statusFilter]);

  const summary = useMemo(() => summarizeFeeInvoices(visibleInvoices), [visibleInvoices]);
  const classSectionCatalog = useMemo(() => buildClassSectionCatalog(enrollments), [enrollments]);
  const classOptions = useMemo(() => uniqueClassSectionRows(enrollments), [enrollments]);
  const sectionOptions = useMemo(() => {
    const match = classSectionCatalog.find((entry) => entry.className === scheduleForm.class_name);
    return match?.sections || [];
  }, [classSectionCatalog, scheduleForm.class_name]);
  const matchingStudentCount = useMemo(() => {
    if (scheduleForm.scope === "student") {
      const targetEmail = String(scheduleForm.student_email || "").trim().toLowerCase();
      if (!targetEmail) return 0;

      return enrollments.some(
        (enrollment) =>
          String(enrollment.status || "").toLowerCase() !== "dropped" &&
          String(enrollment.student_email || enrollment.studentEmail || enrollment.created_by || "").trim().toLowerCase() === targetEmail,
      )
        ? 1
        : 0;
    }

    const className = String(scheduleForm.class_name || "").trim();
    const sectionName = String(scheduleForm.section_name || "").trim();
    if (!className) return 0;

    return enrollments.filter((enrollment) => {
      if (String(enrollment.status || "").toLowerCase() === "dropped") {
        return false;
      }

      const sameClass = String(enrollment.class_name || "").trim() === className;
      const sameSection = !sectionName || String(enrollment.section_name || "").trim() === sectionName;
      return sameClass && sameSection;
    }).length;
  }, [enrollments, scheduleForm.class_name, scheduleForm.scope, scheduleForm.section_name, scheduleForm.student_email]);
  const onlinePaymentsEnabled = Boolean(razorpayConfig?.enabled && razorpayConfig?.keyId);
  const selectedInvoice =
    filteredInvoices.find((invoice) => String(invoice.id) === String(selectedInvoiceId)) ||
    visibleInvoices.find((invoice) => String(invoice.id) === String(selectedInvoiceId)) ||
    null;

  useEffect(() => {
    if (role !== "admin") {
      return;
    }

    if (!selectedInvoiceId && filteredInvoices.length > 0) {
      setSelectedInvoiceId(filteredInvoices[0].id);
    }
  }, [role, selectedInvoiceId, filteredInvoices]);

  useEffect(() => {
    if (selectedInvoice) {
      setPaymentForm((current) => ({
        ...current,
        amount: selectedInvoice.balance_due ? String(selectedInvoice.balance_due) : current.amount,
      }));
    }
  }, [selectedInvoice]);

  const createScheduleMutation = useMutation({
    mutationFn: (payload) =>
      createFeeSchedule(
        {
          ...payload,
          created_by: user?.email || "",
          created_by_name: user?.full_name || "",
        },
        enrollments
      ),
    onSuccess: ({ invoices }) => {
      queryClient.invalidateQueries({ queryKey: ["fee-schedules"] });
      queryClient.invalidateQueries({ queryKey: ["fee-invoices"] });
      setScheduleForm(defaultScheduleForm);
      setStatusMessage(`Fee schedule created for ${invoices.length} student${invoices.length === 1 ? "" : "s"}.`);
      if (invoices[0]?.id) {
        setSelectedInvoiceId(invoices[0].id);
      }
    },
    onError: (error) => setStatusMessage(error?.message || "Fee schedule could not be created."),
  });

  const paymentMutation = useMutation({
    mutationFn: ({ invoiceId, payload }) =>
      recordFeePayment(invoiceId, {
        ...payload,
        recorded_by: user?.email || "",
        recorded_by_name: user?.full_name || "",
      }),
    onSuccess: ({ invoice, payment }) => {
      queryClient.invalidateQueries({ queryKey: ["fee-invoices"] });
      setPaymentForm(defaultPaymentForm);
      setStatusMessage(`Payment recorded with receipt ${payment.receipt_number}.`);
      setSelectedInvoiceId(invoice.id);
    },
    onError: (error) => setStatusMessage(error?.message || "Payment could not be recorded."),
  });

  const reminderMutation = useMutation({
    mutationFn: (invoice) =>
      sendFeeReminder(invoice.id, {
        by_email: user?.email || "",
      }),
    onSuccess: async (invoice) => {
      queryClient.invalidateQueries({ queryKey: ["fee-invoices"] });
      const targetEmail = invoice?.parent_email || invoice?.student_email || "";
      const reminderText = `${invoice?.title || "Fee"} payment is due on ${invoice?.due_date || "the due date"}. Remaining balance: ${formatCurrency(invoice?.amount_due - invoice?.amount_paid, invoice?.currency)}.`;

      try {
        if (targetEmail) {
          await entities.SystemNotification.create({
            title: "Fee payment reminder",
            message: reminderText,
            audience: "parents",
            target_email: targetEmail,
            channel: "in_app",
            status: "published",
          });
          await entities.NotificationDeliveryLog.create({
            channel: "in_app",
            status: "queued",
            target_email: targetEmail,
            title: "Fee payment reminder",
            message: reminderText,
          });
        }
      } catch {
        // Best effort only. Shared fee state is still updated even if notifications are unavailable.
      }

      setStatusMessage("Fee reminder logged.");
    },
    onError: (error) => setStatusMessage(error?.message || "Fee reminder could not be sent."),
  });

  const latestPayments = useMemo(
    () =>
      visibleInvoices
        .flatMap((invoice) =>
          (invoice.payments || []).map((payment) => ({
            payment,
            invoice,
          }))
        )
        .sort((left, right) => String(right.payment.created_date || "").localeCompare(String(left.payment.created_date || "")))
        .slice(0, 6),
    [visibleInvoices]
  );

  function handleScheduleChange(key, value) {
    setStatusMessage("");
    setScheduleForm((current) => {
      if (key === "scope") {
        return {
          ...current,
          scope: value,
          class_name: value === "student" ? "" : current.class_name,
          section_name: value === "student" ? "" : current.section_name,
          student_email: value === "student" ? current.student_email : "",
          student_name: value === "student" ? current.student_name : "",
          parent_email: value === "student" ? current.parent_email : "",
        };
      }

      if (key === "class_name") {
        const selectedClass = classSectionCatalog.find((entry) => entry.className === value);
        const nextSections = selectedClass?.sections || [];
        const currentSectionStillValid = nextSections.some(
          (section) => String(section.sectionName || "") === String(current.section_name || ""),
        );

        return {
          ...current,
          class_name: value,
          section_name: currentSectionStillValid ? current.section_name : "",
        };
      }

      return { ...current, [key]: value };
    });
  }

  function handleCreateSchedule(event) {
    event.preventDefault();
    createScheduleMutation.mutate(scheduleForm);
  }

  function handleRecordPayment(event) {
    event.preventDefault();
    if (!selectedInvoice) {
      setStatusMessage("Select an invoice before recording a payment.");
      return;
    }

    paymentMutation.mutate({
      invoiceId: selectedInvoice.id,
      payload: paymentForm,
    });
  }

  async function handleOnlinePayment(invoice) {
    if (!onlinePaymentsEnabled) {
      setStatusMessage("Razorpay is not configured yet. Add server payment keys first.");
      return;
    }

    try {
      setStatusMessage("");
      setOnlinePaymentInvoiceId(invoice.id);

      const scriptLoaded = await payments.loadRazorpayCheckoutScript();
      if (!scriptLoaded) {
        throw new Error("Razorpay checkout could not be loaded. Check your internet connection or browser extensions and try again.");
      }

      const order = await payments.createRazorpayOrder({
        amount: invoice.balance_due,
        currency: invoice.currency,
        receipt: buildRazorpayReceipt(invoice),
        notes: {
          invoice_id: String(invoice.id),
          fee_title: invoice.title,
          student_email: invoice.student_email,
          class_name: invoice.class_name,
          section_name: invoice.section_name,
        },
      });

      const razorpayCheckout = new window.Razorpay({
        key: razorpayConfig.keyId,
        amount: order.amount,
        currency: order.currency,
        name: razorpayConfig.companyName || user?.organization_name || "EduTrackX",
        description: `${invoice.title} fee payment`,
        order_id: order.id,
        prefill: {
          name: user?.full_name || invoice.student_name || "",
          email: user?.email || invoice.parent_email || invoice.student_email || "",
          contact: user?.phone || "",
        },
        notes: order.notes || {},
        theme: {
          color: "#2563eb",
        },
        handler: async (response) => {
          try {
            await payments.verifyRazorpayPayment(response);
            await paymentMutation.mutateAsync({
              invoiceId: invoice.id,
              payload: {
                amount: invoice.balance_due,
                method: "razorpay",
                reference: response.razorpay_payment_id,
                paid_on: todayString(),
                note: "Online payment verified through Razorpay checkout.",
                gateway_provider: "razorpay",
                gateway_order_id: response.razorpay_order_id,
                gateway_payment_id: response.razorpay_payment_id,
                gateway_signature: response.razorpay_signature,
                verified: true,
                recorded_by: user?.email || "",
                recorded_by_name: user?.full_name || "",
              },
            });
            setStatusMessage("Online payment verified and recorded successfully.");
          } catch (error) {
            setStatusMessage(error?.message || "Razorpay payment succeeded, but the payment record could not be verified.");
          } finally {
            setOnlinePaymentInvoiceId("");
          }
        },
        modal: {
          ondismiss: () => {
            setOnlinePaymentInvoiceId("");
            setStatusMessage("Online payment was closed before completion.");
          },
        },
      });

      razorpayCheckout.on("payment.failed", (event) => {
        setOnlinePaymentInvoiceId("");
        setStatusMessage(event?.error?.description || "Razorpay payment failed. Please try again.");
      });

      razorpayCheckout.open();
    } catch (error) {
      setOnlinePaymentInvoiceId("");
      setStatusMessage(error?.message || "Online payment could not be started.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-3xl font-bold text-transparent">
          Fee Management
        </h1>
        <p className="mt-1 text-slate-600">
          Admins can create schedules and record payments, while students and parents can track due amounts, reminders, and receipts.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          title="Total Due"
          value={formatCurrency(summary.total_due)}
          subtitle="Across visible invoices"
          icon={IndianRupee}
          color="from-blue-500 to-indigo-600"
        />
        <StatsCard
          title="Collected"
          value={formatCurrency(summary.total_paid)}
          subtitle={`${summary.paid} fully paid`}
          icon={Wallet}
          color="from-emerald-500 to-teal-600"
        />
        <StatsCard
          title="Outstanding"
          value={formatCurrency(summary.total_balance)}
          subtitle={`${summary.pending + summary.partial + summary.overdue} invoices need action`}
          icon={CreditCard}
          color="from-amber-500 to-orange-600"
        />
        <StatsCard
          title="Overdue"
          value={summary.overdue}
          subtitle="Invoices past the due date"
          icon={CalendarDays}
          color="from-rose-500 to-red-600"
        />
      </div>

      <Card className="bg-white/80 backdrop-blur-sm">
        <CardContent className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-900">Online Fee Checkout</p>
            <p className="mt-1 text-sm text-slate-500">
              {onlinePaymentsEnabled
                ? `Offline fee tracking stays active, and Razorpay online checkout is ready through ${razorpayConfig.companyName || "EduTrackX"}. ${razorpayConfig.webhookEnabled ? "Webhook verification is configured for provider callbacks." : "Add RAZORPAY_WEBHOOK_SECRET to verify provider callbacks."}`
                : role === "admin"
                  ? "Offline fee tracking is active. Razorpay online checkout will unlock after the server loads RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET."
                  : "Offline fee tracking is active. Online checkout is not available yet for this school account."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge className="bg-slate-100 text-slate-700">
              Offline Tracking Active
            </Badge>
            <Badge className={onlinePaymentsEnabled ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}>
              {onlinePaymentsEnabled ? "Razorpay Enabled" : "Razorpay Setup Required"}
            </Badge>
            {onlinePaymentsEnabled ? (
              <Badge className={razorpayConfig.webhookEnabled ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-600"}>
                {razorpayConfig.webhookEnabled ? "Webhook Ready" : "Webhook Pending"}
              </Badge>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {role === "admin" ? (
        <div className="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Create Fee Schedule</CardTitle>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={handleCreateSchedule}>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="fee_title">Fee Title</Label>
                    <Input
                      id="fee_title"
                      value={scheduleForm.title}
                      onChange={(event) => handleScheduleChange("title", event.target.value)}
                      placeholder="Tuition Fee - Term 1"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="fee_term">Term</Label>
                    <Input
                      id="fee_term"
                      value={scheduleForm.term_name}
                      onChange={(event) => handleScheduleChange("term_name", event.target.value)}
                      placeholder="2026 Term 1"
                    />
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="fee_category">Category</Label>
                    <select
                      id="fee_category"
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                      value={scheduleForm.category}
                      onChange={(event) => handleScheduleChange("category", event.target.value)}
                    >
                      <option value="tuition">Tuition</option>
                      <option value="exam">Exam</option>
                      <option value="transport">Transport</option>
                      <option value="library">Library</option>
                      <option value="misc">Miscellaneous</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="fee_scope">Scope</Label>
                    <select
                      id="fee_scope"
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                      value={scheduleForm.scope}
                      onChange={(event) => handleScheduleChange("scope", event.target.value)}
                    >
                      <option value="class_section">Whole class / section</option>
                      <option value="student">Single student</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="fee_amount">Amount</Label>
                    <Input
                      id="fee_amount"
                      type="number"
                      min="0"
                      step="0.01"
                      value={scheduleForm.amount_due}
                      onChange={(event) => handleScheduleChange("amount_due", event.target.value)}
                      placeholder="15000"
                    />
                  </div>
                </div>

                {scheduleForm.scope === "student" ? (
                  <div className="grid gap-4 md:grid-cols-3">
                    <div className="space-y-2">
                      <Label htmlFor="fee_student_email">Student Email</Label>
                      <Input
                        id="fee_student_email"
                        value={scheduleForm.student_email}
                        onChange={(event) => handleScheduleChange("student_email", event.target.value)}
                        placeholder="student@example.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="fee_student_name">Student Name</Label>
                      <Input
                        id="fee_student_name"
                        value={scheduleForm.student_name}
                        onChange={(event) => handleScheduleChange("student_name", event.target.value)}
                        placeholder="Student Name"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="fee_parent_email">Parent Email</Label>
                      <Input
                        id="fee_parent_email"
                        value={scheduleForm.parent_email}
                        onChange={(event) => handleScheduleChange("parent_email", event.target.value)}
                        placeholder="parent@example.com"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-3">
                    <div className="space-y-2">
                      <Label htmlFor="fee_class_name">Class</Label>
                      <select
                        id="fee_class_name"
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                        value={scheduleForm.class_name}
                        onChange={(event) => handleScheduleChange("class_name", event.target.value)}
                      >
                        <option value="">Select class</option>
                        {classSectionCatalog.map((option) => (
                          <option key={option.className} value={option.className}>
                            {option.className} ({option.total} active)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="fee_section_name">Section</Label>
                      <select
                        id="fee_section_name"
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                        value={scheduleForm.section_name}
                        onChange={(event) => handleScheduleChange("section_name", event.target.value)}
                        disabled={!scheduleForm.class_name}
                      >
                        <option value="">
                          {scheduleForm.class_name ? "All active sections" : "Select class first"}
                        </option>
                        {sectionOptions.map((option) => (
                          <option key={`${scheduleForm.class_name}-${option.sectionName || "general"}`} value={option.sectionName}>
                            {option.sectionName || "General"} ({option.total} active)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="fee_due_date">Due Date</Label>
                      <Input
                        id="fee_due_date"
                        type="date"
                        value={scheduleForm.due_date}
                        onChange={(event) => handleScheduleChange("due_date", event.target.value)}
                      />
                    </div>
                  </div>
                )}

                {scheduleForm.scope === "student" ? (
                  <div className="space-y-2">
                    <Label htmlFor="fee_due_date_student">Due Date</Label>
                    <Input
                      id="fee_due_date_student"
                      type="date"
                      value={scheduleForm.due_date}
                      onChange={(event) => handleScheduleChange("due_date", event.target.value)}
                    />
                  </div>
                ) : null}

                <div className="space-y-2">
                  <Label htmlFor="fee_description">Description</Label>
                  <Textarea
                    id="fee_description"
                    value={scheduleForm.description}
                    onChange={(event) => handleScheduleChange("description", event.target.value)}
                    rows={4}
                    placeholder="Optional note about what this fee covers."
                  />
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
                  <p className="font-semibold text-slate-900">
                    {scheduleForm.scope === "student" ? "Matched active student" : "Matched active students"}: {matchingStudentCount}
                  </p>
                  {scheduleForm.scope === "student" ? (
                    <p className="mt-1 text-slate-500">
                      Enter the exact student email used in the student account or enrollment record.
                    </p>
                  ) : scheduleForm.class_name ? (
                    <p className="mt-1 text-slate-500">
                      {matchingStudentCount > 0
                        ? `Invoices will be created for ${matchingStudentCount} active student${matchingStudentCount === 1 ? "" : "s"} in ${scheduleForm.class_name}${scheduleForm.section_name ? ` / ${scheduleForm.section_name}` : ""}.`
                        : `No active students are currently enrolled in ${scheduleForm.class_name}${scheduleForm.section_name ? ` / ${scheduleForm.section_name}` : ""}.`}
                    </p>
                  ) : (
                    <p className="mt-1 text-slate-500">Choose a class and optional section to preview the students who will receive this fee.</p>
                  )}
                </div>

                {statusMessage ? <p className="text-sm text-slate-500">{statusMessage}</p> : null}

                <Button
                  type="submit"
                  disabled={createScheduleMutation.isPending || matchingStudentCount === 0}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Create Schedule
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="bg-white/80 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Record Payment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {selectedInvoice ? (
                <>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="font-semibold text-slate-900">{selectedInvoice.title}</p>
                    <p className="text-sm text-slate-500">{selectedInvoice.student_name || selectedInvoice.student_email}</p>
                    <div className="mt-3 grid gap-3 md:grid-cols-3">
                      <div>
                        <p className="text-xs text-slate-500">Due</p>
                        <p className="font-semibold text-slate-900">{formatCurrency(selectedInvoice.amount_due, selectedInvoice.currency)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Paid</p>
                        <p className="font-semibold text-slate-900">{formatCurrency(selectedInvoice.amount_paid, selectedInvoice.currency)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Balance</p>
                        <p className="font-semibold text-slate-900">{formatCurrency(selectedInvoice.balance_due, selectedInvoice.currency)}</p>
                      </div>
                    </div>
                  </div>

                  <form className="space-y-4" onSubmit={handleRecordPayment}>
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="payment_amount">Amount</Label>
                        <Input
                          id="payment_amount"
                          type="number"
                          min="0"
                          step="0.01"
                          value={paymentForm.amount}
                          onChange={(event) => setPaymentForm((current) => ({ ...current, amount: event.target.value }))}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="payment_method">Method</Label>
                        <select
                          id="payment_method"
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                          value={paymentForm.method}
                          onChange={(event) => setPaymentForm((current) => ({ ...current, method: event.target.value }))}
                        >
                          <option value="cash">Cash</option>
                          <option value="upi">UPI</option>
                          <option value="bank_transfer">Bank Transfer</option>
                          <option value="card">Card</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="payment_reference">Reference</Label>
                        <Input
                          id="payment_reference"
                          value={paymentForm.reference}
                          onChange={(event) => setPaymentForm((current) => ({ ...current, reference: event.target.value }))}
                          placeholder="Txn / voucher / receipt ref"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="payment_date">Payment Date</Label>
                        <Input
                          id="payment_date"
                          type="date"
                          value={paymentForm.paid_on}
                          onChange={(event) => setPaymentForm((current) => ({ ...current, paid_on: event.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="payment_note">Note</Label>
                      <Textarea
                        id="payment_note"
                        value={paymentForm.note}
                        onChange={(event) => setPaymentForm((current) => ({ ...current, note: event.target.value }))}
                        rows={3}
                        placeholder="Optional payment note"
                      />
                    </div>

                    <Button type="submit" disabled={paymentMutation.isPending}>
                      <Receipt className="mr-2 h-4 w-4" />
                      Record Payment
                    </Button>
                  </form>
                </>
              ) : (
                <p className="text-sm text-slate-500">Select an invoice from the list to record a payment.</p>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <CardTitle>Invoices</CardTitle>
              <div className="flex flex-wrap gap-2">
                {[
                  ["all", "All"],
                  ["pending", "Pending"],
                  ["partial", "Partial"],
                  ["overdue", "Overdue"],
                  ["paid", "Paid"],
                ].map(([value, label]) => (
                  <Button
                    key={value}
                    type="button"
                    size="sm"
                    variant={statusFilter === value ? "default" : "outline"}
                    onClick={() => setStatusFilter(value)}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {filteredInvoices.length > 0 ? (
              filteredInvoices.map((invoice) => (
                <FeeInvoiceCard
                  key={invoice.id}
                  invoice={invoice}
                  role={role}
                  selected={String(invoice.id) === String(selectedInvoiceId)}
                  onSelect={setSelectedInvoiceId}
                  onReminder={(targetInvoice) => reminderMutation.mutate(targetInvoice)}
                  onPayOnline={handleOnlinePayment}
                  onlineEnabled={onlinePaymentsEnabled}
                  onlinePending={String(invoice.id) === String(onlinePaymentInvoiceId)}
                  onPrint={(targetInvoice, payment) =>
                    openFeeReceiptWindow({
                      invoice: targetInvoice,
                      payment,
                      organizationName: user?.organization_name || "EduTrackX",
                    })
                  }
                />
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
                No fee invoices are visible for this account yet.
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Recent Receipts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {latestPayments.length > 0 ? (
              latestPayments.map(({ payment, invoice }) => (
                <div key={payment.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="font-semibold text-slate-900">{invoice.student_name || invoice.student_email}</p>
                      <p className="text-sm text-slate-500">{invoice.title}</p>
                    </div>
                    <Badge className="bg-emerald-100 text-emerald-700">
                      {formatCurrency(payment.amount, invoice.currency)}
                    </Badge>
                  </div>
                  <div className="mt-3 text-sm text-slate-500">
                    <p>Receipt: {payment.receipt_number}</p>
                    <p>Method: {payment.method}</p>
                    <p>Date: {payment.paid_on || payment.created_date.slice(0, 10)}</p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={() =>
                      openFeeReceiptWindow({
                        invoice,
                        payment,
                        organizationName: user?.organization_name || "EduTrackX",
                      })
                    }
                  >
                    <Printer className="mr-2 h-4 w-4" />
                    Print Receipt
                  </Button>
                </div>
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
                No payments have been recorded yet.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {role === "admin" ? (
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Schedule History</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {schedules.length > 0 ? (
              schedules.slice(0, 8).map((schedule) => (
                <div key={schedule.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="font-semibold text-slate-900">{schedule.title}</p>
                      <p className="text-sm text-slate-500">
                        {schedule.scope === "student"
                          ? schedule.student_email || "Single student"
                          : [schedule.class_name, schedule.section_name].filter(Boolean).join(" / ")}
                      </p>
                    </div>
                    <Badge variant="outline" className="bg-white text-slate-600">
                      {schedule.invoice_count} invoice{schedule.invoice_count === 1 ? "" : "s"}
                    </Badge>
                  </div>
                  <div className="mt-3 grid gap-3 md:grid-cols-4 text-sm text-slate-500">
                    <div>Category: {schedule.category}</div>
                    <div>Term: {schedule.term_name || "General"}</div>
                    <div>Due: {schedule.due_date}</div>
                    <div>Amount: {formatCurrency(schedule.amount_due, schedule.currency)}</div>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No fee schedules created yet.</p>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

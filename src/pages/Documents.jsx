import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, FileText, GraduationCap, Printer, School, ShieldCheck, Sparkles } from "lucide-react";
import { entities } from "@/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import StatsCard from "@/components/dashboard/StatsCard";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/AuthContext";
import {
  buildDocumentStudentOptions,
  filterIssuedDocumentsForRole,
  getDocumentBadgeClass,
  issueCertificate,
  issueReportCard,
  listIssuedDocuments,
  openIssuedDocumentWindow,
  summarizeIssuedDocuments,
} from "@/lib/documents";
import { normalizeRole, useAcademicEntities } from "@/lib/portalData";

const certificateOptions = [
  { value: "academic_excellence", label: "Academic Excellence" },
  { value: "attendance_honors", label: "Attendance Honors" },
  { value: "leadership", label: "Leadership" },
  { value: "participation", label: "Participation" },
  { value: "course_completion", label: "Course Completion" },
];

function todayString() {
  return new Date().toISOString().slice(0, 10);
}

function formatPercent(value) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "N/A";
  }
  return `${Number(value).toFixed(1)}%`;
}

function formatGpa(value) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "N/A";
  }
  return Number(value).toFixed(2);
}

function buildDefaultForm(user) {
  return {
    document_type: "report_card",
    student_email: "",
    term_id: "",
    category: "academic_excellence",
    title: "",
    citation: "",
    remarks: "",
    issue_date: todayString(),
    signatory_name: user?.full_name || "",
    signatory_title: "Academic Office",
  };
}

function DocumentCard({ document, selected, onSelect, onPrint }) {
  const isCertificate = document.document_type === "certificate";

  return (
    <div
      className={`rounded-2xl border p-4 transition-all ${
        selected ? "border-blue-300 bg-blue-50 shadow-sm" : "border-slate-200 bg-white"
      }`}
    >
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-slate-900">{document.title}</p>
            <Badge className={getDocumentBadgeClass(document.document_type)}>
              {isCertificate ? "Certificate" : "Report Card"}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {document.student_name || document.student_email} {document.class_name ? `- ${document.class_name}` : ""}
            {document.section_name ? ` / ${document.section_name}` : ""}
          </p>
        </div>
        <Badge variant="outline" className="bg-white text-slate-600">
          {document.issue_date || "Issue date pending"}
        </Badge>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-xs text-slate-500">Term</p>
          <p className="mt-1 font-semibold text-slate-900">{document.term_name || "General"}</p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-xs text-slate-500">Average</p>
          <p className="mt-1 font-semibold text-slate-900">
            {formatPercent(document.academic_snapshot?.overall_average)}
          </p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-xs text-slate-500">{isCertificate ? "Recognition" : "GPA"}</p>
          <p className="mt-1 font-semibold text-slate-900">
            {isCertificate ? document.category.replace(/_/g, " ") : formatGpa(document.academic_snapshot?.gpa)}
          </p>
        </div>
      </div>

      <p className="mt-3 text-sm text-slate-500">{document.summary || document.citation || "Official document ready."}</p>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" variant={selected ? "default" : "outline"} size="sm" onClick={() => onSelect(document.id)}>
          {selected ? "Selected" : "Open"}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => onPrint(document)}>
          <Printer className="mr-2 h-4 w-4" />
          Print
        </Button>
      </div>
    </div>
  );
}

function DocumentPreview({ document }) {
  if (!document) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
        Select an issued document to preview the official summary.
      </div>
    );
  }

  const isCertificate = document.document_type === "certificate";

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-slate-200 bg-gradient-to-br from-white to-slate-50 p-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className={`rounded-2xl p-3 ${isCertificate ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"}`}>
                {isCertificate ? <Award className="h-6 w-6" /> : <FileText className="h-6 w-6" />}
              </div>
              <div>
                <p className="text-sm uppercase tracking-[0.2em] text-slate-400">
                  {isCertificate ? "Official Certificate" : "Official Report Card"}
                </p>
                <h3 className="text-2xl font-bold text-slate-900">{document.title}</h3>
              </div>
            </div>
            <p className="mt-4 text-slate-600">
              Issued for {document.student_name || document.student_email} on {document.issue_date}.
            </p>
          </div>
          <Badge className={getDocumentBadgeClass(document.document_type)}>
            {isCertificate ? "Certificate" : "Report Card"}
          </Badge>
        </div>

        <div className="mt-6 grid gap-3 md:grid-cols-4">
          <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
            <p className="text-xs text-slate-500">Overall Average</p>
            <p className="mt-1 text-xl font-semibold text-slate-900">
              {formatPercent(document.academic_snapshot?.overall_average)}
            </p>
          </div>
          <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
            <p className="text-xs text-slate-500">Attendance</p>
            <p className="mt-1 text-xl font-semibold text-slate-900">
              {formatPercent(document.academic_snapshot?.overall_attendance)}
            </p>
          </div>
          <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
            <p className="text-xs text-slate-500">GPA</p>
            <p className="mt-1 text-xl font-semibold text-slate-900">{formatGpa(document.academic_snapshot?.gpa)}</p>
          </div>
          <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">
            <p className="text-xs text-slate-500">Status</p>
            <p className="mt-1 text-xl font-semibold text-slate-900">
              {document.academic_snapshot?.risk_status || "On Track"}
            </p>
          </div>
        </div>
      </div>

      {isCertificate ? (
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Certificate Citation</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-lg leading-8 text-slate-700">{document.citation || document.summary}</p>
            <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">
              Signed by {document.signatory_name || "Academic Office"} - {document.signatory_title || "Authorized Signatory"}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Subject Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[680px]">
              <thead>
                <tr className="border-b border-slate-200 text-left text-sm text-slate-500">
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Average</th>
                  <th className="px-4 py-3">Grade</th>
                  <th className="px-4 py-3">Attendance</th>
                </tr>
              </thead>
              <tbody>
                {document.academic_snapshot?.subject_rows?.map((row) => (
                  <tr key={`${document.id}-${row.subject_id}`} className="border-b border-slate-100">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{row.subject_name}</p>
                      <p className="text-xs text-slate-500">{row.teacher_name || "Teacher not set"}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{row.subject_code || "-"}</td>
                    <td className="px-4 py-3 text-slate-700">{formatPercent(row.average_marks)}</td>
                    <td className="px-4 py-3 text-slate-700">{row.letter_grade || "N/A"}</td>
                    <td className="px-4 py-3 text-slate-700">{formatPercent(row.attendance_percentage)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
              {document.remarks || document.summary}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function Documents() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const role = normalizeRole(user?.role);
  const { subjects, marks, attendance, enrollments, terms } = useAcademicEntities();
  const [statusMessage, setStatusMessage] = useState("");
  const [documentFilter, setDocumentFilter] = useState("all");
  const [selectedDocumentId, setSelectedDocumentId] = useState("");
  const [form, setForm] = useState(() => buildDefaultForm(user));

  const { data: allDocuments = [] } = useQuery({
    queryKey: ["issued-documents"],
    queryFn: listIssuedDocuments,
    initialData: [],
  });

  useEffect(() => {
    const sync = () => {
      queryClient.invalidateQueries({ queryKey: ["issued-documents"] });
    };

    window.addEventListener("focus", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("focus", sync);
      window.removeEventListener("storage", sync);
    };
  }, [queryClient]);

  useEffect(() => {
    setForm((current) =>
      current.signatory_name
        ? current
        : {
            ...current,
            signatory_name: user?.full_name || "",
          }
    );
  }, [user?.full_name]);

  const studentOptions = useMemo(() => buildDocumentStudentOptions(enrollments), [enrollments]);
  const visibleDocuments = useMemo(
    () => filterIssuedDocumentsForRole({ documents: allDocuments, role, user }),
    [allDocuments, role, user]
  );
  const filteredDocuments = useMemo(() => {
    if (documentFilter === "all") {
      return visibleDocuments;
    }
    return visibleDocuments.filter((document) => document.document_type === documentFilter);
  }, [visibleDocuments, documentFilter]);
  const summary = useMemo(() => summarizeIssuedDocuments(visibleDocuments), [visibleDocuments]);
  const selectedStudent =
    studentOptions.find((student) => student.student_email === form.student_email) || studentOptions[0] || null;
  const selectedDocument =
    filteredDocuments.find((document) => String(document.id) === String(selectedDocumentId)) ||
    visibleDocuments.find((document) => String(document.id) === String(selectedDocumentId)) ||
    null;

  useEffect(() => {
    if (role === "admin" && !form.student_email && studentOptions[0]?.student_email) {
      setForm((current) => ({
        ...current,
        student_email: studentOptions[0].student_email,
      }));
    }
  }, [role, form.student_email, studentOptions]);

  useEffect(() => {
    if (!selectedDocumentId && filteredDocuments[0]?.id) {
      setSelectedDocumentId(filteredDocuments[0].id);
    }
  }, [selectedDocumentId, filteredDocuments]);

  const issueMutation = useMutation({
    mutationFn: async (payload) => {
      const context = {
        subjects,
        marks,
        attendance,
        enrollments,
        terms,
      };

      if (payload.document_type === "certificate") {
        return issueCertificate(payload, context);
      }

      return issueReportCard(payload, context);
    },
    onSuccess: async (document) => {
      queryClient.invalidateQueries({ queryKey: ["issued-documents"] });
      setSelectedDocumentId(document.id);
      setStatusMessage(`${document.title} issued successfully.`);
      setForm((current) => ({
        ...current,
        title: "",
        citation: "",
        remarks: "",
        issue_date: todayString(),
      }));

      try {
        const documentLabel = document.document_type === "certificate" ? "certificate" : "report card";
        const message = `${document.title} is now available in Documents.`;

        if (document.student_email) {
          await entities.SystemNotification.create({
            title: `New ${documentLabel} available`,
            message,
            audience: "students",
            target_email: document.student_email,
            channel: "in_app",
            status: "published",
          });
        }

        if (document.parent_email) {
          await entities.SystemNotification.create({
            title: `New ${documentLabel} available`,
            message: `${document.student_name || "Student"} has a new ${documentLabel} ready to view.`,
            audience: "parents",
            target_email: document.parent_email,
            channel: "in_app",
            status: "published",
          });
        }
      } catch {
        // Best effort. Document issuance should still succeed without notifications.
      }
    },
    onError: (error) => {
      setStatusMessage(error?.message || "Document could not be issued.");
    },
  });

  function handleFormChange(key, value) {
    setStatusMessage("");
    setForm((current) => ({ ...current, [key]: value }));
  }

  function handleIssueDocument(event) {
    event.preventDefault();
    issueMutation.mutate({
      ...form,
      issued_by: user?.email || "",
      issued_by_name: user?.full_name || "",
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-3xl font-bold text-transparent">
          Official Documents
        </h1>
        <p className="mt-1 text-slate-600">
          Issue formal report cards and certificates, then let students and parents view or print them from one place.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          title="Issued Documents"
          value={summary.total}
          subtitle="Visible to this account"
          icon={ShieldCheck}
          color="from-blue-500 to-indigo-600"
        />
        <StatsCard
          title="Report Cards"
          value={summary.report_cards}
          subtitle="Formal academic snapshots"
          icon={FileText}
          color="from-emerald-500 to-teal-600"
        />
        <StatsCard
          title="Certificates"
          value={summary.certificates}
          subtitle="Recognition and completion"
          icon={Award}
          color="from-amber-500 to-orange-600"
        />
        <StatsCard
          title="Students Covered"
          value={summary.students}
          subtitle="Unique student recipients"
          icon={GraduationCap}
          color="from-purple-500 to-fuchsia-600"
        />
      </div>

      {role === "admin" ? (
        <div className="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Issue Official Document</CardTitle>
            </CardHeader>
            <CardContent>
              <form className="space-y-4" onSubmit={handleIssueDocument}>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="document_type">Document Type</Label>
                    <select
                      id="document_type"
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                      value={form.document_type}
                      onChange={(event) => handleFormChange("document_type", event.target.value)}
                    >
                      <option value="report_card">Report Card</option>
                      <option value="certificate">Certificate</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="document_student">Student</Label>
                    <select
                      id="document_student"
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                      value={form.student_email}
                      onChange={(event) => handleFormChange("student_email", event.target.value)}
                    >
                      <option value="">Select student</option>
                      {studentOptions.map((student) => (
                        <option key={student.student_email || student.student_id} value={student.student_email}>
                          {student.student_name} - {[student.class_name, student.section_name].filter(Boolean).join(" / ") || "Class not set"}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="document_term">Term</Label>
                    <select
                      id="document_term"
                      className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                      value={form.term_id}
                      onChange={(event) => handleFormChange("term_id", event.target.value)}
                    >
                      <option value="">All Active Terms</option>
                      {terms.map((term) => (
                        <option key={term.id} value={term.id}>
                          {term.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="document_issue_date">Issue Date</Label>
                    <Input
                      id="document_issue_date"
                      type="date"
                      value={form.issue_date}
                      onChange={(event) => handleFormChange("issue_date", event.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="document_title">Custom Title</Label>
                    <Input
                      id="document_title"
                      value={form.title}
                      onChange={(event) => handleFormChange("title", event.target.value)}
                      placeholder={form.document_type === "certificate" ? "Optional certificate title" : "Optional report card title"}
                    />
                  </div>
                </div>

                {selectedStudent ? (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                    <div className="flex flex-wrap items-center gap-3">
                      <Badge className="bg-white text-slate-700">
                        <School className="mr-1 h-3 w-3" />
                        {[selectedStudent.class_name, selectedStudent.section_name].filter(Boolean).join(" / ") || "Class not set"}
                      </Badge>
                      <Badge className="bg-white text-slate-700">Roll No: {selectedStudent.roll_number || "-"}</Badge>
                      <Badge className="bg-white text-slate-700">Parent: {selectedStudent.parent_email || "Not linked"}</Badge>
                    </div>
                  </div>
                ) : null}

                {form.document_type === "certificate" ? (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="document_category">Certificate Type</Label>
                      <select
                        id="document_category"
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                        value={form.category}
                        onChange={(event) => handleFormChange("category", event.target.value)}
                      >
                        {certificateOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="document_citation">Citation</Label>
                      <Textarea
                        id="document_citation"
                        value={form.citation}
                        onChange={(event) => handleFormChange("citation", event.target.value)}
                        rows={4}
                        placeholder="Leave blank to use a smart default citation."
                      />
                    </div>
                  </>
                ) : (
                  <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
                    The report card will snapshot enrolled subjects, grades, GPA, and attendance for the selected term.
                  </div>
                )}

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="document_signatory_name">Signatory Name</Label>
                    <Input
                      id="document_signatory_name"
                      value={form.signatory_name}
                      onChange={(event) => handleFormChange("signatory_name", event.target.value)}
                      placeholder="Principal or Academic Head"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="document_signatory_title">Signatory Title</Label>
                    <Input
                      id="document_signatory_title"
                      value={form.signatory_title}
                      onChange={(event) => handleFormChange("signatory_title", event.target.value)}
                      placeholder="Academic Office"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="document_remarks">Remarks</Label>
                  <Textarea
                    id="document_remarks"
                    value={form.remarks}
                    onChange={(event) => handleFormChange("remarks", event.target.value)}
                    rows={4}
                    placeholder="Optional sign-off note or formal remark."
                  />
                </div>

                {statusMessage ? <p className="text-sm text-slate-500">{statusMessage}</p> : null}

                <Button type="submit" disabled={issueMutation.isPending}>
                  <Sparkles className="mr-2 h-4 w-4" />
                  {form.document_type === "certificate" ? "Issue Certificate" : "Issue Report Card"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="bg-white/80 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Current Preview</CardTitle>
            </CardHeader>
            <CardContent>
              <DocumentPreview document={selectedDocument} />
            </CardContent>
          </Card>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <CardTitle>Issued Documents</CardTitle>
              <div className="flex flex-wrap gap-2">
                {[
                  ["all", "All"],
                  ["report_card", "Report Cards"],
                  ["certificate", "Certificates"],
                ].map(([value, label]) => (
                  <Button
                    key={value}
                    type="button"
                    size="sm"
                    variant={documentFilter === value ? "default" : "outline"}
                    onClick={() => setDocumentFilter(value)}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {filteredDocuments.length > 0 ? (
              filteredDocuments.map((document) => (
                <DocumentCard
                  key={document.id}
                  document={document}
                  selected={String(document.id) === String(selectedDocumentId)}
                  onSelect={setSelectedDocumentId}
                  onPrint={(target) =>
                    openIssuedDocumentWindow({
                      document: target,
                      organizationName: user?.organization_name || "EduTrackX",
                    })
                  }
                />
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
                No official documents are visible for this account yet.
              </div>
            )}
          </CardContent>
        </Card>

        {role === "admin" ? null : (
          <Card className="bg-white/80 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Selected Document</CardTitle>
            </CardHeader>
            <CardContent>
              <DocumentPreview document={selectedDocument} />
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}


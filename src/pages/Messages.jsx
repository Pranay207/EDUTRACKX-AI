import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCheck,
  MessageSquareShare,
  Plus,
  Send,
  ShieldAlert,
  Sparkles,
  Users,
} from "lucide-react";
import { entities } from "@/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import StatsCard from "@/components/dashboard/StatsCard";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/AuthContext";
import { resolveParentEmailForStudent } from "@/lib/communication";
import {
  buildParentChildSnapshot,
  buildTeacherStudentDirectory,
  filterTeacherSubjects,
  normalizeId,
  normalizeRole,
  useAcademicEntities,
} from "@/lib/portalData";
import {
  buildParentTeacherMessageTemplates,
  createParentTeacherThread,
  escalateParentTeacherThread,
  getCounterpartyEmail,
  getThreadCounterpartyLabel,
  getThreadReadReceipt,
  getThreadStudentLabel,
  getVisibleParentTeacherThreads,
  listParentTeacherMessages,
  listParentTeacherThreads,
  markParentTeacherThreadRead,
  resolveParentTeacherThread,
  sendParentTeacherMessage,
  syncLegacyParentCommunicationLogs,
  threadHasUnreadForUser,
} from "@/lib/messages";

function ThreadListItem({ thread, isActive, unread, onSelect, role }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(thread.id)}
      className={`w-full rounded-2xl border p-4 text-left transition-all ${
        isActive ? "border-blue-300 bg-blue-50 shadow-sm" : "border-slate-200 bg-white hover:border-slate-300"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-slate-900">{getThreadCounterpartyLabel(thread, role)}</p>
          <p className="text-sm text-slate-500">{getThreadStudentLabel(thread)}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {unread ? <Badge className="bg-blue-100 text-blue-700">Unread</Badge> : null}
          {thread.escalated_to_admin ? <Badge className="bg-amber-100 text-amber-700">Escalated</Badge> : null}
        </div>
      </div>
      <p className="mt-3 line-clamp-2 text-sm text-slate-600">{thread.last_message_preview || "No messages yet."}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">
        <span>{thread.subject_name || "General"}</span>
        <span>-</span>
        <span>{new Date(thread.last_message_at || thread.created_date || Date.now()).toLocaleString()}</span>
      </div>
    </button>
  );
}

function MessageBubble({ message, isOwn }) {
  return (
    <div className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 ${
          isOwn ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-800"
        }`}
      >
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs opacity-80">
          <span className="font-semibold">{message.sender_name || message.sender_email || "Sender"}</span>
          <span className="rounded-full bg-black/10 px-2 py-0.5 uppercase tracking-wide">
            {message.sender_role || "message"}
          </span>
          <span>{new Date(message.created_date || Date.now()).toLocaleString()}</span>
        </div>
        <p className="whitespace-pre-wrap text-sm leading-6">{message.body}</p>
      </div>
    </div>
  );
}

export default function Messages() {
  const { user } = useAuth();
  const role = normalizeRole(user?.role);
  const queryClient = useQueryClient();
  const academic = useAcademicEntities();
  const { subjects, enrollments, marks, attendance } = academic;
  const teacherSubjects = useMemo(() => filterTeacherSubjects(subjects, user), [subjects, user]);
  const teacherStudents = useMemo(
    () =>
      buildTeacherStudentDirectory({
        subjects,
        teacherSubjects,
        enrollments,
        marks,
        attendance,
      }),
    [subjects, teacherSubjects, enrollments, marks, attendance]
  );
  const childSnapshot = role === "parent" ? buildParentChildSnapshot({ user, ...academic }) : null;
  const [selectedThreadId, setSelectedThreadId] = useState("");
  const [threadFilter, setThreadFilter] = useState("all");
  const [replyText, setReplyText] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [escalationReason, setEscalationReason] = useState("");
  const [teacherStudentKey, setTeacherStudentKey] = useState("");
  const [teacherSubjectId, setTeacherSubjectId] = useState("");
  const [teacherParentEmail, setTeacherParentEmail] = useState("");
  const [teacherNewMessage, setTeacherNewMessage] = useState("");
  const [parentSubjectId, setParentSubjectId] = useState("");
  const [parentNewMessage, setParentNewMessage] = useState("");

  const { data: legacyLogs = [] } = useQuery({
    queryKey: ["parent-communication-log"],
    queryFn: () => entities.ParentCommunicationLog.list("-created_date"),
    initialData: [],
  });

  const { data: allThreads = [] } = useQuery({
    queryKey: ["parent-teacher-threads"],
    queryFn: listParentTeacherThreads,
    initialData: [],
  });

  const { data: selectedMessages = [] } = useQuery({
    queryKey: ["parent-teacher-messages", selectedThreadId],
    queryFn: () => listParentTeacherMessages(selectedThreadId),
    enabled: Boolean(selectedThreadId),
    initialData: [],
  });

  useEffect(() => {
    const syncLegacy = async () => {
      const imported = await syncLegacyParentCommunicationLogs(legacyLogs);
      if (imported > 0) {
        queryClient.invalidateQueries({ queryKey: ["parent-teacher-threads"] });
      }
    };

    syncLegacy();
  }, [legacyLogs, queryClient]);

  useEffect(() => {
    const sync = () => {
      queryClient.invalidateQueries({ queryKey: ["parent-teacher-threads"] });
      if (selectedThreadId) {
        queryClient.invalidateQueries({ queryKey: ["parent-teacher-messages", selectedThreadId] });
      }
    };

    window.addEventListener("focus", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("focus", sync);
      window.removeEventListener("storage", sync);
    };
  }, [queryClient, selectedThreadId]);

  useEffect(() => {
    if (role !== "teacher" || teacherStudents.length === 0) {
      return;
    }

    if (!teacherStudentKey || !teacherStudents.some((student) => student.studentKey === teacherStudentKey)) {
      setTeacherStudentKey(teacherStudents[0].studentKey);
    }
  }, [role, teacherStudents, teacherStudentKey]);

  const selectedTeacherStudent = teacherStudents.find((student) => student.studentKey === teacherStudentKey) || null;
  const teacherStudentSubjects = selectedTeacherStudent?.subjects || [];

  useEffect(() => {
    if (role !== "teacher" || !selectedTeacherStudent) {
      return;
    }

    const firstSubjectId = normalizeId(teacherStudentSubjects[0]?.subject?.id);
    if (!teacherSubjectId || !teacherStudentSubjects.some((row) => normalizeId(row.subject?.id) === normalizeId(teacherSubjectId))) {
      setTeacherSubjectId(firstSubjectId);
    }

    setTeacherParentEmail(resolveParentEmailForStudent(selectedTeacherStudent, enrollments));
  }, [role, selectedTeacherStudent, teacherStudentSubjects, teacherSubjectId, enrollments]);

  useEffect(() => {
    if (role !== "parent" || !childSnapshot?.linked) {
      return;
    }

    if (!parentSubjectId || !childSnapshot.childSubjects.some((subject) => normalizeId(subject.id) === normalizeId(parentSubjectId))) {
      setParentSubjectId(normalizeId(childSnapshot.childSubjects[0]?.id));
    }
  }, [role, childSnapshot, parentSubjectId]);

  const visibleThreads = useMemo(
    () => getVisibleParentTeacherThreads({ threads: allThreads, user }),
    [allThreads, user]
  );

  const filteredThreads = useMemo(() => {
    if (threadFilter === "escalated") {
      return visibleThreads.filter((thread) => thread.escalated_to_admin);
    }

    if (threadFilter === "unread") {
      return visibleThreads.filter((thread) => threadHasUnreadForUser(thread, user?.email));
    }

    return visibleThreads;
  }, [threadFilter, visibleThreads, user?.email]);

  useEffect(() => {
    if (filteredThreads.length === 0) {
      setSelectedThreadId("");
      return;
    }

    if (!selectedThreadId || !filteredThreads.some((thread) => String(thread.id) === String(selectedThreadId))) {
      setSelectedThreadId(filteredThreads[0].id);
    }
  }, [filteredThreads, selectedThreadId]);

  const selectedThread = filteredThreads.find((thread) => String(thread.id) === String(selectedThreadId)) || null;
  const unreadCount = visibleThreads.filter((thread) => threadHasUnreadForUser(thread, user?.email)).length;
  const escalatedCount = visibleThreads.filter((thread) => thread.escalated_to_admin).length;
  const repliedTodayCount = visibleThreads.filter((thread) => String(thread.last_message_at || "").slice(0, 10) === new Date().toISOString().slice(0, 10)).length;
  const currentTemplates = selectedThread
    ? buildParentTeacherMessageTemplates({
        studentName: selectedThread.student_name,
        subjectName: selectedThread.subject_name,
      })[role] || []
    : [];

  useEffect(() => {
    if (!selectedThreadId || !user?.email) {
      return;
    }

    markParentTeacherThreadRead(selectedThreadId, user.email).then(() => {
      queryClient.invalidateQueries({ queryKey: ["parent-teacher-threads"] });
    });
  }, [selectedThreadId, user?.email, queryClient]);

  const createThreadMutation = useMutation({
    mutationFn: createParentTeacherThread,
    onSuccess: ({ thread }) => {
      queryClient.invalidateQueries({ queryKey: ["parent-teacher-threads"] });
      queryClient.invalidateQueries({ queryKey: ["parent-teacher-messages", thread.id] });
      setSelectedThreadId(thread.id);
      setStatusMessage("Conversation started.");
      setTeacherNewMessage("");
      setParentNewMessage("");
    },
    onError: (error) => setStatusMessage(error?.message || "Conversation could not be started."),
  });

  const sendReplyMutation = useMutation({
    mutationFn: sendParentTeacherMessage,
    onSuccess: ({ thread }) => {
      queryClient.invalidateQueries({ queryKey: ["parent-teacher-threads"] });
      queryClient.invalidateQueries({ queryKey: ["parent-teacher-messages", thread.id] });
      setReplyText("");
      setStatusMessage("Reply sent.");
    },
    onError: (error) => setStatusMessage(error?.message || "Reply could not be sent."),
  });

  const escalateMutation = useMutation({
    mutationFn: ({ threadId, reason }) =>
      escalateParentTeacherThread(threadId, {
        reason,
        by_email: user?.email || "",
        by_name: user?.full_name || "",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parent-teacher-threads"] });
      setEscalationReason("");
      setStatusMessage("Thread escalated to admin.");
    },
    onError: (error) => setStatusMessage(error?.message || "Thread could not be escalated."),
  });

  const resolveMutation = useMutation({
    mutationFn: (threadId) =>
      resolveParentTeacherThread(threadId, {
        by_email: user?.email || "",
        by_name: user?.full_name || "",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["parent-teacher-threads"] });
      setStatusMessage("Escalation resolved.");
    },
    onError: (error) => setStatusMessage(error?.message || "Escalation could not be resolved."),
  });

  const teacherSelectedSubject = teacherStudentSubjects.find(
    (row) => normalizeId(row.subject?.id) === normalizeId(teacherSubjectId)
  )?.subject;
  const parentSelectedSubject = childSnapshot?.childSubjects.find(
    (subject) => normalizeId(subject.id) === normalizeId(parentSubjectId)
  );

  function handleStartTeacherThread() {
    if (!selectedTeacherStudent || !teacherSelectedSubject) {
      setStatusMessage("Select a student and subject first.");
      return;
    }

    createThreadMutation.mutate({
      thread: {
        teacher_email: user?.email || "",
        teacher_name: user?.full_name || "",
        parent_email: teacherParentEmail,
        student_email: selectedTeacherStudent.studentEmail || "",
        student_name: selectedTeacherStudent.studentName || "",
        subject_id: teacherSelectedSubject.id,
        subject_name: teacherSelectedSubject.name,
        class_name: selectedTeacherStudent.className || "",
        section_name: selectedTeacherStudent.sectionName || "",
      },
      message: {
        sender_email: user?.email || "",
        sender_name: user?.full_name || "",
        sender_role: role,
        body: teacherNewMessage,
      },
    });
  }

  function handleStartParentThread() {
    if (!childSnapshot?.linked || !parentSelectedSubject) {
      setStatusMessage("Choose a child subject first.");
      return;
    }

    createThreadMutation.mutate({
      thread: {
        teacher_email: parentSelectedSubject.teacher_email || "",
        teacher_name: parentSelectedSubject.teacher || parentSelectedSubject.teacher_email || "",
        parent_email: user?.email || "",
        parent_name: user?.full_name || "",
        student_email: childSnapshot.childEmail || "",
        student_name: childSnapshot.childName || "",
        subject_id: parentSelectedSubject.id,
        subject_name: parentSelectedSubject.name,
        class_name: parentSelectedSubject.class_name || "",
        section_name: parentSelectedSubject.section_name || "",
      },
      message: {
        sender_email: user?.email || "",
        sender_name: user?.full_name || "",
        sender_role: role,
        body: parentNewMessage,
      },
    });
  }

  function handleSendReply() {
    if (!selectedThread) {
      setStatusMessage("Select a conversation first.");
      return;
    }

    sendReplyMutation.mutate({
      thread_id: selectedThread.id,
      sender_email: user?.email || "",
      sender_name: user?.full_name || "",
      sender_role: role,
      body: replyText,
    });
  }

  const readReceiptAt = selectedThread
    ? getThreadReadReceipt(selectedThread, getCounterpartyEmail(selectedThread, role))
    : "";

  if (role === "parent" && childSnapshot && !childSnapshot.linked) {
    return (
      <Card className="border-dashed border-slate-300 bg-white/80 p-12 text-center">
        <CardTitle className="mb-3 text-2xl">Messages</CardTitle>
        <p className="text-slate-600">
          No child is linked to this parent account yet. Add `child_email` in your profile to unlock teacher messaging.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-3xl font-bold text-transparent">
          Parent-Teacher Messages
        </h1>
        <p className="mt-1 text-slate-600">
          Shared conversations with read state, reusable message templates, and admin escalation when a case needs school-level support.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          title="Visible Threads"
          value={visibleThreads.length}
          subtitle="Conversations in your inbox"
          icon={Users}
          color="from-blue-500 to-indigo-600"
        />
        <StatsCard
          title="Unread"
          value={unreadCount}
          subtitle="Threads needing your response"
          icon={MessageSquareShare}
          color="from-emerald-500 to-teal-600"
        />
        <StatsCard
          title="Escalated"
          value={escalatedCount}
          subtitle="Admin support requested"
          icon={ShieldAlert}
          color="from-amber-500 to-orange-600"
        />
        <StatsCard
          title="Active Today"
          value={repliedTodayCount}
          subtitle="Threads updated today"
          icon={CheckCheck}
          color="from-purple-500 to-indigo-600"
        />
      </div>

      {role === "teacher" ? (
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Start a Parent Conversation</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="message_student">Student</Label>
                <select
                  id="message_student"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={teacherStudentKey}
                  onChange={(event) => setTeacherStudentKey(event.target.value)}
                >
                  <option value="">Select student</option>
                  {teacherStudents.map((student) => (
                    <option key={student.studentKey} value={student.studentKey}>
                      {student.studentName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="message_subject">Subject</Label>
                <select
                  id="message_subject"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={teacherSubjectId}
                  onChange={(event) => setTeacherSubjectId(event.target.value)}
                >
                  <option value="">Select subject</option>
                  {teacherStudentSubjects.map((row) => (
                    <option key={row.subject?.id} value={normalizeId(row.subject?.id)}>
                      {row.subject?.name || "Subject"}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="message_parent_email">Parent Email</Label>
                <Input
                  id="message_parent_email"
                  value={teacherParentEmail}
                  onChange={(event) => setTeacherParentEmail(event.target.value)}
                  placeholder="parent@example.com"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {(buildParentTeacherMessageTemplates({
                studentName: selectedTeacherStudent?.studentName,
                subjectName: teacherSelectedSubject?.name,
              }).teacher || []).map((template) => (
                <Button
                  key={template.key}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setTeacherNewMessage(template.body)}
                >
                  <Sparkles className="mr-2 h-4 w-4" />
                  {template.label}
                </Button>
              ))}
            </div>

            <div className="space-y-2">
              <Label htmlFor="teacher_new_message">Opening Message</Label>
              <Textarea
                id="teacher_new_message"
                value={teacherNewMessage}
                onChange={(event) => setTeacherNewMessage(event.target.value)}
                rows={5}
                placeholder="Write a parent update, concern, or meeting request."
              />
            </div>

            <Button onClick={handleStartTeacherThread} disabled={createThreadMutation.isPending}>
              <Plus className="mr-2 h-4 w-4" />
              Start Conversation
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {role === "parent" ? (
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Start a Teacher Conversation</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="parent_message_subject">Subject</Label>
                <select
                  id="parent_message_subject"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  value={parentSubjectId}
                  onChange={(event) => setParentSubjectId(event.target.value)}
                >
                  <option value="">Select subject</option>
                  {childSnapshot?.childSubjects.map((subject) => (
                    <option key={subject.id} value={normalizeId(subject.id)}>
                      {subject.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm text-slate-500">Teacher</p>
                <p className="font-semibold text-slate-900">
                  {parentSelectedSubject?.teacher || parentSelectedSubject?.teacher_email || "Teacher not assigned"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {(buildParentTeacherMessageTemplates({
                studentName: childSnapshot?.childName,
                subjectName: parentSelectedSubject?.name,
              }).parent || []).map((template) => (
                <Button
                  key={template.key}
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setParentNewMessage(template.body)}
                >
                  <Sparkles className="mr-2 h-4 w-4" />
                  {template.label}
                </Button>
              ))}
            </div>

            <div className="space-y-2">
              <Label htmlFor="parent_new_message">Opening Message</Label>
              <Textarea
                id="parent_new_message"
                value={parentNewMessage}
                onChange={(event) => setParentNewMessage(event.target.value)}
                rows={5}
                placeholder="Ask for progress updates, meeting time, or support advice."
              />
            </div>

            <Button onClick={handleStartParentThread} disabled={createThreadMutation.isPending}>
              <Plus className="mr-2 h-4 w-4" />
              Start Conversation
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <CardTitle>Inbox</CardTitle>
              <div className="flex flex-wrap gap-2">
                {[
                  ["all", "All"],
                  ["unread", "Unread"],
                  ["escalated", "Escalated"],
                ].map(([value, label]) => (
                  <Button
                    key={value}
                    type="button"
                    size="sm"
                    variant={threadFilter === value ? "default" : "outline"}
                    onClick={() => setThreadFilter(value)}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {filteredThreads.length > 0 ? (
              filteredThreads.map((thread) => (
                <ThreadListItem
                  key={thread.id}
                  thread={thread}
                  role={role}
                  isActive={String(thread.id) === String(selectedThreadId)}
                  unread={threadHasUnreadForUser(thread, user?.email)}
                  onSelect={setSelectedThreadId}
                />
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
                No conversations match this filter yet.
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Conversation</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {selectedThread ? (
              <>
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                    <div>
                      <p className="font-semibold text-slate-900">{getThreadCounterpartyLabel(selectedThread, role)}</p>
                      <p className="text-sm text-slate-500">
                        {getThreadStudentLabel(selectedThread)} - {selectedThread.subject_name || "General"}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {selectedThread.escalated_to_admin ? (
                        <Badge className="bg-amber-100 text-amber-700">Escalated</Badge>
                      ) : null}
                      {selectedThread.class_name || selectedThread.section_name ? (
                        <Badge variant="outline" className="bg-white text-slate-600">
                          {[selectedThread.class_name, selectedThread.section_name].filter(Boolean).join(" / ")}
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                  {readReceiptAt ? (
                    <p className="mt-3 text-xs text-slate-400">
                      Seen by {getThreadCounterpartyLabel(selectedThread, role)} on {new Date(readReceiptAt).toLocaleString()}
                    </p>
                  ) : null}
                  {selectedThread.escalated_to_admin && selectedThread.escalation_reason ? (
                    <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                      Escalation reason: {selectedThread.escalation_reason}
                    </div>
                  ) : null}
                </div>

                <div className="max-h-[420px] space-y-3 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  {selectedMessages.length > 0 ? (
                    selectedMessages.map((message) => (
                      <MessageBubble
                        key={message.id}
                        message={message}
                        isOwn={String(message.sender_email || "").toLowerCase() === String(user?.email || "").toLowerCase()}
                      />
                    ))
                  ) : (
                    <p className="text-sm text-slate-500">No messages in this thread yet.</p>
                  )}
                </div>

                {statusMessage ? <p className="text-sm text-slate-500">{statusMessage}</p> : null}

                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {currentTemplates.map((template) => (
                      <Button
                        key={template.key}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setReplyText(template.body)}
                      >
                        <Sparkles className="mr-2 h-4 w-4" />
                        {template.label}
                      </Button>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="reply_message">Reply</Label>
                    <Textarea
                      id="reply_message"
                      value={replyText}
                      onChange={(event) => setReplyText(event.target.value)}
                      rows={5}
                      placeholder="Write your reply here."
                    />
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Button onClick={handleSendReply} disabled={sendReplyMutation.isPending}>
                      <Send className="mr-2 h-4 w-4" />
                      Send Reply
                    </Button>
                    {(role === "teacher" || role === "parent") && !selectedThread.escalated_to_admin ? (
                      <>
                        <Input
                          value={escalationReason}
                          onChange={(event) => setEscalationReason(event.target.value)}
                          placeholder="Why does this need admin support?"
                          className="max-w-sm"
                        />
                        <Button
                          variant="outline"
                          onClick={() => escalateMutation.mutate({ threadId: selectedThread.id, reason: escalationReason })}
                          disabled={!escalationReason.trim() || escalateMutation.isPending}
                        >
                          <ShieldAlert className="mr-2 h-4 w-4" />
                          Escalate to Admin
                        </Button>
                      </>
                    ) : null}
                    {role === "admin" && selectedThread.escalated_to_admin ? (
                      <Button
                        variant="outline"
                        onClick={() => resolveMutation.mutate(selectedThread.id)}
                        disabled={resolveMutation.isPending}
                      >
                        <CheckCheck className="mr-2 h-4 w-4" />
                        Mark Resolved
                      </Button>
                    ) : null}
                  </div>
                </div>
              </>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500">
                Select a conversation to read and reply.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {role === "admin" ? (
        <Card className="bg-white/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>Admin Escalation View</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {visibleThreads.filter((thread) => thread.escalated_to_admin).length > 0 ? (
              visibleThreads
                .filter((thread) => thread.escalated_to_admin)
                .map((thread) => (
                  <div key={thread.id} className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                    <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                      <div>
                        <p className="font-semibold text-amber-900">
                          {thread.teacher_name || thread.teacher_email || "Teacher"} - {thread.parent_name || thread.parent_email || "Parent"}
                        </p>
                        <p className="text-sm text-amber-800">
                          {getThreadStudentLabel(thread)} - {thread.subject_name || "General"}
                        </p>
                      </div>
                      <Badge className="bg-amber-100 text-amber-700">Needs admin review</Badge>
                    </div>
                    {thread.escalation_reason ? <p className="mt-3 text-sm text-amber-900">{thread.escalation_reason}</p> : null}
                  </div>
                ))
            ) : (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                No escalated parent-teacher cases need admin review right now.
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}


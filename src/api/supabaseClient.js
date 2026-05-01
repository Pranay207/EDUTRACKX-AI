import { authProviderConfig, supabase } from "@/lib/supabase";
import {
  getOfflineOwnerKeyFromProfile,
  readOfflineQueue,
  writeOfflineQueue,
} from "@/lib/offlineSync";

const LOCAL_ENTITY_PREFIX = "edutrackx_entity_";
const LOCAL_PROFILE_KEY = "edutrackx_profile";

const defaultProfile = {
  id: "guest-user",
  full_name: "Guest Student",
  email: "student@example.com",
  role: "student",
  study_streak: 0,
  total_study_hours: 0,
};

const isBrowser = typeof window !== "undefined";
const GLOBAL_TABLES = new Set(["Achievement", "Term"]);
const STUDENT_EMAIL_FIELDS = ["student_email", "studentEmail", "created_by", "email"];
const STUDENT_ID_FIELDS = ["student_id", "studentId", "created_by_id", "user_id", "userId"];
const STUDENT_ROLL_FIELDS = ["roll_number", "rollNumber"];
const STUDENT_OWNED_TABLES = new Set([
  "Enrollment",
  "Mark",
  "AttendanceRecord",
  "ClassAttendance",
  "AttendanceCheckin",
  "StudySession",
  "AIIntervention",
  "PointsTransaction",
  "UserAchievement",
  "AssignmentSubmission",
  "StudyMaterial",
  "GradingResult",
  "ParentCommunicationLog",
]);

function safeParse(value, fallback) {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function readLocal(key, fallback) {
  if (!isBrowser) return fallback;
  return safeParse(window.localStorage.getItem(key), fallback);
}

function writeLocal(key, value) {
  if (!isBrowser) return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

function sanitizeStorageSegment(value, fallback = "guest-user") {
  const normalized = String(value || fallback).trim().toLowerCase();
  return normalized.replace(/[^a-z0-9_-]/g, "_");
}

function getStorageOwnerKey() {
  const profile = getStoredProfile();
  return sanitizeStorageSegment(profile?.id || profile?.email || profile?.role, "guest-user");
}

function tableKey(table) {
  return `${LOCAL_ENTITY_PREFIX}${getStorageOwnerKey()}_${table}`;
}

function readRows(table) {
  return readLocal(tableKey(table), []);
}

function writeRows(table, rows) {
  writeLocal(tableKey(table), rows);
}

function upsertRows(rows, nextRow) {
  const index = rows.findIndex((row) => String(row?.id || "") === String(nextRow?.id || ""));
  if (index === -1) {
    return [...rows, nextRow];
  }

  return rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...nextRow } : row));
}

function makeId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function today() {
  return new Date().toISOString().split("T")[0];
}

function sortRows(rows, sort) {
  if (!sort) return [...rows];

  const descending = sort.startsWith("-");
  const field = descending ? sort.slice(1) : sort;

  return [...rows].sort((left, right) => {
    const leftValue = left?.[field] ?? "";
    const rightValue = right?.[field] ?? "";

    if (leftValue === rightValue) return 0;
    if (leftValue > rightValue) return descending ? -1 : 1;
    return descending ? 1 : -1;
  });
}

function matchesFilters(row, filters = {}) {
  return Object.entries(filters).every(([key, value]) => {
    if (Array.isArray(value)) {
      return value.includes(row?.[key]);
    }
    return row?.[key] === value;
  });
}

function applySortToQuery(query, sort) {
  if (!sort) return query;
  const descending = sort.startsWith("-");
  const field = descending ? sort.slice(1) : sort;
  return query.order(field, { ascending: !descending });
}

function shouldFallback(error) {
  const message = String(error?.message ?? "").toLowerCase();
  const isNetworkFailure =
    !message ||
    message.includes("failed to fetch") ||
    message.includes("fetch failed") ||
    message.includes("networkerror") ||
    message.includes("network request failed") ||
    message.includes("load failed") ||
    message.includes("the internet connection appears to be offline") ||
    (isBrowser && navigator.onLine === false);

  return (
    isNetworkFailure ||
    message.includes("relation") ||
    message.includes("schema cache") ||
    message.includes("row-level security") ||
    message.includes("permission denied") ||
    message.includes("invalid api key")
  );
}

async function runWithFallback(runRemote, runLocal) {
  try {
    return await runRemote();
  } catch (error) {
    if (!shouldFallback(error)) {
      throw error;
    }
    return runLocal(error);
  }
}

function getStoredProfile() {
  return { ...defaultProfile, ...readLocal(LOCAL_PROFILE_KEY, {}) };
}

function getQueuedMutations() {
  return readOfflineQueue(getOfflineOwnerKeyFromProfile(getStoredProfile()));
}

function writeQueuedMutations(queue) {
  writeOfflineQueue(getOfflineOwnerKeyFromProfile(getStoredProfile()), queue);
}

function withOfflineMeta(row, mutation) {
  return {
    ...row,
    _offline_pending: true,
    _offline_operation: mutation?.operation || "pending",
    _offline_updated_at: mutation?.queued_at || new Date().toISOString(),
  };
}

function stripOfflineMeta(row = {}) {
  const nextRow = { ...row };
  delete nextRow._offline_pending;
  delete nextRow._offline_operation;
  delete nextRow._offline_updated_at;
  return nextRow;
}

function queueOfflineMutation(mutation) {
  const queue = getQueuedMutations();
  writeQueuedMutations([
    ...queue,
    {
      id: mutation?.id ?? makeId(),
      queued_at: mutation?.queued_at ?? new Date().toISOString(),
      ...mutation,
    },
  ]);
}

function removeOfflineMutation(id) {
  const queue = getQueuedMutations().filter((mutation) => String(mutation?.id || "") !== String(id || ""));
  writeQueuedMutations(queue);
}

function applyOfflineMutations(table, rows = []) {
  const queue = getQueuedMutations().filter((mutation) => String(mutation?.table || "") === String(table || ""));
  let nextRows = [...rows];

  queue.forEach((mutation) => {
    if (mutation.operation === "delete") {
      nextRows = nextRows.filter((row) => String(row?.id || "") !== String(mutation.record_id || ""));
      return;
    }

    const queuedRow = withOfflineMeta(stripOfflineMeta(mutation.record || {}), mutation);
    nextRows = upsertRows(nextRows, queuedRow);
  });

  return nextRows;
}

function cacheRemoteRows(table, rows = []) {
  writeRows(
    table,
    rows.map((row) => stripOfflineMeta(row))
  );
}

function getCachedRows(table) {
  return applyOfflineMutations(table, readRows(table));
}

function getAccessProfile() {
  const profile = getStoredProfile();
  return {
    ...profile,
    role: String(profile?.role || "student").toLowerCase(),
    email: String(profile?.email || "").toLowerCase(),
    id: String(profile?.id || ""),
  };
}

function lower(value) {
  return String(value || "").trim().toLowerCase();
}

function emailLocalPart(value) {
  const normalized = lower(value);
  if (!normalized.includes("@")) {
    return normalized;
  }
  return normalized.split("@")[0];
}

function getStudentIdentifierSet(profile) {
  return new Set(
    [
      profile?.email,
      profile?.id,
      profile?.student_email,
      profile?.student_id,
      profile?.roll_number,
    ]
      .map((value) => lower(value))
      .filter(Boolean)
  );
}

function getStudentRollSet(profile) {
  return new Set(
    [profile?.roll_number, profile?.rollNumber]
      .map((value) => lower(value))
      .filter(Boolean)
  );
}

function rowMatchesStudent(row, profile) {
  const identifiers = getStudentIdentifierSet(profile);
  const rollNumbers = getStudentRollSet(profile);

  for (const field of STUDENT_EMAIL_FIELDS) {
    if (identifiers.has(lower(row?.[field]))) {
      return true;
    }
  }

  for (const field of STUDENT_ID_FIELDS) {
    if (identifiers.has(lower(row?.[field]))) {
      return true;
    }
  }

  for (const field of STUDENT_ROLL_FIELDS) {
    if (rollNumbers.has(lower(row?.[field]))) {
      return true;
    }
  }

  return false;
}

function getStudentEnrollmentSubjectIdsFromRows(rows, profile) {
  return new Set(
    rows
      .filter((row) => rowMatchesStudent(row, profile) && row?.status !== "dropped")
      .map((row) => row?.subject_id || row?.subjectId)
      .filter(Boolean)
  );
}

function shouldScopeTableForStudent(table) {
  return !GLOBAL_TABLES.has(table);
}

function applyStudentScope(table, rows, profile, relatedRows = {}) {
  if (!Array.isArray(rows)) return [];
  if (!shouldScopeTableForStudent(table)) return rows;

  if (STUDENT_OWNED_TABLES.has(table)) {
    return rows.filter((row) => rowMatchesStudent(row, profile));
  }

  if (table === "Subject") {
    const enrolledSubjectIds = getStudentEnrollmentSubjectIdsFromRows(relatedRows.Enrollment || [], profile);
    return rows.filter((row) => enrolledSubjectIds.has(row?.id));
  }

  if (table === "Assignment") {
    const enrolledSubjectIds = getStudentEnrollmentSubjectIdsFromRows(relatedRows.Enrollment || [], profile);
    return rows.filter((row) => enrolledSubjectIds.has(row?.subject_id || row?.subjectId));
  }

  if (table === "LiveClass") {
    const enrolledSubjectIds = getStudentEnrollmentSubjectIdsFromRows(relatedRows.Enrollment || [], profile);
    return rows.filter((row) => enrolledSubjectIds.has(row?.subject_id || row?.subjectId));
  }

  return rows.filter((row) => rowMatchesStudent(row, profile));
}

function addStudentOwnership(payload, profile) {
  if (!payload || typeof payload !== "object") {
    return payload;
  }

  const nextPayload = { ...payload };
  if (!nextPayload.student_email && profile?.email) {
    nextPayload.student_email = profile.email;
  }
  if (!nextPayload.created_by && profile?.email) {
    nextPayload.created_by = profile.email;
  }
  if (!nextPayload.student_id && profile?.id) {
    nextPayload.student_id = profile.id;
  }
  if (!nextPayload.created_by_id && profile?.id) {
    nextPayload.created_by_id = profile.id;
  }

  return nextPayload;
}

async function readAllRowsForTable(table) {
  const { data, error } = await supabase.from(table).select("*");
  if (error) throw error;
  return data ?? [];
}

async function readSingleRowForTable(table, id) {
  const rows = await runWithFallback(
    async () => {
      await syncQueuedMutations();
      const remoteRows = await readAllRowsForTable(table);
      cacheRemoteRows(table, remoteRows);
      return applyOfflineMutations(table, remoteRows);
    },
    () => getCachedRows(table)
  );
  return rows.find((row) => String(row?.id || "") === String(id)) || null;
}

async function syncQueuedMutations() {
  if (!isBrowser || navigator.onLine === false) {
    return { synced: 0, pending: getQueuedMutations().length };
  }

  let queue = getQueuedMutations();
  let synced = 0;

  for (const mutation of queue) {
    try {
      const table = String(mutation?.table || "");
      if (!table) {
        removeOfflineMutation(mutation.id);
        continue;
      }

      const cachedRows = readRows(table);

      if (mutation.operation === "create") {
        const { data, error } = await supabase.from(table).insert(stripOfflineMeta(mutation.record)).select().single();
        if (error) throw error;
        cacheRemoteRows(table, upsertRows(cachedRows, data ?? stripOfflineMeta(mutation.record)));
      } else if (mutation.operation === "update") {
        const payload = stripOfflineMeta(mutation.record);
        const { data, error } = await supabase.from(table).update(payload).eq("id", mutation.record_id).select().single();
        if (error) throw error;
        cacheRemoteRows(
          table,
          upsertRows(
            cachedRows,
            data ?? {
              ...payload,
              id: mutation.record_id,
            }
          )
        );
      } else if (mutation.operation === "delete") {
        const { error } = await supabase.from(table).delete().eq("id", mutation.record_id);
        if (error) throw error;
        cacheRemoteRows(
          table,
          cachedRows.filter((row) => String(row?.id || "") !== String(mutation.record_id || ""))
        );
      }

      removeOfflineMutation(mutation.id);
      synced += 1;
    } catch (error) {
      if (shouldFallback(error)) {
        break;
      }
      throw error;
    }
  }

  queue = getQueuedMutations();
  return { synced, pending: queue.length };
}

function teacherOwnsSubject(subject, profile) {
  if (!subject) return false;
  if (profile?.role === "admin") return true;

  const teacherEmail = lower(subject.teacher_email);
  const teacherAlias = emailLocalPart(subject.teacher_email);
  const createdBy = lower(subject.created_by);
  const teacherName = lower(subject.teacher);
  const profileEmail = lower(profile?.email);
  const profileAlias = emailLocalPart(profile?.email);
  const profileName = lower(profile?.full_name);

  return Boolean(
    (teacherEmail && teacherEmail === profileEmail) ||
      (teacherAlias && profileAlias && teacherAlias === profileAlias) ||
      (createdBy && createdBy === profileEmail) ||
      (teacherName && profileName && teacherName === profileName)
  );
}

function studentMatchesEnrollment(enrollment, payload = {}) {
  const enrollmentEmail = lower(enrollment?.student_email || enrollment?.studentEmail || enrollment?.created_by);
  const enrollmentId = lower(enrollment?.student_id || enrollment?.studentId || enrollment?.created_by_id);
  const enrollmentRoll = lower(enrollment?.roll_number || enrollment?.rollNumber);
  const payloadEmail = lower(payload?.student_email || payload?.studentEmail || payload?.created_by);
  const payloadId = lower(payload?.student_id || payload?.studentId || payload?.created_by_id);
  const payloadRoll = lower(payload?.roll_number || payload?.rollNumber);

  return Boolean(
    (payloadEmail && enrollmentEmail && payloadEmail === enrollmentEmail) ||
      (payloadId && enrollmentId && payloadId === enrollmentId) ||
      (payloadRoll && enrollmentRoll && payloadRoll === enrollmentRoll)
  );
}

async function assertTeacherCanWriteAttendance(payload, profile) {
  const subjectId = String(payload?.subject_id || payload?.subjectId || "");
  if (!subjectId) {
    throw new Error("Attendance must include a subject.");
  }

  const [subjectRows, enrollmentRows] = await Promise.all([
    runWithFallback(() => readAllRowsForTable("Subject"), () => getCachedRows("Subject")),
    runWithFallback(() => readAllRowsForTable("Enrollment"), () => getCachedRows("Enrollment")),
  ]);

  const subject = subjectRows.find((row) => String(row?.id || "") === subjectId);
  if (!teacherOwnsSubject(subject, profile)) {
    throw new Error("You can only mark attendance for your own classes.");
  }

  const hasStudentIdentity = Boolean(payload?.student_email || payload?.studentEmail || payload?.student_id || payload?.studentId);
  if (!hasStudentIdentity) {
    throw new Error("Attendance must be linked to an enrolled student.");
  }

  const isEnrolled = enrollmentRows.some(
    (row) =>
      String(row?.status || "").toLowerCase() !== "dropped" &&
      String(row?.subject_id || row?.subjectId || "") === subjectId &&
      studentMatchesEnrollment(row, payload)
  );

  if (!isEnrolled) {
    throw new Error("Attendance can only be saved for enrolled students in this class.");
  }
}

function isSameAttendanceStudent(left = {}, right = {}) {
  const leftEmail = lower(left?.student_email || left?.studentEmail || left?.created_by);
  const rightEmail = lower(right?.student_email || right?.studentEmail || right?.created_by);
  const leftId = lower(left?.student_id || left?.studentId || left?.created_by_id);
  const rightId = lower(right?.student_id || right?.studentId || right?.created_by_id);
  const leftRoll = lower(left?.roll_number || left?.rollNumber);
  const rightRoll = lower(right?.roll_number || right?.rollNumber);

  return Boolean(
    (leftEmail && rightEmail && leftEmail === rightEmail) ||
      (leftId && rightId && leftId === rightId) ||
      (leftRoll && rightRoll && leftRoll === rightRoll)
  );
}

async function assertAttendanceRecordIsUnique(payload, existingRecord = null) {
  if (!payload || !String(payload?.subject_id || payload?.subjectId || "").trim() || !String(payload?.date || "").trim()) {
    return;
  }

  const attendanceRows = await runWithFallback(
    async () => {
      await syncQueuedMutations();
      const remoteRows = await readAllRowsForTable("AttendanceRecord");
      cacheRemoteRows("AttendanceRecord", remoteRows);
      return applyOfflineMutations("AttendanceRecord", remoteRows);
    },
    () => getCachedRows("AttendanceRecord")
  );
  const subjectId = String(payload?.subject_id || payload?.subjectId || "");
  const date = String(payload?.date || "").slice(0, 10);

  const duplicate = attendanceRows.find((row) => {
    if (existingRecord?.id && String(row?.id || "") === String(existingRecord.id)) {
      return false;
    }

    return (
      String(row?.subject_id || row?.subjectId || "") === subjectId &&
      String(row?.date || "").slice(0, 10) === date &&
      isSameAttendanceStudent(row, payload)
    );
  });

  if (duplicate) {
    throw new Error("Attendance for this student has already been recorded for this class and date.");
  }
}

async function scopeRowsForCurrentUser(table, rows) {
  const profile = getAccessProfile();
  if (profile.role !== "student") {
    return rows;
  }

  if (GLOBAL_TABLES.has(table) || STUDENT_OWNED_TABLES.has(table)) {
    return applyStudentScope(table, rows, profile);
  }

  if (table === "Subject" || table === "Assignment" || table === "LiveClass" || table === "AttendanceSession") {
    const enrollmentRows = await runWithFallback(
      () => readAllRowsForTable("Enrollment"),
      () => getCachedRows("Enrollment")
    );

    return applyStudentScope(table, rows, profile, { Enrollment: enrollmentRows });
  }

  return applyStudentScope(table, rows, profile);
}

async function assertStudentCanAccessRecord(table, id) {
  const profile = getAccessProfile();
  if (profile.role !== "student") {
    return;
  }

  const allRows = await runWithFallback(
    () => readAllRowsForTable(table),
    () => getCachedRows(table)
  );
  const scopedRows = await scopeRowsForCurrentUser(table, allRows);
  const hasAccess = scopedRows.some((row) => String(row?.id || "") === String(id));

  if (!hasAccess) {
    throw new Error("You do not have permission to access this record.");
  }
}

async function assertRoleCanMutateRecord(table, payload, existingRecord = null) {
  const profile = getAccessProfile();

  if (profile.role === "student" && existingRecord?.id) {
    await assertStudentCanAccessRecord(table, existingRecord.id);
  }

  if (profile.role === "teacher" && table === "AttendanceRecord") {
    await assertTeacherCanWriteAttendance({ ...(existingRecord || {}), ...(payload || {}) }, profile);
  }

  if (table === "AttendanceRecord") {
    await assertAttendanceRecordIsUnique({ ...(existingRecord || {}), ...(payload || {}) }, existingRecord);
  }
}

function persistProfile(profile) {
  const nextProfile = { ...getStoredProfile(), ...profile };
  writeLocal(LOCAL_PROFILE_KEY, nextProfile);
  return nextProfile;
}

function clearStoredProfile() {
  if (!isBrowser) return;
  window.localStorage.removeItem(LOCAL_PROFILE_KEY);
}

function getLoginRouteForRedirect(redirectUrl = "") {
  const normalized = String(redirectUrl || "").toLowerCase();

  if (normalized.includes("/teacherdashboard") || normalized.includes("/teacher")) {
    return "/teacherlogin";
  }

  if (normalized.includes("/parentdashboard") || normalized.includes("/parent")) {
    return "/parentlogin";
  }

  if (normalized.includes("/adminlogin")) {
    return "/adminlogin";
  }

  return "/studentlogin";
}

function normalizeSupabaseUser(user) {
  const metadata = user?.user_metadata ?? {};
  const rawRole = String(metadata.role || defaultProfile.role || "student").toLowerCase();
  const normalizedRole = rawRole === "user" ? "student" : rawRole;
  return {
    ...defaultProfile,
    ...metadata,
    role: normalizedRole,
    id: user?.id ?? defaultProfile.id,
    email: user?.email ?? metadata.email ?? defaultProfile.email,
    full_name:
      metadata.full_name ??
      metadata.name ??
      user?.email?.split("@")[0] ??
      defaultProfile.full_name,
  };
}

function isEmailLike(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

async function findStudentEmailInTable(table, identifier) {
  const normalizedIdentifier = lower(identifier);
  const { data, error } = await supabase.from(table).select("*");
  if (error) throw error;

  const rows = data ?? [];
  const match = rows.find((row) => {
    const rollNumber = lower(row?.roll_number || row?.rollNumber);
    const studentId = lower(row?.student_id || row?.studentId);
    const studentEmail = lower(row?.student_email || row?.studentEmail || row?.email || row?.created_by);

    return rollNumber === normalizedIdentifier || studentId === normalizedIdentifier || studentEmail === normalizedIdentifier;
  });

  return match?.student_email || match?.studentEmail || match?.email || match?.created_by || "";
}

async function resolveStudentLoginEmail(identifier) {
  const normalizedIdentifier = String(identifier || "").trim();
  if (!normalizedIdentifier) {
    throw new Error("Enter your student email or roll number.");
  }

  if (isEmailLike(normalizedIdentifier)) {
    return normalizedIdentifier;
  }

  const lookupTables = ["Enrollment", "AttendanceRecord", "Mark"];

  for (const table of lookupTables) {
    try {
      const email = await findStudentEmailInTable(table, normalizedIdentifier);
      if (email) {
        return email;
      }
    } catch (error) {
      if (!shouldFallback(error)) {
        throw error;
      }
    }
  }

  const localTables = ["Enrollment", "AttendanceRecord", "Mark"];
  for (const table of localTables) {
    const match = getCachedRows(table).find((row) => {
      const rollNumber = lower(row?.roll_number || row?.rollNumber);
      const studentId = lower(row?.student_id || row?.studentId);
      const studentEmail = lower(row?.student_email || row?.studentEmail || row?.email || row?.created_by);

      return (
        rollNumber === lower(normalizedIdentifier) ||
        studentId === lower(normalizedIdentifier) ||
        studentEmail === lower(normalizedIdentifier)
      );
    });

    const email = match?.student_email || match?.studentEmail || match?.email || match?.created_by || "";
    if (email) {
      return email;
    }
  }

  throw new Error("No student account was found for that roll number or email.");
}

function createEntityClient(table) {
  return {
    async list(sort) {
      return runWithFallback(
        async () => {
          await syncQueuedMutations();
          let query = supabase.from(table).select("*");
          query = applySortToQuery(query, sort);
          const { data, error } = await query;
          if (error) throw error;
          cacheRemoteRows(table, data ?? []);
          return scopeRowsForCurrentUser(table, applyOfflineMutations(table, data ?? []));
        },
        async () => sortRows(await scopeRowsForCurrentUser(table, getCachedRows(table)), sort)
      );
    },

    async filter(filters = {}, sort) {
      return runWithFallback(
        async () => {
          await syncQueuedMutations();
          let query = supabase.from(table).select("*");
          Object.entries(filters).forEach(([key, value]) => {
            if (Array.isArray(value)) {
              query = query.in(key, value);
            } else {
              query = query.eq(key, value);
            }
          });
          query = applySortToQuery(query, sort);
          const { data, error } = await query;
          if (error) throw error;
          const scopedRows = applyOfflineMutations(table, data ?? []).filter((row) => matchesFilters(row, filters));
          return scopeRowsForCurrentUser(table, scopedRows);
        },
        async () =>
          sortRows(
            (await scopeRowsForCurrentUser(table, getCachedRows(table))).filter((row) =>
              matchesFilters(row, filters)
            ),
            sort
          )
      );
    },

    async create(payload) {
      const profile = getAccessProfile();
      await assertRoleCanMutateRecord(table, payload);
      const recordPayload = {
        ...(profile.role === "student" ? addStudentOwnership(payload, profile) : payload),
        id: payload?.id ?? makeId(),
        created_date: payload?.created_date ?? new Date().toISOString(),
      };

      return runWithFallback(
        async () => {
          const { data, error } = await supabase.from(table).insert(recordPayload).select().single();
          if (error) throw error;
          const nextRecord = { ...recordPayload, ...data };
          cacheRemoteRows(table, upsertRows(readRows(table), nextRecord));
          return nextRecord;
        },
        () => {
          queueOfflineMutation({
            table,
            operation: "create",
            record_id: recordPayload.id,
            record: recordPayload,
          });
          return withOfflineMeta(recordPayload, {
            operation: "create",
            queued_at: new Date().toISOString(),
          });
        }
      );
    },

    async bulkCreate(payloads = []) {
      const profile = getAccessProfile();
      await Promise.all(payloads.map((payload) => assertRoleCanMutateRecord(table, payload)));
      const recordsPayload = payloads.map((payload) => ({
        ...(profile.role === "student" ? addStudentOwnership(payload, profile) : payload),
        id: payload?.id ?? makeId(),
        created_date: payload?.created_date ?? new Date().toISOString(),
      }));

      return runWithFallback(
        async () => {
          const { data, error } = await supabase.from(table).insert(recordsPayload).select();
          if (error) throw error;
          const nextRecords = (data ?? []).map((row, index) => ({
            ...recordsPayload[index],
            ...row,
          }));
          cacheRemoteRows(
            table,
            nextRecords.reduce((rows, row) => upsertRows(rows, row), readRows(table))
          );
          return nextRecords;
        },
        () => {
          const queuedAt = new Date().toISOString();
          recordsPayload.forEach((record) => {
            queueOfflineMutation({
              table,
              operation: "create",
              record_id: record.id,
              record,
              queued_at: queuedAt,
            });
          });
          return recordsPayload.map((record) =>
            withOfflineMeta(record, {
              operation: "create",
              queued_at: queuedAt,
            })
          );
        }
      );
    },

    async update(id, payload) {
      const existingRecord = await readSingleRowForTable(table, id);
      if (!existingRecord) {
        throw new Error("Record not found.");
      }
      await assertRoleCanMutateRecord(table, payload, existingRecord);

      return runWithFallback(
        async () => {
          const { data, error } = await supabase
            .from(table)
            .update(payload)
            .eq("id", id)
            .select()
            .single();
          if (error) throw error;
          cacheRemoteRows(table, upsertRows(readRows(table), data));
          return data;
        },
        () => {
          const nextRecord = {
            ...existingRecord,
            ...payload,
            id,
            updated_date: new Date().toISOString(),
          };
          queueOfflineMutation({
            table,
            operation: "update",
            record_id: id,
            record: nextRecord,
          });
          return withOfflineMeta(nextRecord, {
            operation: "update",
            queued_at: new Date().toISOString(),
          });
        }
      );
    },

    async delete(id) {
      const existingRecord = await readSingleRowForTable(table, id);
      if (!existingRecord) {
        throw new Error("Record not found.");
      }
      await assertRoleCanMutateRecord(table, {}, existingRecord);

      return runWithFallback(
        async () => {
          const { data, error } = await supabase
            .from(table)
            .delete()
            .eq("id", id)
            .select()
            .maybeSingle();
          if (error) throw error;
          cacheRemoteRows(
            table,
            readRows(table).filter((row) => String(row?.id || "") !== String(id))
          );
          return data ?? { id };
        },
        () => {
          queueOfflineMutation({
            table,
            operation: "delete",
            record_id: id,
            record: { ...existingRecord, id },
          });
          return withOfflineMeta({ ...existingRecord, id }, {
            operation: "delete",
            queued_at: new Date().toISOString(),
          });
        }
      );
    },
  };
}

const entityCache = new Map();

function getEntityClient(table) {
  if (!entityCache.has(table)) {
    entityCache.set(table, createEntityClient(table));
  }
  return entityCache.get(table);
}

export const supabaseApi = {
  offline: {
    sync: syncQueuedMutations,
    getPendingCount() {
      return getQueuedMutations().length;
    },
  },

  auth: {
    async me() {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error) throw error;
      if (!user) return null;

      const normalized = normalizeSupabaseUser(user);
      persistProfile(normalized);
      return normalized;
    },

    async signIn({ email, identifier, password, role }) {
      const rawIdentifier = identifier ?? email ?? "";
      const resolvedEmail =
        String(role || "").toLowerCase() === "student"
          ? await resolveStudentLoginEmail(rawIdentifier)
          : String(rawIdentifier || "").trim();

      const { data, error } = await supabase.auth.signInWithPassword({
        email: resolvedEmail,
        password,
      });

      if (error) throw error;

      const normalized = normalizeSupabaseUser(data.user);
      persistProfile(normalized);
      return normalized;
    },

    async signUp({ email, password, full_name, role = "student" }) {
      const accountRole = role === "student" ? "user" : role;
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name,
            role: accountRole,
          },
        },
      });

      if (error) throw error;

      const user = data.user ? normalizeSupabaseUser(data.user) : null;

      if (user) {
        persistProfile(user);
      }

      return {
        user,
        needsEmailConfirmation: Boolean(data.user && !data.session),
      };
    },

    async signInWithGoogle({ role = "student", redirectTo } = {}) {
      if (!authProviderConfig.googleEnabled) {
        throw new Error(
          "Google sign-in is disabled in this app until Supabase Google OAuth is configured and VITE_ENABLE_GOOGLE_AUTH=true is set."
        );
      }

      const accountRole = role === "student" ? "user" : role;
      const targetRedirect =
        redirectTo ||
        (isBrowser ? `${window.location.origin}${getDefaultRedirectRouteForRole(accountRole)}` : undefined);

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: targetRedirect,
          queryParams: {
            access_type: "offline",
            prompt: "consent",
          },
        },
      });

      if (error) throw error;
      return data;
    },

    async updateMe(payload) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("You must be signed in to update your profile.");
      }

      const { data, error } = await supabase.auth.updateUser({
        data: { ...user.user_metadata, ...payload },
      });

      if (error) throw error;
      const normalized = normalizeSupabaseUser(data.user ?? user);
      persistProfile(normalized);
      return normalized;
    },

    onAuthStateChange(callback) {
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        const normalized = session?.user ? normalizeSupabaseUser(session.user) : null;
        if (normalized) {
          persistProfile(normalized);
        } else {
          clearStoredProfile();
        }
        callback(normalized);
      });

      return () => subscription.unsubscribe();
    },

    async logout(redirectUrl) {
      await supabase.auth.signOut();
      clearStoredProfile();

      if (isBrowser && redirectUrl) {
        window.location.assign(redirectUrl);
      }
    },

    redirectToLogin(redirectUrl) {
      if (isBrowser) {
        const loginRoute = getLoginRouteForRedirect(redirectUrl);
        const target = redirectUrl
          ? `${loginRoute}?redirect=${encodeURIComponent(redirectUrl)}`
          : loginRoute;
        window.location.assign(target);
      }
    },
  },

  storage: {
    async uploadPublicFile(file, { bucket = "edutrackx-assets", folder = "uploads" } = {}) {
      if (!file) {
        throw new Error("Select a file to upload.");
      }

      const extension = String(file.name || "").includes(".") ? file.name.split(".").pop() : "bin";
      const objectPath = `${folder}/${Date.now()}-${Math.random().toString(16).slice(2)}.${extension}`;
      const { error: uploadError } = await supabase.storage.from(bucket).upload(objectPath, file, {
        upsert: false,
      });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath);
      return {
        bucket,
        path: objectPath,
        publicUrl: data?.publicUrl || "",
        fileName: file.name,
        contentType: file.type || "",
        size: file.size || 0,
      };
    },
  },

  entities: new Proxy(
    {},
    {
      get(_, entityName) {
        return getEntityClient(String(entityName));
      },
    }
  ),

  appLogs: {
    async logUserInApp(pageName) {
      return {
        pageName,
        logged_at: new Date().toISOString(),
      };
    },
  },
};

function getDefaultRedirectRouteForRole(role) {
  const normalizedRole = String(role || "").toLowerCase();
  if (normalizedRole === "teacher") return "/teacherdashboard";
  if (normalizedRole === "parent") return "/parentdashboard";
  if (normalizedRole === "admin") return "/dashboard";
  return "/dashboard";
}

import { entities } from "@/api";

export const ATTENDANCE_CODE_ROTATION_SECONDS = 15;
const GEOLOCATION_OPTIONS = {
  enableHighAccuracy: true,
  timeout: 12000,
  maximumAge: 0,
};

function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

function toNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toRadians(value) {
  return (Number(value) * Math.PI) / 180;
}

function makeId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function hashCode(value) {
  const input = String(value || "");
  let hash = 0;
  for (let index = 0; index < input.length; index += 1) {
    hash = (hash * 31 + input.charCodeAt(index)) % 1000000;
  }
  return String(Math.abs(hash)).padStart(6, "0").slice(-6);
}

function getRotationSlice(atTime = Date.now()) {
  return Math.floor(atTime / (ATTENDANCE_CODE_ROTATION_SECONDS * 1000));
}

function sameStudent(left = {}, right = {}) {
  const leftEmail = normalize(left.student_email || left.studentEmail);
  const rightEmail = normalize(right.student_email || right.studentEmail);
  const leftId = normalize(left.student_id || left.studentId);
  const rightId = normalize(right.student_id || right.studentId);
  const leftRoll = normalize(left.roll_number || left.rollNumber);
  const rightRoll = normalize(right.roll_number || right.rollNumber);

  return Boolean(
    (leftEmail && rightEmail && leftEmail === rightEmail) ||
      (leftId && rightId && leftId === rightId) ||
      (leftRoll && rightRoll && leftRoll === rightRoll)
  );
}

export async function listAttendanceSessions(sort = "-created_date") {
  return entities.AttendanceSession.list(sort);
}

export async function createAttendanceSession(payload) {
  return entities.AttendanceSession.create({
    status: "open",
    ...payload,
  });
}

export async function updateAttendanceSession(id, payload) {
  return entities.AttendanceSession.update(id, payload);
}

export async function listAttendanceCheckins(sort = "-created_date") {
  return entities.AttendanceCheckin.list(sort);
}

export async function createAttendanceCheckin(payload) {
  const checkins = await listAttendanceCheckins();
  const duplicate = checkins.find(
    (checkin) =>
      String(checkin.attendance_session_id || "") === String(payload.attendance_session_id || "") &&
      sameStudent(checkin, payload)
  );

  if (duplicate && String(duplicate.status || "").toLowerCase() !== "rejected") {
    throw new Error("This student has already checked in for the live attendance session.");
  }

  return entities.AttendanceCheckin.create(payload);
}

export async function updateAttendanceCheckin(id, payload) {
  return entities.AttendanceCheckin.update(id, payload);
}

export async function deleteAttendanceCheckin(id) {
  return entities.AttendanceCheckin.delete(id);
}

export function buildDynamicAttendanceCode(session, atTime = Date.now()) {
  const sessionSeed =
    session?.code ||
    session?.seed_code ||
    session?.seedCode ||
    session?.id ||
    session?.subject_id ||
    "";
  return hashCode(`${sessionSeed}:${getRotationSlice(atTime)}`);
}

export function getAttendanceCodeTimeLeft(atTime = Date.now()) {
  const rotationMs = ATTENDANCE_CODE_ROTATION_SECONDS * 1000;
  const remaining = rotationMs - (atTime % rotationMs);
  return Math.ceil(remaining / 1000);
}

export function validateAttendanceCode(session, candidateCode, atTime = Date.now()) {
  const normalizedCandidate = normalize(candidateCode);
  if (!normalizedCandidate) {
    return null;
  }

  const currentCode = normalize(buildDynamicAttendanceCode(session, atTime));
  if (normalizedCandidate === currentCode) {
    return { valid: true, sliceOffset: 0, suspiciousReasons: [] };
  }

  const previousCode = normalize(buildDynamicAttendanceCode(session, atTime - ATTENDANCE_CODE_ROTATION_SECONDS * 1000));
  if (normalizedCandidate === previousCode) {
    return {
      valid: true,
      sliceOffset: -1,
      suspiciousReasons: ["Used a recently expired rotating code"],
    };
  }

  return null;
}

export function collectBrowserAttendanceProof() {
  if (typeof window === "undefined") {
    return {
      online: false,
      connectionType: "unknown",
      effectiveType: "unknown",
      networkVerified: false,
      suspiciousReasons: ["Browser network proof unavailable"],
    };
  }

  const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const connectionType = String(connection?.type || "unknown").toLowerCase();
  const effectiveType = String(connection?.effectiveType || "unknown").toLowerCase();
  const suspiciousReasons = [];
  let networkVerified = false;

  if (!navigator.onLine) {
    suspiciousReasons.push("Browser reports this device is offline");
  }

  if (connectionType === "wifi") {
    networkVerified = true;
  } else if (connectionType !== "unknown") {
    suspiciousReasons.push(`Connected through ${connectionType}, not confirmed school Wi-Fi`);
  } else {
    suspiciousReasons.push("Network type could not be verified in this browser");
  }

  return {
    online: Boolean(navigator.onLine),
    connectionType,
    effectiveType,
    userAgent: String(navigator.userAgent || "").slice(0, 180),
    language: String(navigator.language || ""),
    platform: String(navigator.platform || ""),
    networkVerified,
    suspiciousReasons,
  };
}

export async function getBrowserLocationPermissionState() {
  if (typeof window === "undefined") {
    return "unavailable";
  }

  if (!navigator?.geolocation) {
    return "unsupported";
  }

  if (!navigator?.permissions?.query) {
    return "prompt";
  }

  try {
    const status = await navigator.permissions.query({ name: "geolocation" });
    return String(status?.state || "prompt").toLowerCase();
  } catch {
    return "prompt";
  }
}

export function isSessionLocationLocked(session = {}) {
  return Boolean(
    session?.location_required &&
      Number.isFinite(Number(session?.classroom_latitude)) &&
      Number.isFinite(Number(session?.classroom_longitude)) &&
      toNumber(session?.geofence_radius_meters, 0) > 0
  );
}

export function formatDistanceMeters(value) {
  const numericValue = toNumber(value, NaN);
  if (!Number.isFinite(numericValue) || numericValue < 0) {
    return "Unknown distance";
  }

  if (numericValue < 1000) {
    return `${Math.round(numericValue)} m`;
  }

  return `${(numericValue / 1000).toFixed(2)} km`;
}

export function calculateDistanceMeters(origin = {}, destination = {}) {
  const originLat = Number(origin.latitude);
  const originLng = Number(origin.longitude);
  const destinationLat = Number(destination.latitude);
  const destinationLng = Number(destination.longitude);

  if (![originLat, originLng, destinationLat, destinationLng].every(Number.isFinite)) {
    return null;
  }

  const earthRadiusMeters = 6371000;
  const latDelta = toRadians(destinationLat - originLat);
  const lngDelta = toRadians(destinationLng - originLng);
  const a =
    Math.sin(latDelta / 2) ** 2 +
    Math.cos(toRadians(originLat)) * Math.cos(toRadians(destinationLat)) * Math.sin(lngDelta / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusMeters * c;
}

export async function captureBrowserLocation(options = {}) {
  if (typeof window === "undefined" || !navigator?.geolocation) {
    throw new Error("Live location is not available in this browser.");
  }

  const settings = { ...GEOLOCATION_OPTIONS, ...options };

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          latitude: Number(position.coords?.latitude),
          longitude: Number(position.coords?.longitude),
          accuracyMeters: Math.round(Number(position.coords?.accuracy || 0)),
          capturedAt: new Date(position.timestamp || Date.now()).toISOString(),
        }),
      (error) => {
        const messageMap = {
          1: "Location permission was denied. Attendance requires live location while class is active.",
          2: "Current location could not be detected. Move to an open area and try again.",
          3: "Location request timed out. Try again while you are inside the classroom.",
        };

        reject(new Error(messageMap[error?.code] || "Unable to capture live location for attendance."));
      },
      settings
    );
  });
}

export async function requestBrowserLocationAccess(options = {}) {
  await captureBrowserLocation(options);
  return getBrowserLocationPermissionState();
}

export function evaluateSessionGeofence(session = {}, location = {}) {
  const radiusMeters = Math.max(10, toNumber(session?.geofence_radius_meters, 0));
  const locationRequired = isSessionLocationLocked(session);

  if (!locationRequired) {
    return {
      required: false,
      withinBoundary: true,
      distanceMeters: 0,
      effectiveDistanceMeters: 0,
      radiusMeters: 0,
      accuracyMeters: toNumber(location?.accuracyMeters, 0),
      suspiciousReasons: [],
    };
  }

  const distanceMeters =
    calculateDistanceMeters(
      {
        latitude: session.classroom_latitude,
        longitude: session.classroom_longitude,
      },
      {
        latitude: location.latitude,
        longitude: location.longitude,
      }
    ) ?? Number.POSITIVE_INFINITY;

  const accuracyMeters = Math.max(0, toNumber(location?.accuracyMeters, 0));
  const effectiveDistanceMeters = Math.max(0, distanceMeters - accuracyMeters);
  const suspiciousReasons = [];

  if (accuracyMeters > Math.max(35, radiusMeters * 0.75)) {
    suspiciousReasons.push("Location accuracy is weak near the classroom boundary");
  }

  const withinBoundary = effectiveDistanceMeters <= radiusMeters;

  if (!withinBoundary) {
    suspiciousReasons.push("Outside the teacher's live classroom boundary");
  }

  return {
    required: true,
    withinBoundary,
    distanceMeters: Math.round(distanceMeters),
    effectiveDistanceMeters: Math.round(effectiveDistanceMeters),
    radiusMeters,
    accuracyMeters,
    suspiciousReasons,
  };
}

export function isSessionCurrentlyOpen(session = {}) {
  return !session?.finalizedAt && new Date(session.expiresAt || 0).getTime() > Date.now();
}

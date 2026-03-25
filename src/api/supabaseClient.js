import { supabase } from "@/lib/supabase";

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

function tableKey(table) {
  return `${LOCAL_ENTITY_PREFIX}${table}`;
}

function readRows(table) {
  return readLocal(tableKey(table), []);
}

function writeRows(table, rows) {
  writeLocal(tableKey(table), rows);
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
  const message = error?.message ?? "";
  return (
    message.includes("relation") ||
    message.includes("schema cache") ||
    message.includes("row-level security") ||
    message.includes("permission denied") ||
    message.includes("Invalid API key")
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

function createEntityClient(table) {
  return {
    async list(sort) {
      return runWithFallback(
        async () => {
          let query = supabase.from(table).select("*");
          query = applySortToQuery(query, sort);
          const { data, error } = await query;
          if (error) throw error;
          return data ?? [];
        },
        () => sortRows(readRows(table), sort)
      );
    },

    async filter(filters = {}, sort) {
      return runWithFallback(
        async () => {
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
          return data ?? [];
        },
        () => sortRows(readRows(table).filter((row) => matchesFilters(row, filters)), sort)
      );
    },

    async create(payload) {
      const recordPayload = {
        ...payload,
        id: payload?.id ?? makeId(),
        created_date: payload?.created_date ?? new Date().toISOString(),
      };

      return runWithFallback(
        async () => {
          const { data, error } = await supabase.from(table).insert(recordPayload).select().single();
          if (error) throw error;
          return { ...recordPayload, ...data };
        },
        () => {
          const rows = readRows(table);
          const record = recordPayload;
          writeRows(table, [...rows, record]);
          return record;
        }
      );
    },

    async bulkCreate(payloads = []) {
      const recordsPayload = payloads.map((payload) => ({
        ...payload,
        id: payload?.id ?? makeId(),
        created_date: payload?.created_date ?? new Date().toISOString(),
      }));

      return runWithFallback(
        async () => {
          const { data, error } = await supabase.from(table).insert(recordsPayload).select();
          if (error) throw error;
          return (data ?? []).map((row, index) => ({
            ...recordsPayload[index],
            ...row,
          }));
        },
        () => {
          const rows = readRows(table);
          const records = recordsPayload;
          writeRows(table, [...rows, ...records]);
          return records;
        }
      );
    },

    async update(id, payload) {
      return runWithFallback(
        async () => {
          const { data, error } = await supabase
            .from(table)
            .update(payload)
            .eq("id", id)
            .select()
            .single();
          if (error) throw error;
          return data;
        },
        () => {
          const rows = readRows(table);
          const nextRows = rows.map((row) =>
            row.id === id ? { ...row, ...payload, updated_date: new Date().toISOString() } : row
          );
          writeRows(table, nextRows);
          return nextRows.find((row) => row.id === id) ?? { id, ...payload };
        }
      );
    },

    async delete(id) {
      return runWithFallback(
        async () => {
          const { data, error } = await supabase
            .from(table)
            .delete()
            .eq("id", id)
            .select()
            .maybeSingle();
          if (error) throw error;
          return data ?? { id };
        },
        () => {
          const rows = readRows(table);
          const removed = rows.find((row) => row.id === id) ?? { id };
          writeRows(
            table,
            rows.filter((row) => row.id !== id)
          );
          return removed;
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

    async signIn({ email, password }) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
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

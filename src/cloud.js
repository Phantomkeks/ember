import { createClient } from "@supabase/supabase-js";
import { records, acknowledge, mergeRemote } from "./storage.js";
import { validateWorkout } from "./data.js";

export function validateConfig(url, key) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Enter your Supabase project URL, including https://.");
  }
  if (
    parsed.protocol !== "https:" &&
    !(
      parsed.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(parsed.hostname)
    )
  )
    throw new Error("Your Supabase URL must use HTTPS.");
  if (
    parsed.pathname !== "/" ||
    parsed.search ||
    parsed.hash ||
    parsed.username ||
    parsed.password
  )
    throw new Error("Use the project URL without a path or query.");
  if (key.startsWith("sb_secret_"))
    throw new Error("Use a publishable key, never a secret key.");
  if (key.startsWith("eyJ")) {
    try {
      const payload = JSON.parse(
        atob(key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
      );
      if (payload.role !== "anon") throw new Error();
    } catch {
      throw new Error("Use the public anon key, never a service_role key.");
    }
  } else if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))
    throw new Error("Enter a Supabase publishable key or public anon key.");
  return { url: parsed.origin, key };
}

export function makeClient(config) {
  if (!config?.url || !config?.key) return null;
  return createClient(config.url, config.key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

export function accountScope(config, user) {
  return user ? `${config.url}:${user.id}` : "device";
}

// Rows per request: large enough that an import syncs in a few requests, small enough
// to keep each request body and delete URL well within server limits.
const BATCH_SIZE = 100;

function* batches(items) {
  for (let start = 0; start < items.length; start += BATCH_SIZE)
    yield items.slice(start, start + BATCH_SIZE);
}

const remoteRow = (item, userId) => ({
  id: item.id,
  user_id: userId,
  name: item.name,
  workout_date: item.workout_date,
  comment: item.comment,
  template: item.template,
  phase: item.phase,
  exercises: item.exercises,
  session: item.session || {},
  created_at: item.created_at,
  updated_at: item.updated_at,
});

export async function synchronize(client, scope, userId) {
  const pending = (await records(scope)).filter((row) => row.dirty);
  const deletions = pending.filter((row) => row.deleted);
  const updates = pending.filter((row) => !row.deleted);
  for (const batch of batches(deletions)) {
    const { error } = await client
      .from("workouts")
      .delete()
      .eq("user_id", userId)
      .in(
        "id",
        batch.map((row) => row.id),
      );
    if (error) throw error;
    await acknowledge(batch);
  }
  for (const batch of batches(updates)) {
    const { error } = await client.from("workouts").upsert(
      batch.map((row) => remoteRow(row.payload, userId)),
      { onConflict: "user_id,id" },
    );
    if (error) throw error;
    await acknowledge(batch);
  }
  const payloads = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await client
      .from("workouts")
      .select("*")
      .eq("user_id", userId)
      .order("id")
      .range(offset, offset + 999);
    if (error) throw error;
    payloads.push(...data);
    if (data.length < 1000) break;
  }
  // Remote rows are shown in the app, so they get the same checks as a backup import.
  const valid = payloads.flatMap((row) => {
    try {
      const { user_id: _owner, ...workout } = validateWorkout(row);
      return [{ ...workout, updated_at: row.updated_at }];
    } catch {
      return [];
    }
  });
  await mergeRemote(scope, valid, new Set(payloads.map((row) => row.id)));
}

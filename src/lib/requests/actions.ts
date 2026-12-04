"use server";

import { createClient } from "@/lib/supabase/server";
import { dbErrorKey, formToObject, zodToState, type FormState } from "@/lib/forms";
import { contactSchema, interestSchema, quotationSchema } from "@/lib/validation/requests";

// Visitors' requests. Inserts are column-limited and rate-limited in the database;
// the hidden "website" field catches simple bots. Nothing is read back.

function spam(fields: Record<string, unknown>) {
  return typeof fields.website === "string" && fields.website.length > 0;
}

export async function submitContact(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formToObject(formData);
  if (spam(raw)) return { ok: true }; // pretend success to bots
  const parsed = contactSchema.safeParse(raw);
  if (!parsed.success) return zodToState(parsed.error);
  const { website: _w, ...row } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("contact_requests").insert(row);
  return error ? { error: dbErrorKey(error) } : { ok: true };
}

export async function submitInterest(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formToObject(formData);
  if (spam(raw)) return { ok: true };
  const parsed = interestSchema.safeParse(raw);
  if (!parsed.success) return zodToState(parsed.error);
  const { website: _w, ...row } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("registration_requests").insert(row);
  return error ? { error: dbErrorKey(error) } : { ok: true };
}

export async function submitQuotation(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = formToObject(formData);
  if (spam(raw)) return { ok: true };
  const courseIds =
    raw.course_ids === undefined ? [] : Array.isArray(raw.course_ids) ? raw.course_ids : [raw.course_ids];
  const parsed = quotationSchema.safeParse({ ...raw, course_ids: courseIds });
  if (!parsed.success) return zodToState(parsed.error);
  const { website: _w, ...row } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("quotation_requests").insert(row);
  return error ? { error: dbErrorKey(error) } : { ok: true };
}

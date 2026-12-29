import { revalidatePath } from "@/lib/runtime/cache";
import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";
import { NotAllowedError, requireRoleForAction } from "@/lib/auth/guard";
import { dbErrorKey, formToObject, zodToState, type FormState } from "@/lib/forms";
import {
  courseSchema,
  deliveryModesSchema,
  lessonSchema,
  moduleSchema,
  priceSchema,
} from "@/lib/validation/catalog";
import { courseSlug } from "@/lib/catalog/course-slug";
import { groupSchema } from "@/lib/validation/group";
import { uuid } from "@/lib/validation/common";

// Every action re-checks the caller on the server; RLS checks the permission again.

async function guard() {
  try {
    return await requireRoleForAction(["admin"]);
  } catch (e) {
    if (e instanceof NotAllowedError) return null;
    throw e;
  }
}

/** Course content is also the presenting trainer's; the database decides for which course. */
async function contentGuard() {
  try {
    return await requireRoleForAction(["trainer"]);
  } catch (e) {
    if (e instanceof NotAllowedError) return null;
    throw e;
  }
}

function localeFrom(raw: Record<string, unknown>): Locale {
  const v = raw.locale;
  return typeof v === "string" && hasLocale(routing.locales, v) ? v : routing.defaultLocale;
}

function refreshPublic() {
  revalidatePath("/", "layout");
}

/** The courses a trainer presents: ticked ones are added, unticked ones removed. */
export async function saveTrainerCourses(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const trainer = uuid.safeParse(raw.trainer_id);
  const ticked = uuid.array().safeParse([raw.course ?? []].flat());
  if (!trainer.success || !ticked.success) return { error: "invalid" };
  const held = await ctx.supabase.from("course_trainers").select("course_id").eq("trainer_id", trainer.data);
  if (held.error) return { error: dbErrorKey(held.error) };
  const current = held.data.map((x) => x.course_id);
  const removed = current.filter((c) => !ticked.data.includes(c));
  const added = ticked.data.filter((c) => !current.includes(c));
  if (removed.length) {
    const { error } = await ctx.supabase.from("course_trainers").delete().eq("trainer_id", trainer.data).in("course_id", removed);
    if (error) return { error: dbErrorKey(error) };
  }
  if (added.length) {
    const { error } = await ctx.supabase
      .from("course_trainers")
      .insert(added.map((course_id) => ({ course_id, trainer_id: trainer.data })));
    if (error) return { error: dbErrorKey(error) };
  }
  refreshPublic();
  return { ok: true };
}

// ------------------------------------------------------------------ delete
export async function deleteRow(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await contentGuard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const tables = [
    "course_pricing",
    "course_modules",
    "lessons",
    "question_bank",
    "question_answers",
    "exams",
    "course_groups",
  ] as const;
  const table = tables.find((t) => t === raw.table);
  const id = uuid.safeParse(raw.id);
  if (!table || !id.success) return { error: "invalid" };
  const { error } = await ctx.supabase.from(table).delete().eq("id", id.data);
  if (error) return { error: dbErrorKey(error) };
  refreshPublic();
  const back =
    typeof raw.redirect === "string" && raw.redirect.startsWith("/") && !raw.redirect.startsWith("//")
      ? raw.redirect
      : null;
  if (back) redirect(back);
  return { ok: true };
}

// ------------------------------------------------------------------ training groups
export async function saveGroup(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const parsed = groupSchema.safeParse(raw);
  if (!parsed.success) return zodToState(parsed.error);
  const { id, trainer_id, ...group } = parsed.data;
  // The database gives a new group its code.
  const saved = id
    ? await ctx.supabase.from("course_groups").update(group).eq("id", id).select("id").single()
    : await ctx.supabase.from("course_groups").insert(group).select("id").single();
  if (saved.error) return { error: dbErrorKey(saved.error) };
  const removed = await ctx.supabase.from("group_trainers").delete().eq("group_id", saved.data.id);
  if (removed.error) return { error: dbErrorKey(removed.error) };
  if (trainer_id) {
    const added = await ctx.supabase.from("group_trainers").insert({ group_id: saved.data.id, trainer_id });
    if (added.error) return { error: dbErrorKey(added.error) };
  }
  refreshPublic();
  return { ok: true };
}

// ------------------------------------------------------------------ courses
export async function saveCourse(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const parsed = courseSchema.safeParse(raw);
  if (!parsed.success) return zodToState(parsed.error);
  const id = typeof raw.id === "string" && raw.id ? raw.id : null;
  if (id) {
    const { error } = await ctx.supabase.from("courses").update(parsed.data).eq("id", id);
    if (error) return { error: dbErrorKey(error) };
    refreshPublic();
    return { ok: true };
  }
  // A new course joins the company's program and goes to the end of the list.
  const [program, last] = await Promise.all([
    ctx.supabase.from("programs").select("id").order("sort_order").limit(1).single(),
    ctx.supabase.from("courses").select("sort_order").order("sort_order", { ascending: false }).limit(1),
  ]);
  if (program.error) return { error: dbErrorKey(program.error) };
  const slug = courseSlug(parsed.data.title_en);
  const insert = (value: string) =>
    ctx.supabase
      .from("courses")
      .insert({
        ...parsed.data,
        program_id: program.data.id,
        slug: value,
        sort_order: (last.data?.[0]?.sort_order ?? 0) + 1,
      })
      .select("id")
      .single();
  let made = await insert(slug);
  // Another course already has this address: tell them apart with a short suffix.
  if (made.error?.code === "23505") made = await insert(`${slug}-${Date.now().toString(36)}`);
  if (made.error) return { error: dbErrorKey(made.error) };
  refreshPublic();
  redirect(`/${localeFrom(raw)}/admin/courses/edit?id=${made.data.id}&tab=details`);
}

/**
 * Deletes a course nobody has registered in. Groups hold registrations (the database refuses to
 * remove one that has any), so a course with trainees, past or present, can only be archived.
 */
export async function deleteCourse(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const id = uuid.safeParse(raw.id);
  if (!id.success) return { error: "invalid" };
  if (raw.confirm !== "on") return { fieldErrors: { confirm: "required" } };
  const inUse = (code?: string) => code === "23503";
  const groups = await ctx.supabase.from("course_groups").delete().eq("course_id", id.data);
  if (groups.error) return { error: inUse(groups.error.code) ? "courseHasRecords" : dbErrorKey(groups.error) };
  const course = await ctx.supabase.from("courses").delete().eq("id", id.data);
  if (course.error) return { error: inUse(course.error.code) ? "courseHasRecords" : dbErrorKey(course.error) };
  refreshPublic();
  redirect(`/${localeFrom(raw)}/admin/courses`);
}

export async function saveDeliveryModes(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const courseId = uuid.safeParse(raw.course_id);
  const modes = raw.modes === undefined ? [] : Array.isArray(raw.modes) ? raw.modes : [raw.modes];
  const parsed = deliveryModesSchema.safeParse({ modes });
  if (!courseId.success || !parsed.success) return { error: "invalid" };
  const { data: existing, error: readError } = await ctx.supabase
    .from("course_delivery_options")
    .select("id, mode")
    .eq("course_id", courseId.data);
  if (readError) return { error: dbErrorKey(readError) };
  const keep = new Set(parsed.data.modes);
  const toDelete = (existing ?? [])
    .filter((e) => !keep.has(e.mode as (typeof parsed.data.modes)[number]))
    .map((e) => e.id);
  const have = new Set((existing ?? []).map((e) => e.mode));
  const toAdd = parsed.data.modes
    .filter((m) => !have.has(m))
    .map((mode) => ({ course_id: courseId.data, mode }));
  if (toDelete.length) {
    const { error } = await ctx.supabase.from("course_delivery_options").delete().in("id", toDelete);
    if (error) return { error: dbErrorKey(error) };
  }
  if (toAdd.length) {
    const { error } = await ctx.supabase.from("course_delivery_options").insert(toAdd);
    if (error) return { error: dbErrorKey(error) };
  }
  refreshPublic();
  return { ok: true };
}

export async function addPrice(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const courseId = uuid.safeParse(raw.course_id);
  const parsed = priceSchema.safeParse(raw);
  if (!courseId.success) return { error: "invalid" };
  if (!parsed.success) return zodToState(parsed.error);
  const { error } = await ctx.supabase
    .from("course_pricing")
    .insert({ ...parsed.data, amount_lyd: parsed.data.amount_lyd!, course_id: courseId.data });
  if (error) return { error: dbErrorKey(error) };
  refreshPublic();
  return { ok: true };
}

/** Whether a course may be paid in two parts, and the first part's share. */
export async function savePaymentSplit(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const id = uuid.safeParse(raw.course_id);
  const text = String(raw.percent ?? "").trim();
  const percent = text === "" ? null : Number(text);
  if (!id.success || (percent !== null && !(Number.isInteger(percent) && percent >= 1 && percent <= 99)))
    return { error: "invalid" };
  const { error } = await ctx.supabase.from("courses").update({ first_payment_percent: percent }).eq("id", id.data);
  if (error) return { error: dbErrorKey(error) };
  refreshPublic();
  return { ok: true };
}

export async function setPricePublished(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const id = uuid.safeParse(raw.id);
  if (!id.success) return { error: "invalid" };
  const { error } = await ctx.supabase
    .from("course_pricing")
    .update({ is_published: raw.publish === "1" })
    .eq("id", id.data);
  if (error) return { error: dbErrorKey(error) };
  refreshPublic();
  return { ok: true };
}

/** Adds a unit, or renames and reorders one when an id is given. */
export async function saveModule(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await contentGuard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const courseId = uuid.safeParse(raw.course_id);
  const parsed = moduleSchema.safeParse(raw);
  if (!courseId.success) return { error: "invalid" };
  if (!parsed.success) return zodToState(parsed.error);
  const id = uuid.safeParse(raw.id);
  if (raw.id !== undefined && !id.success) return { error: "invalid" };
  const { error } = id.success
    ? await ctx.supabase.from("course_modules").update(parsed.data).eq("id", id.data).eq("course_id", courseId.data)
    : await ctx.supabase.from("course_modules").insert({ ...parsed.data, course_id: courseId.data });
  if (error) return { error: dbErrorKey(error) };
  refreshPublic();
  return { ok: true };
}

/** Adds a lesson, or updates it when an id is given. */
export async function saveLesson(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await contentGuard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const parsed = lessonSchema.safeParse(raw);
  if (!parsed.success) return zodToState(parsed.error);
  if (raw.id !== undefined) {
    const id = uuid.safeParse(raw.id);
    if (!id.success) return { error: "invalid" };
    const { module_id: _moduleId, ...fields } = parsed.data;
    const { error } = await ctx.supabase.from("lessons").update(fields).eq("id", id.data);
    if (error) return { error: dbErrorKey(error) };
  } else {
    const { error } = await ctx.supabase.from("lessons").insert(parsed.data);
    if (error) return { error: dbErrorKey(error) };
  }
  refreshPublic();
  return { ok: true };
}

// ------------------------------------------------------------------ site settings


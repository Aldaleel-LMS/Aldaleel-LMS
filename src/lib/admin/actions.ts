import { revalidatePath } from "@/lib/runtime/cache";
import { redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";
import { NotAllowedError, requireRoleForAction } from "@/lib/auth/guard";
import { dbErrorKey, formToObject, zodToState, type FormState } from "@/lib/forms";
import {
  articleSchema,
  categorySchema,
  certificationSchema,
  courseSchema,
  deliveryModesSchema,
  lessonSchema,
  moduleSchema,
  priceSchema,
  resourceSchema,
} from "@/lib/validation/catalog";
import { handleRequestSchema, REQUEST_STATUSES } from "@/lib/validation/requests";
import { uuid } from "@/lib/validation/common";
import { trainerContactSchema, trainerSchema } from "@/lib/validation/trainers";
import { SETTING_KEYS } from "./setting-keys";
import { applyCourseDefinition } from "./course-definitions";

// Every action re-checks the caller on the server; RLS checks the permission again.

async function guard() {
  try {
    return await requireRoleForAction(["admin"]);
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

// ------------------------------------------------------------------ categories
export async function saveCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const parsed = categorySchema.safeParse(raw);
  if (!parsed.success) return zodToState(parsed.error);
  const id = typeof raw.id === "string" && raw.id ? raw.id : null;
  const { error } = id
    ? await ctx.supabase.from("program_categories").update(parsed.data).eq("id", id)
    : await ctx.supabase.from("program_categories").insert(parsed.data);
  if (error) return { error: dbErrorKey(error) };
  refreshPublic();
  return { ok: true };
}

export async function deleteRow(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const tables = [
    "program_categories",
    "courses",
    "course_pricing",
    "course_modules",
    "lessons",
    "lesson_resources",
    "course_groups",
    "group_sessions",
    "articles",
    "question_bank",
    "question_answers",
    "exams",
    "trainer_profiles",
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

// ------------------------------------------------------------------ certifications
export async function saveCertification(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const parsed = certificationSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  const { code, ...rest } = parsed.data;
  const { error } = await ctx.supabase.from("professional_certifications").update(rest).eq("code", code);
  if (error) return { error: dbErrorKey(error) };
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
  // Title, slug, objectives and requirements come from the course definitions.
  const course = applyCourseDefinition(parsed.data, !id);
  if (!course) return { fieldErrors: { slug: "pickCourse" } };
  if (id) {
    const { error } = await ctx.supabase.from("courses").update(course).eq("id", id);
    if (error) return { error: dbErrorKey(error) };
    refreshPublic();
    return { ok: true };
  }
  // Programs are no longer managed; every new course joins the first program
  // (courses.program_id is still required until the database cleanup).
  const { data: program } = await ctx.supabase
    .from("programs")
    .select("id")
    .order("sort_order")
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (!program) return { error: "invalid" };
  const { data, error } = await ctx.supabase
    .from("courses")
    .insert({ ...course, program_id: program.id })
    .select("id")
    .single();
  if (error) return { error: dbErrorKey(error) };
  refreshPublic();
  redirect(`/${localeFrom(raw)}/admin/courses/edit/?id=${data.id}&created=1`);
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

export async function addModule(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const courseId = uuid.safeParse(raw.course_id);
  const parsed = moduleSchema.safeParse(raw);
  if (!courseId.success) return { error: "invalid" };
  if (!parsed.success) return zodToState(parsed.error);
  const { error } = await ctx.supabase
    .from("course_modules")
    .insert({ ...parsed.data, course_id: courseId.data });
  if (error) return { error: dbErrorKey(error) };
  refreshPublic();
  return { ok: true };
}

/** Adds a lesson, or updates it when an id is given. */
export async function saveLesson(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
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

/** Adds a link resource to a lesson. (File uploads come with storage in a later phase.) */
export async function addResource(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const parsed = resourceSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  const { error } = await ctx.supabase.from("lesson_resources").insert({ ...parsed.data, kind: "link" });
  if (error) return { error: dbErrorKey(error) };
  refreshPublic();
  return { ok: true };
}

// ------------------------------------------------------------------ articles
export async function saveArticle(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const parsed = articleSchema.safeParse(raw);
  if (!parsed.success) return zodToState(parsed.error);
  const id = typeof raw.id === "string" && raw.id ? raw.id : null;
  if (id) {
    const { error } = await ctx.supabase.from("articles").update(parsed.data).eq("id", id);
    if (error) return { error: dbErrorKey(error) };
    refreshPublic();
    return { ok: true };
  }
  const { data, error } = await ctx.supabase.from("articles").insert(parsed.data).select("id").single();
  if (error) return { error: dbErrorKey(error) };
  refreshPublic();
  redirect(`/${localeFrom(raw)}/admin/articles/edit/?id=${data.id}&created=1`);
}

// ------------------------------------------------------------------ requests
export async function handleRequest(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const parsed = handleRequestSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodToState(parsed.error);
  const { kind, id, status, staff_note, quoted_amount_lyd } = parsed.data;
  if (!(REQUEST_STATUSES[kind] as readonly string[]).includes(status)) return { error: "invalid" };
  const { error } =
    kind === "quotation"
      ? await ctx.supabase
          .from("quotation_requests")
          .update({ status, staff_note, quoted_amount_lyd })
          .eq("id", id)
      : await ctx.supabase
          .from(kind === "registration" ? "registration_requests" : "contact_requests")
          .update({ status, staff_note })
          .eq("id", id);
  if (error) return { error: dbErrorKey(error) };
  revalidatePath("/[locale]/admin", "layout");
  return { ok: true };
}

// ------------------------------------------------------------------ trainers and testimonials
export async function saveTrainer(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const parsed = trainerSchema.safeParse(raw);
  const contact = trainerContactSchema.safeParse(raw);
  if (!parsed.success || !contact.success) {
    const fieldErrors = {
      ...(parsed.success ? {} : zodToState(parsed.error).fieldErrors),
      ...(contact.success ? {} : zodToState(contact.error).fieldErrors),
    };
    return { fieldErrors };
  }
  const id = uuid.safeParse(raw.id);
  const { data: saved, error } = id.success
    ? await ctx.supabase.from("trainer_profiles").update(parsed.data).eq("id", id.data).select("id").single()
    : await ctx.supabase.from("trainer_profiles").insert(parsed.data).select("id").single();
  if (error) return { error: dbErrorKey(error) };
  refreshPublic();

  const { phone, email } = contact.data;
  const contacts = ctx.supabase.from("trainer_contacts");
  const { error: contactError } =
    phone || email
      ? await contacts.upsert({ trainer_id: saved.id, phone, email })
      : id.success
        ? await contacts.delete().eq("trainer_id", saved.id)
        : { error: null };
  if (contactError) {
    // The table arrives with migration 20261210000000; until it runs, say so plainly.
    if (contactError.code === "PGRST205" || contactError.code === "42P01") {
      return phone || email ? { error: "contactsNotReady" } : { ok: true };
    }
    return { error: dbErrorKey(contactError) };
  }
  return { ok: true };
}

export async function setTestimonialApproval(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const id = uuid.safeParse(raw.id);
  if (!id.success) return { error: "invalid" };
  const { error } = await ctx.supabase.rpc("set_testimonial_approval", {
    p_rating_id: id.data,
    p_approved: raw.approved === "true",
  });
  if (error) return { error: dbErrorKey(error) };
  refreshPublic();
  return { ok: true };
}

// ------------------------------------------------------------------ site settings

export async function saveSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await guard();
  if (!ctx) return { error: "notAllowed" };
  const raw = formToObject(formData);
  const rows = SETTING_KEYS.map((key) => {
    const ar = typeof raw[`${key}:ar`] === "string" ? (raw[`${key}:ar`] as string).trim() : "";
    const en = typeof raw[`${key}:en`] === "string" ? (raw[`${key}:en`] as string).trim() : "";
    return { key, value_ar: ar || null, value_en: en || null, is_public: true, updated_by: ctx.user.id };
  });
  if (rows.some((r) => (r.value_ar?.length ?? 0) > 50000 || (r.value_en?.length ?? 0) > 50000)) {
    return { error: "tooLong" };
  }
  const { error } = await ctx.supabase.from("site_settings").upsert(rows, { onConflict: "key" });
  if (error) return { error: dbErrorKey(error) };
  refreshPublic();
  return { ok: true };
}

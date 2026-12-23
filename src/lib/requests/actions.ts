import type { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { INTEREST_PREFIX } from "@/lib/site/content";
import { dbErrorKey, formToObject, zodToState, type FormState } from "@/lib/forms";
import {
  contactSchema,
  interestSchema,
  courseInterestSchema,
  quotationSchema,
} from "@/lib/validation/requests";

// Visitors' requests. Inserts are column-limited and rate-limited in the database;
// the hidden "website" field catches simple bots. Nothing is read back.

type Client = Awaited<ReturnType<typeof createClient>>;

/** One public form: drop bots, validate, insert. */
function publicForm<S extends z.ZodType>(
  schema: S,
  insert: (supabase: Client, data: z.output<S>) => PromiseLike<{ error: Parameters<typeof dbErrorKey>[0] | null }>,
) {
  return async (_prev: FormState, formData: FormData): Promise<FormState> => {
    const raw = formToObject(formData);
    if (typeof raw.website === "string" && raw.website) return { ok: true }; // pretend success to bots
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return zodToState(parsed.error);
    const { error } = await insert(await createClient(), parsed.data);
    return error ? { error: dbErrorKey(error) } : { ok: true };
  };
}

export const submitContact = publicForm(contactSchema, (supabase, { website: _w, ...row }) =>
  supabase.from("contact_requests").insert(row),
);

export const submitInterest = publicForm(interestSchema, (supabase, { website: _w, ...row }) =>
  supabase.from("registration_requests").insert(row),
);

/** Interest in one of the five courses before it opens; kept with the contact requests. */
export const submitCourseInterest = publicForm(
  courseInterestSchema,
  (supabase, { name, email, phone, course, preferred_mode, locale }) =>
    supabase.from("contact_requests").insert({
      name,
      email,
      phone,
      locale,
      subject: `${INTEREST_PREFIX} ${course}`,
      message: [`Course: ${course}`, `Format: ${preferred_mode || "-"}`, "Consent to be contacted: yes"].join(
        "\n",
      ),
    }),
);

export const submitQuotation = publicForm(quotationSchema, (supabase, { website: _w, ...row }) =>
  supabase.from("quotation_requests").insert(row),
);

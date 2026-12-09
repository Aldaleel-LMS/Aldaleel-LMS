"use client";

import { useLocale, useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Checkbox, Honeypot, SelectInput, TextArea, TextInput } from "@/components/ui/form-fields";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { COURSE_DEFINITIONS } from "@/lib/admin/course-definitions";
import { DELIVERY_MODES } from "@/lib/validation/catalog";
import { submitContact, submitInterest, submitCourseInterest, submitQuotation } from "@/lib/requests/actions";

function Common() {
  const locale = useLocale();
  return (
    <>
      <input type="hidden" name="locale" value={locale} />
      <Honeypot />
    </>
  );
}

export function CourseInterestForm({ course }: { course?: string }) {
  const t = useTranslations("Requests");
  const s = useTranslations("Site");
  const c = useTranslations("Catalog.modes");
  const footer = useTranslations("Footer");
  const locale = useLocale();
  return (
    <ActionForm action={submitCourseInterest} successMessage={s("formSent")} resetOnSuccess>
      <Common />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput name="name" label={t("name")} autoComplete="name" required maxLength={120} />
        <TextInput name="email" type="email" label={t("email")} autoComplete="email" dir="ltr" required />
        <TextInput name="phone" type="tel" label={s("whatsapp")} autoComplete="tel" dir="ltr" required />
        <SelectInput
          name="course"
          label={s("course")}
          defaultValue={course ?? ""}
          required
          options={[
            { value: "", label: s("chooseCourse") },
            ...COURSE_DEFINITIONS.map((d) => ({
              value: d.slug,
              label: locale === "en" ? d.title_en : d.title_ar,
            })),
          ]}
        />
        <SelectInput
          name="preferred_mode"
          label={s("format")}
          defaultValue=""
          options={[
            { value: "", label: t("noPreference") },
            ...DELIVERY_MODES.map((m) => ({ value: m, label: c(m) })),
          ]}
        />
      </div>
      <Checkbox name="consent" label={s("consent")} required />
      <Link href="/privacy" className="self-start text-sm">
        {footer("privacy")}
      </Link>
      <Button type="submit" className="self-start">
        {s("submit")}
      </Button>
    </ActionForm>
  );
}

export function ContactForm() {
  const t = useTranslations("Requests");
  const f = useTranslations("Forms");
  return (
    <ActionForm action={submitContact} successMessage={f("sent")} resetOnSuccess>
      <Common />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput name="name" label={t("name")} autoComplete="name" required maxLength={120} />
        <TextInput name="email" type="email" label={t("email")} autoComplete="email" dir="ltr" required />
        <TextInput
          name="phone"
          type="tel"
          label={`${t("phone")} (${f("optional")})`}
          autoComplete="tel"
          dir="ltr"
        />
        <TextInput name="subject" label={`${t("subject")} (${f("optional")})`} maxLength={200} />
      </div>
      <TextArea name="message" label={t("message")} required rows={5} maxLength={5000} />
      <p className="text-xs text-muted">{t("privacyNote")}</p>
      <Button type="submit" className="self-start">
        {t("submitContact")}
      </Button>
    </ActionForm>
  );
}

export function InterestForm({ courseId, modes }: { courseId: string; modes: string[] }) {
  const t = useTranslations("Requests");
  const f = useTranslations("Forms");
  const c = useTranslations("Catalog.modes");
  return (
    <ActionForm action={submitInterest} successMessage={f("sent")} resetOnSuccess>
      <Common />
      <input type="hidden" name="course_id" value={courseId} />
      <TextInput name="name" label={t("name")} autoComplete="name" required maxLength={120} />
      <TextInput name="email" type="email" label={t("email")} autoComplete="email" dir="ltr" required />
      <TextInput
        name="phone"
        type="tel"
        label={`${t("phone")} (${f("optional")})`}
        autoComplete="tel"
        dir="ltr"
      />
      {modes.length > 0 ? (
        <SelectInput
          name="preferred_mode"
          label={t("preferredMode")}
          defaultValue=""
          options={[
            { value: "", label: t("noPreference") },
            ...modes.map((m) => ({ value: m, label: c(m as "in_person") })),
          ]}
        />
      ) : null}
      <p className="text-xs text-muted">{t("privacyNote")}</p>
      <Button type="submit">{t("submitInterest")}</Button>
    </ActionForm>
  );
}

export function QuotationForm({ courses }: { courses: { id: string; label: string }[] }) {
  const t = useTranslations("Requests");
  const f = useTranslations("Forms");
  return (
    <ActionForm action={submitQuotation} successMessage={f("sent")} resetOnSuccess>
      <Common />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput
          name="organization_name"
          label={t("organization")}
          autoComplete="organization"
          required
          maxLength={200}
        />
        <TextInput
          name="contact_name"
          label={t("contactName")}
          autoComplete="name"
          required
          maxLength={120}
        />
        <TextInput name="email" type="email" label={t("email")} autoComplete="email" dir="ltr" required />
        <TextInput
          name="phone"
          type="tel"
          label={`${t("phone")} (${f("optional")})`}
          autoComplete="tel"
          dir="ltr"
        />
        <TextInput
          name="participants_count"
          type="number"
          min={1}
          max={10000}
          inputMode="numeric"
          label={`${t("participants")} (${f("optional")})`}
        />
      </div>
      {courses.length > 0 ? (
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-sm font-medium">{`${t("courses")} (${f("optional")})`}</legend>
          {courses.map((c) => (
            <Checkbox key={c.id} name="course_ids" value={c.id} label={c.label} />
          ))}
        </fieldset>
      ) : null}
      <TextArea name="message" label={`${t("message")} (${f("optional")})`} rows={4} maxLength={5000} />
      <p className="text-xs text-muted">{t("privacyNote")}</p>
      <Button type="submit" className="self-start">
        {t("submitQuote")}
      </Button>
    </ActionForm>
  );
}

"use client";

import { useEffect } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, SelectInput, TextInput } from "@/components/ui/form-fields";
import { ENROLLMENT_STATUSES, USER_TYPES, type UserType } from "@/lib/admin/user-types";
import {
  createUser,
  deleteUser,
  enrollUser,
  setEmail,
  setEnrollmentStatus,
  setPassword,
  setUserActive,
  updateUser,
  setEnrollmentTrainer,
  setTrainerCode,
} from "@/lib/admin/users";

function useTypeOptions() {
  const t = useTranslations("Users.type");
  return USER_TYPES.map((value) => ({ value, label: t(value) }));
}

/** Ten characters without look-alikes, always with a letter and a digit. */
function temporaryPassword() {
  const letters = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ";
  const digits = "23456789";
  const random = crypto.getRandomValues(new Uint32Array(10));
  return Array.from(random, (n, i) => {
    const set = i < 7 ? letters : digits;
    return set[n % set.length];
  }).join("");
}

/** `limited`: the registration manager adds trainee accounts only, so no type is offered. */
export function AddUserForm({ limited = false }: { limited?: boolean }) {
  const t = useTranslations("Users");
  const types = useTypeOptions();
  const locale = useLocale();
  return (
    <details className="group">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg bg-brand px-5 font-semibold text-white">
        <span aria-hidden="true">+</span>
        {t("add")}
      </summary>
      <ActionForm action={createUser} resetOnSuccess successMessage={(s) =>
          t(s.notice === "sent" ? "createdEmailed" : s.notice === "failed" ? "createdEmailFailed" : "createdNoEmail")
        } className="mt-3 rounded-xl border border-line bg-white p-4">
        <input type="hidden" name="locale" value={locale} />
        {limited ? <input type="hidden" name="role" value="student" /> : null}
        <div className="grid gap-4 md:grid-cols-2">
          <TextInput name="fullName" label={t("fullName")} hint={t("nameHint")} dir="ltr" required autoComplete="off" />
          <TextInput name="email" type="email" label={t("email")} dir="ltr" required autoComplete="off" />
          <TextInput name="phone" type="tel" label={t("phone")} dir="ltr" autoComplete="off" />
          <div className="flex flex-col gap-2">
            <TextInput name="password" label={t("tempPassword")} hint={t("passwordHint")} dir="ltr" required autoComplete="off" />
            <button
              type="button"
              className="self-start text-sm font-semibold text-brand underline"
              onClick={(e) => {
                const input = e.currentTarget.form?.elements.namedItem("password");
                if (input instanceof HTMLInputElement) input.value = temporaryPassword();
              }}
            >
              {t("generate")}
            </button>
          </div>
          {limited ? null : <SelectInput name="role" label={t("userType")} defaultValue="student" options={types} />}
        </div>
        <div>
          <Button type="submit">{t("create")}</Button>
        </div>
      </ActionForm>
    </details>
  );
}

type UserData = {
  id: string;
  email: string | null;
  full_name_ar: string | null;
  full_name_en: string | null;
  phone: string | null;
  active: boolean;
  type: UserType;
};

export function EditUserForms({ user, isSelf, limited = false }: { user: UserData; isSelf: boolean; limited?: boolean }) {
  const t = useTranslations("Users");
  const types = useTypeOptions();
  const locale = useLocale();
  const id = <input type="hidden" name="id" value={user.id} />;
  // The list's menu opens the page at one of its parts.
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);
  return (
    <>
      <Card>
        <h2 className="mb-3 text-lg font-bold text-brand">{t("details")}</h2>
        <ActionForm action={updateUser}>
          {id}
          <div className="grid gap-4 md:grid-cols-2">
            <TextInput name="fullName" label={t("fullName")} hint={t("nameHint")} defaultValue={user.full_name_en ?? ""} dir="ltr" required />
            <TextInput name="phone" label={t("phone")} defaultValue={user.phone ?? ""} dir="ltr" />
            {isSelf || limited ? null : <SelectInput name="role" label={t("userType")} defaultValue={user.type} options={types} />}
          </div>
          <div>
            <Button type="submit">{t("save")}</Button>
          </div>
        </ActionForm>
      </Card>
      {limited ? null : isSelf ? (
        <p className="text-sm text-muted">{t("selfNote")}</p>
      ) : (
        <Card className="flex flex-col gap-6">
          <h2 className="text-lg font-bold text-brand">{t("account")}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <ActionForm action={setEmail}>
              {id}
              <TextInput name="email" type="email" label={t("email")} defaultValue={user.email ?? ""} dir="ltr" required />
              <div>
                <Button type="submit" variant="secondary">{t("changeEmail")}</Button>
              </div>
            </ActionForm>
            <div id="password">
            <ActionForm action={setPassword} resetOnSuccess successMessage={t("passwordSet")}>
              {id}
              <TextInput name="password" label={t("tempPassword")} hint={t("passwordHint")} dir="ltr" autoComplete="off" required />
              <div>
                <Button type="submit" variant="secondary">{t("setPassword")}</Button>
              </div>
            </ActionForm>
            </div>
          </div>
          <ActionForm action={setUserActive}>
            {id}
            <input type="hidden" name="active" value={user.active ? "0" : "1"} />
            <div>
              <Button type="submit" variant="secondary">{user.active ? t("deactivate") : t("activate")}</Button>
            </div>
          </ActionForm>
          <div id="delete" className="rounded-lg border border-danger p-4">
          <h3 className="mb-2 font-bold text-danger">{t("dangerZone")}</h3>
          <ActionForm action={deleteUser}>
            {id}
            <input type="hidden" name="locale" value={locale} />
            <Checkbox name="confirm" label={t("confirmDelete")} />
            <div>
              <Button type="submit" variant="secondary" className="text-danger">{t("delete")}</Button>
            </div>
          </ActionForm>
          </div>
        </Card>
      )}
    </>
  );
}

/** The letter that goes into this trainer's registration numbers. */
export function TrainerCodeForm({ userId, code }: { userId: string; code: string }) {
  const t = useTranslations("Users");
  return (
    <Card>
      <ActionForm action={setTrainerCode} className="md:max-w-md">
        <input type="hidden" name="id" value={userId} />
        <TextInput key={code} name="code" label={t("trainerCode")} defaultValue={code} dir="ltr" maxLength={3} />
        <div>
          <Button type="submit" variant="secondary">{t("saveTrainer")}</Button>
        </div>
      </ActionForm>
    </Card>
  );
}

export function EnrollmentSection({
  userId,
  courses,
  enrollments,
  trainers,
  limited = false,
}: {
  /** The registration manager cancels only; registering is done in the Registration tab. */
  limited?: boolean;
  userId: string;
  courses: { value: string; label: string }[];
  enrollments: { id: string; course: string; status: string; trainerId: string }[];
  trainers: { value: string; label: string }[];
}) {
  const t = useTranslations("Users");
  const statuses = ENROLLMENT_STATUSES.map((value) => ({ value, label: t(`status.${value}`) }));
  useEffect(() => {
    if (location.hash === "#courses") document.getElementById("courses")?.scrollIntoView();
  }, []);
  return (
    <Card className="flex flex-col gap-4">
      <span id="courses" />
      <h2 className="text-lg font-bold text-brand">{t("courses")}</h2>
      {enrollments.length === 0 ? (
        <p className="text-sm text-muted">{t("noCourses")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {enrollments.map((e) => (
            <li key={e.id} className="flex flex-col gap-2 py-3">
              <span className="font-semibold">{e.course}</span>
              {e.status === "cancelled" ? null : (
                <ActionForm action={setEnrollmentTrainer} className="md:max-w-md">
                  <input type="hidden" name="enrollment_id" value={e.id} />
                  <SelectInput
                    key={e.trainerId}
                    name="trainer_id"
                    label={t("trainer")}
                    defaultValue={e.trainerId}
                    options={[{ value: "", label: t("chooseTrainer") }, ...trainers]}
                    required
                  />
                  <div>
                    <Button type="submit" variant="secondary">{t("saveTrainer")}</Button>
                  </div>
                </ActionForm>
              )}
              {limited ? (
                <span className="text-sm text-muted">{t(`status.${e.status}` as "status.confirmed")}</span>
              ) : (
              <ActionForm action={setEnrollmentStatus} className="md:max-w-md">
                <input type="hidden" name="enrollment_id" value={e.id} />
                <SelectInput
                  key={e.status}
                  name="status"
                  label={t("enrollmentStatus")}
                  defaultValue={e.status}
                  options={e.status === "pending" ? [{ value: "pending", label: t("status.pending"), disabled: true }, ...statuses] : statuses}
                />
                <div>
                  <Button type="submit" variant="secondary">{t("saveStatus")}</Button>
                </div>
              </ActionForm>
              )}
              {e.status === "cancelled" ? null : (
                <ActionForm action={setEnrollmentStatus}>
                  <input type="hidden" name="enrollment_id" value={e.id} />
                  <input type="hidden" name="status" value="cancelled" />
                  <div>
                    <Button type="submit" variant="ghost" className="text-danger">{t("unenroll")}</Button>
                  </div>
                </ActionForm>
              )}
            </li>
          ))}
        </ul>
      )}
      {limited ? null : (
      <ActionForm action={enrollUser} successMessage={t("enrolled")} className="md:max-w-md">
        <input type="hidden" name="id" value={userId} />
        <SelectInput name="course_id" label={t("course")} options={courses} />
        <div>
          <Button type="submit">{t("enroll")}</Button>
        </div>
      </ActionForm>
      )}
    </Card>
  );
}

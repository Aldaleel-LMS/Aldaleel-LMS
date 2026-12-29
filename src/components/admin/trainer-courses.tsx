"use client";

import { useTranslations } from "next-intl";
import { saveTrainerCourses } from "@/lib/admin/actions";
import { ActionForm } from "@/components/ui/action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/form-fields";

export function TrainerCourses({
  id,
  name,
  courses,
  assigned,
  children,
}: {
  id: string;
  name: string;
  courses: { id: string; label: string }[];
  assigned: string[];
  children?: React.ReactNode;
}) {
  const t = useTranslations("Trainers");
  return (
    <Card className="flex flex-col gap-3">
      <h3 className="font-semibold text-brand">{name}</h3>
      <ActionForm action={saveTrainerCourses}>
        <input type="hidden" name="trainer_id" value={id} />
        <div className="grid gap-x-4 md:grid-cols-2">
          {courses.map((c) => (
            <Checkbox key={c.id} name="course" value={c.id} label={c.label} defaultChecked={assigned.includes(c.id)} />
          ))}
        </div>
        <Button type="submit" variant="secondary" className="self-start">
          {t("save")}
        </Button>
      </ActionForm>
      {children}
    </Card>
  );
}

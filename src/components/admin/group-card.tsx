"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/card";
import { DeleteButton } from "@/components/admin/forms";
import { GroupForm } from "@/components/admin/group-form";

/** One training group, with its options. A group with registrations cannot be deleted. */
export function GroupCard({
  courseId,
  group,
  heading,
  details,
  deletable,
  trainers,
  children,
}: {
  courseId: string;
  group: NonNullable<React.ComponentProps<typeof GroupForm>["group"]>;
  heading: React.ReactNode;
  details: string;
  deletable: boolean;
  trainers: { value: string; label: string }[];
  children?: React.ReactNode;
}) {
  const t = useTranslations("Admin.groups");
  const [editing, setEditing] = useState(false);
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {heading}
        <DeleteButton
          table="course_groups"
          id={group.id}
          noDelete={!deletable}
          items={[{ label: t("edit"), onSelect: () => setEditing((v) => !v) }]}
        />
      </div>
      <p className="text-sm text-muted">{details}</p>
      {children}
      {editing ? <GroupForm courseId={courseId} group={group} trainers={trainers} /> : null}
    </Card>
  );
}

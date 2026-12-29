"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { DeleteButton, LessonForm, ModuleForm } from "@/components/admin/forms";
import { VideoForm } from "@/components/admin/video-form";
import { createClient } from "@/lib/supabase/client";
import { revalidatePath } from "@/lib/runtime/cache";

type Ordered = { id: string; sort_order: number };
type Unit = Ordered & { title_ar: string; title_en: string };
export type UnitLesson = Ordered & { title: string; is_hidden: boolean; videos: number };
type Panel = "file" | "link" | "rename" | "lesson" | null;

/** Two neighbours trade places. The order is unique, so one steps aside first. */
async function swap(table: "course_modules" | "lessons", a: Ordered, b: Ordered) {
  const supabase = createClient();
  for (const [id, order] of [
    [a.id, -1 - a.sort_order],
    [b.id, a.sort_order],
    [a.id, b.sort_order],
  ] as const) {
    const { error } = await supabase.from(table).update({ sort_order: order }).eq("id", id);
    if (error) return false;
  }
  return true;
}

function PanelBox({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const t = useTranslations("Forms");
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-line p-3">
      <Button variant="ghost" className="min-h-9 self-end px-3 text-sm" onClick={onClose}>
        {t("close")}
      </Button>
      {children}
    </div>
  );
}

export function UnitSection({
  courseId,
  title,
  unit,
  number,
  previous,
  next,
  lessons,
  back,
}: {
  courseId: string;
  title: string;
  unit: Unit;
  number: number;
  previous?: Ordered;
  next?: Ordered;
  lessons: UnitLesson[];
  back: string;
}) {
  const t = useTranslations("Admin.course");
  const [panel, setPanel] = useState<Panel>(null);
  const [failed, setFailed] = useState(false);
  const nextOrder = (lessons.at(-1)?.sort_order ?? 0) + 1;

  async function move(table: "course_modules" | "lessons", a: Ordered, b: Ordered) {
    setFailed(!(await swap(table, a, b)));
    revalidatePath("/", "layout");
  }

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-line p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold text-brand">
          {t("unit", { n: number })}: {title}
        </h3>
        <DeleteButton
          table="course_modules"
          id={unit.id}
          redirectTo={back}
          items={[
            { label: t("menuVideo"), onSelect: () => setPanel("file") },
            { label: t("menuVideoLink"), onSelect: () => setPanel("link") },
            { label: t("addLesson"), onSelect: () => setPanel("lesson") },
            { label: t("editModule"), onSelect: () => setPanel("rename") },
            { label: t("moveUp"), disabled: !previous, onSelect: () => void move("course_modules", unit, previous!) },
            { label: t("moveDown"), disabled: !next, onSelect: () => void move("course_modules", unit, next!) },
          ]}
        />
      </div>
      {failed ? <Alert tone="error">{t("moveFailed")}</Alert> : null}
      {panel ? (
        <PanelBox key={panel} onClose={() => setPanel(null)}>
          {panel === "rename" ? <ModuleForm courseId={courseId} unit={unit} /> : null}
          {panel === "lesson" ? <LessonForm moduleId={unit.id} nextOrder={nextOrder} /> : null}
          {panel === "file" || panel === "link" ? (
            <VideoForm courseId={courseId} mode={panel} moduleId={unit.id} nextOrder={nextOrder} />
          ) : null}
        </PanelBox>
      ) : null}
      {lessons.length === 0 ? (
        <p className="text-sm text-muted">{t("noLessons")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line text-sm">
          {lessons.map((lesson, i) => (
            <LessonRow
              key={lesson.id}
              courseId={courseId}
              lesson={lesson}
              previous={lessons[i - 1]}
              next={lessons[i + 1]}
              back={back}
              move={(b) => void move("lessons", lesson, b)}
              onFailed={() => setFailed(true)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function LessonRow({
  courseId,
  lesson,
  previous,
  next,
  back,
  move,
  onFailed,
}: {
  courseId: string;
  lesson: UnitLesson;
  previous?: Ordered;
  next?: Ordered;
  back: string;
  move: (other: Ordered) => void;
  onFailed: () => void;
}) {
  const t = useTranslations("Admin.course");
  const router = useRouter();
  const [panel, setPanel] = useState<"file" | "link" | null>(null);
  const edit = `/admin/courses/lesson?id=${courseId}&lessonId=${lesson.id}`;

  async function toggle() {
    const { error } = await createClient().from("lessons").update({ is_hidden: !lesson.is_hidden }).eq("id", lesson.id);
    if (error) return onFailed();
    revalidatePath("/", "layout");
  }

  return (
    <li className="flex flex-col gap-2 py-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <Link href={edit}>
            {lesson.sort_order}. {lesson.title}
          </Link>
          {lesson.is_hidden ? <span className="rounded bg-surface px-2 text-xs text-muted">{t("hidden")}</span> : null}
        </span>
        <DeleteButton
          table="lessons"
          id={lesson.id}
          redirectTo={back}
          items={[
            // The lesson's own page renames it and holds its text and files.
            { label: t("editLesson"), onSelect: () => router.push(edit) },
            { label: t("menuVideo"), onSelect: () => setPanel("file") },
            { label: t("menuVideoLink"), onSelect: () => setPanel("link") },
            { label: t("moveUp"), disabled: !previous, onSelect: () => move(previous!) },
            { label: t("moveDown"), disabled: !next, onSelect: () => move(next!) },
            { label: lesson.is_hidden ? t("showLesson") : t("hideLesson"), onSelect: () => void toggle() },
          ]}
        />
      </div>
      {panel ? (
        <PanelBox key={panel} onClose={() => setPanel(null)}>
          <VideoForm courseId={courseId} mode={panel} lessonId={lesson.id} nextOrder={lesson.videos + 1} />
        </PanelBox>
      ) : null}
    </li>
  );
}

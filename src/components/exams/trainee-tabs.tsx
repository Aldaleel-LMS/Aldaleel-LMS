import { getTranslations } from "@/lib/runtime/intl-server";
import { Link } from "@/i18n/navigation";

const tab = (active: boolean) =>
  `-mb-px border-b-2 px-4 py-2 font-semibold no-underline ${
    active ? "border-brand text-brand" : "border-transparent text-muted hover:text-brand"
  }`;

/** The trainee dashboard's tab: the courses they are registered in. */
export async function TraineeTabs() {
  const t = await getTranslations("Trainee");
  return (
    <div className="flex gap-2 border-b border-line">
      <Link href="/learn" aria-current="page" className={tab(true)}>
        {t("myCourses")}
      </Link>
    </div>
  );
}

/** Inside one course: its exams and the trainee's results in it. */
export async function CourseSectionTabs({ courseId, active }: { courseId: string; active: "exams" | "results" }) {
  const t = await getTranslations("Trainee");
  return (
    <div className="flex gap-2 border-b border-line">
      {(
        [
          ["exams", "myExams", ""],
          ["results", "myResults", "&tab=results"],
        ] as const
      ).map(([name, key, query]) => (
        <Link
          key={name}
          href={`/learn/course?id=${courseId}${query}`}
          aria-current={name === active ? "page" : undefined}
          className={tab(name === active)}
        >
          {t(key)}
        </Link>
      ))}
    </div>
  );
}

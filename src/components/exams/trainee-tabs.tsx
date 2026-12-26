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

export const COURSE_SECTIONS = ["videos", "files", "exams", "results", "certificate"] as const;
export type CourseSection = (typeof COURSE_SECTIONS)[number];
const LABELS = {
  videos: "videos",
  files: "files",
  exams: "myExams",
  results: "myResults",
  certificate: "myCertificate",
} as const;

/** Inside one course: its material, the trainee's exams and results, and the certificate. */
export async function CourseSectionTabs({ courseId, active }: { courseId: string; active: CourseSection }) {
  const t = await getTranslations("Trainee");
  return (
    <div className="flex flex-wrap gap-2 border-b border-line">
      {COURSE_SECTIONS.map((name) => (
        <Link
          key={name}
          href={`/learn/course?id=${courseId}&tab=${name}`}
          aria-current={name === active ? "page" : undefined}
          className={tab(name === active)}
        >
          {t(LABELS[name])}
        </Link>
      ))}
    </div>
  );
}

// Help text for the portal screens (dashboard and account).
// Each entry says what the screen is for and the steps to use it, in both languages.
// A screen without its own entry shows the closest parent's help (see `helpFor`).

export type HelpEntry = { title: string; about: string; steps: string[] };
type Both = { ar: HelpEntry; en: HelpEntry };

const h = (ar: [string, string, string[]], en: [string, string, string[]]): Both => ({
  ar: { title: ar[0], about: ar[1], steps: ar[2] },
  en: { title: en[0], about: en[1], steps: en[2] },
});

const HELP: Record<string, Both> = {
  "/learn": h(
    ["لوحة المتدرب", "تبويبة «دوراتي»: الدورات المشترك بها.", ["افتح الدورة لترى «اختباراتي» و«نتائجي»."]],
    ["Trainee dashboard", "My courses: the courses you are registered in.", ["Open a course for My exams and My results."]],
  ),
  "/learn/course": h(
    ["الدورة", "اختباراتك ونتائجك في هذه الدورة.", ["«اختباراتي»: اضغط «بدء الاختبار»، أو «متابعة المحاولة» لمحاولة مفتوحة.", "«نتائجي»: افتح «عرض» لترى التقرير ومراجعة إجاباتك."]],
    ["Course", "Your exams and results in this course.", ["My exams: press Start, or Resume for an open attempt.", "My results: open View for the report and your answers."]],
  ),
  "/learn/exams/attempt": h(
    ["الاختبار", "أجب عن الأسئلة، وتُحفظ إجاباتك فوراً.", ["في المطابقة اسحب العنصر إلى ما يطابقه، أو اضغط العنصر ثم الهدف.", "استخدم الآلة الحاسبة والسبورة عند الحاجة.", "اضغط «إنهاء وتسليم»، وبعده تظهر مراجعة إجاباتك."]],
    ["Exam", "Answer the questions; each answer is saved at once.", ["For matching, drag an item to its match, or tap the item and then the target.", "Use the calculator and whiteboard when you need them.", "Press Finish and submit; your answers can then be reviewed."]],
  ),
  "/learn/exams/result": h(
    ["النتيجة", "درجتك ومراجعة إجاباتك.", ["راجع كل سؤال مع شرحه إن كان الاختبار يسمح بذلك."]],
    ["Result", "Your score and a review of your answers.", ["Read each question with its explanation when the exam allows review."]],
  ),
  "/trainer": h(
    ["لوحة المدرب", "الدورات التي تقدمها، وما ترسله لك الشركة.", ["اضغط اسم الدورة لإدارة فيديوهاتها وملفاتها وأسئلتها واختباراتها.", "زر «نشر الدورة» يظهرها للجميع.", "زر «الإشعارات» ينبهك عند وصول مجموعة أو شهادة جديدة.", "ما ترسله الشركة يظهر تحت «وارد من الشركة»؛ أضفه إلى دورته فتجده في تبويبات «المجموعات التدريبية» و«المتدربون» و«الشهادات»."]],
    ["Trainer panel", "The courses you present, and what the company sends you.", ["Press a course name to manage its videos, files, questions and exams.", "Publish course makes it visible to everyone.", "Notifications tells you when a new group or certificate arrives.", "What the company sends appears under From the company; add it to its course and find it in the Training groups, Trainees and Certificates tabs."]],
  ),
  "/account": h(
    ["حسابي", "بياناتك الشخصية وكلمة المرور.", ["عدّل الاسم ورقم الهاتف ثم اضغط حفظ.", "غيّر كلمة المرور في أي وقت: اكتب الحالية ثم الجديدة مرتين.", "اختر لغة الموقع التي تفضلها.", "يستطيع المدير تفعيل تسجيل الدخول بخطوتين: امسح رمز QR بتطبيق مصادقة ثم اكتب أول رمز."]],
    ["My account", "Your personal details and password.", ["Edit your name and phone, then press Save.", "Change your password any time: type the current one, then the new one twice.", "Pick the site language you prefer.", "Administrators can turn on two-step sign-in: scan the QR code with an authenticator app and type the first code."]],
  ),

  "/admin/trainers": h(
    ["المدربون", "تخصيص الدورات للمدربين.", ["من «تخصيص الدورات» ضع علامة على الدورات التي يقدمها المدرب ثم اضغط «حفظ الدورات».", "من «المجموعات والمتدربون» ترى مجموعات كل مدرب ومن فيها.", "يدخل المدرب دوراته من «لوحة المدرب»، ولكل مدرب فيديوهاته وملفاته وأسئلته واختباراته.", "من «الإحصائيات» ترى إحصائيات المدربين؛ اضغط على رقم لرؤية أصحابه."]],
    ["Trainers", "Give courses to trainers.", ["Under Course assignment, tick the courses a trainer presents, then press Save courses.", "Groups and trainees shows each trainer's groups and who is in them.", "The trainer opens them in the trainer panel; each has their own videos, files, questions and exams.", "Statistics shows the trainer figures; press a number to see the people behind it."]],
  ),
  "/admin/groups": h(
    ["المجموعات", "إنشاء مجموعات الدورات وإرسالها للمدربين.", ["اختر تبويبة المدرب ثم الدورة.", "أضف مجموعة، ثم سجّل متدربيها من «المشتركون».", "اختر المدرب تحت المجموعة واضغط «إرسال المجموعة إلى المدرب»، فتظهر في «لوحة المدرب»."]],
    ["Groups", "Create course groups and send them to trainers.", ["Choose the trainer's tab, then the course.", "Add a group, then register its trainees under Subscribers.", "Choose the trainer under the group and press Send group; it appears in the trainer panel."]],
  ),
  "/admin": h(
    ["لوحة الإدارة: المستخدمون", "قائمة الحسابات، مع البحث والإضافة.", ["أضف مستخدماً من «إضافة مستخدم جديد».", "من قائمة «عرض» اختر المدراء أو المدربين أو المستخدمين أو شخصاً بعينه.", "اضغط «تعديل» لفتح المستخدم.", "اضغط عنوان أي عمود لترتيب القائمة به.", "اضغط «تصدير» بصيغة Excel أو PDF، أو حدّد مستخدمين أولاً لتصديرهم وحدهم."]],
    ["Dashboard: users", "The list of accounts, with search and adding.", ["Use Add a new user to create an account.", "Use the Show list to pick admins, trainers, users or one person.", "Press Edit to open a user.", "Press a column title to sort by it.", "Press Export for Excel or PDF, or tick users first to export only them."]],
  ),
  "/registration": h(
    ["التسجيل والتحصيل: المستخدمون", "قائمة الحسابات، مع البحث والإضافة.", ["أضف مستخدماً من «إضافة مستخدم جديد».", "من قائمة «عرض» اختر المدراء أو المدربين أو المستخدمين أو شخصاً بعينه.", "اضغط «تعديل» لفتح المستخدم.", "اضغط «تصدير» بصيغة Excel أو PDF."]],
    ["Registration and collection: users", "The list of accounts, with search and adding.", ["Use Add a new user to create an account.", "Use the Show list to pick admins, trainers, users or one person.", "Press Edit to open a user.", "Press Export for Excel or PDF."]],
  ),
  "/admin/courses": h(
    ["الدورات", "قائمة الدورات مع البحث والتصفية.", ["أضف دورة من «إضافة دورة جديدة».", "ابحث بالاسم أو اختر الحالة.", "من النقاط الثلاث بعد اسم الدورة ادخل «إعدادات الدورة»."]],
    ["Courses", "The list of courses, with search and filtering.", ["Use Add a new course.", "Search by name or pick a status.", "Open Course settings from the three dots after the course name."]],
  ),
  "/admin/courses/new": h(
    ["دورة جديدة", "أدخل بيانات الدورة واحفظها.", ["اكتب اسم الدورة.", "احفظ، ثم أضف السعر والصورة والمحتوى."]],
    ["New course", "Enter the course details and save.", ["Write the course name.", "Save, then add the price, image and content."]],
  ),
  "/admin/courses/edit": h(
    ["الدورة", "إعدادات الدورة للإدارة، ومحتواها لمدربها.", ["الإدارة: «إعدادات الدورة» من النقاط الثلاث: الاسم والوصف والصورة والحالة والسعر والحذف.", "المجموعات والمتدربون لهما تبويبتان في لوحة الإدارة، والمدرب يُعيَّن من تبويبة «المدربون».", "المدرب: «الفيديوهات التعليمية» و«الملفات التعليمية» و«بنك الأسئلة» و«الاختبارات»، وما أرسلته الشركة."]],
    ["Course", "Settings for the administration, content for the trainer.", ["Administration: open Course settings from the three dots: name, description, image, status, price, delete.", "Groups and trainees have their own tabs in the dashboard; trainers are chosen in the Trainers tab.", "Trainer: videos, files, question bank, exams, and what the company sent."]],
  ),
  "/admin/courses/lesson": h(
    ["الدرس", "محتوى الدرس والفيديو ومرفقاته.", ["عدّل الدرس ثم احفظ.", "أضف رابط مرفق إن لزم."]],
    ["Lesson", "The lesson's content, video and attachments.", ["Edit the lesson, then save.", "Add an attachment link if needed."]],
  ),
  "/admin/exams": h(
    ["الاختبارات", "قائمة الاختبارات.", ["أضف اختباراً أو افتح اختباراً لتعديله."]],
    ["Exams", "The list of exams.", ["Add an exam, or open one to edit it."]],
  ),
  "/admin/exams/new": h(
    ["اختبار جديد", "بيانات الاختبار.", ["املأ الحقول ثم احفظ، وبعدها أضف الأسئلة."]],
    ["New exam", "The exam's details.", ["Fill in the fields and save, then add questions."]],
  ),
  "/admin/exams/edit": h(
    ["الاختبار", "إعدادات الاختبار وأسئلته.", ["عدّل الإعدادات ثم احفظ.", "أضف الأسئلة من بنك الأسئلة."]],
    ["Exam", "The exam's settings and questions.", ["Change the settings, then save.", "Add questions from the bank."]],
  ),
  "/admin/questions": h(
    ["بنك الأسئلة", "قائمة الأسئلة وحالتها.", ["أضف سؤالاً أو استورد ملفاً.", "حدّد أسئلة لاعتمادها أو أرشفتها أو حذفها."]],
    ["Question bank", "The questions and their status.", ["Add a question or import a file.", "Tick questions to approve, archive or delete them."]],
  ),
  "/admin/questions/new": h(
    ["سؤال جديد", "نص السؤال وإجاباته.", ["اختر نوع السؤال واكتبه، وأضف صورة إن أردت.", "أدخل الإجابات أو الأزواج أو مناطق الصورة وحدد الصحيحة، ثم اكتب الشرح واحفظ."]],
    ["New question", "The question and its answers.", ["Choose the question type, write the question and add a picture if you like.", "Enter the answers, pairs or picture areas, mark the correct ones, write the explanation and save."]],
  ),
  "/admin/questions/edit": h(
    ["السؤال", "تعديل السؤال وإجاباته.", ["عدّل ثم احفظ."]],
    ["Question", "Edit the question and its answers.", ["Change, then save."]],
  ),
  "/admin/questions/transfer": h(
    ["استيراد وتصدير", "نقل الأسئلة من ملف وإليه.", ["اختر ملفاً وراجع المعاينة قبل الاستيراد."]],
    ["Import and export", "Move questions to and from files.", ["Pick a file and check the preview before importing."]],
  ),
  "/admin/settings": h(
    ["إعدادات المنصة", "التحكم في شكل المنصة ومحتواها العام.", ["«المظهر»: الألوان والخطوط وأحجامها، و«استعادة الأصل» تعيد تصميم الشركة.", "«الأسئلة والاختبارات»: خط الأسئلة وحجمه وترقيم الإجابات، والقيم الأولية للاختبار الجديد.", "«الصيانة والإعلانات»: أغلق المنصة أمام الزوار مؤقتاً، أو أظهر إعلاناً للجميع.", "«الصفحة الرئيسية» و«بيانات التواصل» و«صفحات الموقع»: ما يراه الزوار."]],
    ["Platform settings", "Control the platform's look and public content.", ["Appearance: colours, fonts and sizes; Restore defaults brings back the company design.", "Questions and exams: question font, size and answer labels, and what a new exam starts with.", "Maintenance and announcements: close the platform to visitors for a while, or show everyone a notice.", "Home page, Contact details and Site pages: what visitors see."]],
  ),
  "/admin/users/edit": h(
    ["تعديل مستخدم", "بيانات المستخدم وحسابه ودوراته.", ["عدّل البيانات ثم «حفظ».", "فعّل الحساب أو عطّله أو احذفه من قسم «الحساب».", "اختر دورة ثم «تسجيل في الدورة»، وغيّر حالة التسجيل أو ألغه."]],
    ["Edit user", "The user's details, account and courses.", ["Change the details, then Save.", "Enable, disable or delete from the Account section.", "Pick a course and register; change or cancel the registration."]],
  ),
};

// Pages that share the help of their parent screen are matched by the longest path prefix.
function normalize(path: string): string {
  return path.replace(/\/+$/, "") || "/";
}

/** The help for a portal path (without the locale), or the closest parent screen's. */
export function helpFor(path: string, locale: string): HelpEntry | null {
  let p = normalize(path);
  while (p) {
    const hit = HELP[p];
    if (hit) return locale === "en" ? hit.en : hit.ar;
    const cut = p.lastIndexOf("/");
    if (cut <= 0) break;
    p = p.slice(0, cut);
  }
  return null;
}

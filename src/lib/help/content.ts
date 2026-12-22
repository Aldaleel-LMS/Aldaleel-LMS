// Help text for the portal screens (management, trainer, trainee and account).
// Each entry says what the screen is for and the steps to use it, in both languages.
// A screen without its own entry shows the closest parent's help (see `helpFor`).

export type HelpEntry = { title: string; about: string; steps: string[] };
type Both = { ar: HelpEntry; en: HelpEntry };

const h = (ar: [string, string, string[]], en: [string, string, string[]]): Both => ({
  ar: { title: ar[0], about: ar[1], steps: ar[2] },
  en: { title: en[0], about: en[1], steps: en[2] },
});

const HELP: Record<string, Both> = {
  "/account": h(
    ["حسابي", "بياناتك الشخصية وكلمة المرور.", ["عدّل الاسم ورقم الهاتف ثم اضغط حفظ.", "غيّر كلمة المرور في أي وقت: اكتب الحالية ثم الجديدة مرتين.", "اختر لغة الموقع التي تفضلها.", "يستطيع المدير تفعيل تسجيل الدخول بخطوتين: امسح رمز QR بتطبيق مصادقة ثم اكتب أول رمز."]],
    ["My account", "Your personal details and password.", ["Edit your name and phone, then press Save.", "Change your password any time: type the current one, then the new one twice.", "Pick the site language you prefer.", "Administrators can turn on two-step sign-in: scan the QR code with an authenticator app and type the first code."]],
  ),

  "/admin": h(
    ["لوحة المعلومات", "نظرة عامة على المسجلين والمدفوعات والاختبارات والشهادات والتقييمات.", ["اختر الفترة والدورة ثم اضغط عرض.", "اضغط على أي رقم لفتح السجلات التي يعدّها.", "من قائمة الأقسام في الأعلى انتقل إلى أي قسم: المستخدمون، التدريب، التسجيل والتحصيل، المدربون، الدورات."]],
    ["Dashboard", "An overview of trainees, payments, exams, certificates and ratings.", ["Pick the period and course, then press Show.", "Press any number to open the records it counts.", "Use the section tabs at the top to move to Users, Training, Registration & Payments, Trainers or Courses."]],
  ),
  "/admin/permissions": h(
    ["الصلاحيات", "ما يستطيع كل دور فعله، وعدد الحسابات في كل دور.", ["اقرأ وصف كل دور وكيف يُمنح.", "لا تغيّر الصلاحيات هنا؛ امنح الدور من صفحة المستخدمين."]],
    ["Permissions", "What each role can do and how many accounts hold it.", ["Read each role's description and how it is granted.", "Roles are granted from the Users page, not here."]],
  ),
  "/admin/users": h(
    ["المستخدمون", "كل الحسابات: إضافة مستخدم، منح الأدوار، وتعطيل الحساب.", ["لإضافة مستخدم اضغط «إضافة مستخدم»، املأ الاسم والبريد وكلمة مرور مؤقتة واختر الدور ثم اضغط إنشاء الحساب.", "أبلغ صاحب الحساب بالبريد وكلمة المرور المؤقتة ليغيّرها بعد أول دخول.", "ابحث بالاسم أو البريد. اضغط على الدور لمنحه أو إزالته.", "«تعطيل» يمنع الحساب من العمل دون حذفه.", "«بيانات الدخول» تتيح لك تعيين كلمة مرور مؤقتة جديدة لأي مستخدم، أو تغيير بريده، أو إجباره على تغيير كلمة مروره. كل تغيير يُسجَّل في سجل التدقيق."]],
    ["Users", "All accounts: add a user, grant roles and deactivate accounts.", ["To add a user, press “Add user”, fill in the name, email and a temporary password, choose the role and press Create account.", "Tell the person the email and temporary password so they can change it after first sign-in.", "Search by name or email. Press a role to grant or remove it.", "“Deactivate” stops an account from working without deleting it.", "“Login details” lets you set a new temporary password for any user, change their email, or force them to change their password. Every change is written to the audit log."]],
  ),
  "/admin/trainers": h(
    ["المدربون", "الملفات التعريفية للمدربين التي تظهر في الموقع العام.", ["أضف مدرباً أو عدّل ملفه (الاسم، النبذة، الصورة) بالعربية والإنجليزية.", "اربط المدرب بحساب مستخدم ليدخل بوابة المدرب.", "أسند المدرب إلى مجموعة من صفحة المجموعة."]],
    ["Trainers", "Trainer profiles shown on the public site.", ["Add a trainer or edit a profile (name, bio, photo) in Arabic and English.", "Link the trainer to a user account so they can open the trainer portal.", "Assign the trainer to a group from the group page."]],
  ),

  "/admin/courses": h(
    ["الدورات", "قائمة الدورات المنشورة والمسودات.", ["اضغط «دورة جديدة» لإضافة دورة.", "اضغط على دورة لتعديلها أو لإضافة دروس ومواد.", "الدورة لا تظهر في الموقع العام حتى تُنشر."]],
    ["Courses", "Published and draft courses.", ["Press “New course” to add one.", "Open a course to edit it or add lessons and materials.", "A course is hidden from the public site until it is published."]],
  ),
  "/admin/courses/new": h(
    ["دورة جديدة", "إنشاء دورة بالعربية والإنجليزية.", ["اكتب العنوان والوصف بالعربية والإنجليزية (يمكنك الاستعانة بالترجمة).", "حدد السعر والمدة.", "احفظ كمسودة، ثم راجع وانشر."]],
    ["New course", "Create a course in Arabic and English.", ["Write the title and description in both languages (translation can help).", "Set the price and duration.", "Save as a draft, then review and publish."]],
  ),
  "/admin/courses/edit": h(
    ["تعديل الدورة", "بيانات الدورة وتبويباتها: المحتوى، الدروس، المواد، المجموعات، المدفوعات.", ["غيّر البيانات ثم احفظ.", "من التبويبات أضف دروساً أو مواد تدريبية أو فيديو.", "غيّر الحالة إلى «منشورة» لتظهر في الموقع."]],
    ["Edit course", "Course details and its tabs: content, lessons, materials, groups, payments.", ["Change the details and save.", "Use the tabs to add lessons, training materials or video.", "Set the status to Published to show it on the site."]],
  ),
  "/admin/courses/lesson": h(
    ["الدرس", "محتوى درس واحد داخل الدورة.", ["اكتب عنوان الدرس ومحتواه.", "أضف رابط الفيديو أو الملف إن وجد.", "احفظ ثم ارجع إلى الدورة."]],
    ["Lesson", "The content of one lesson in a course.", ["Write the lesson title and content.", "Add the video link or file if there is one.", "Save and go back to the course."]],
  ),
  "/admin/materials": h(
    ["المواد التدريبية", "الملفات والفيديوهات المرفوعة للدورات.", ["اختر الدورة وارفع الملف أو الفيديو.", "حدد من يراه: كل المتدربين أو مجموعة معينة.", "المتدرب يحمّل المادة من صفحة دورته."]],
    ["Training materials", "Files and videos uploaded to courses.", ["Choose the course and upload the file or video.", "Choose who sees it: all trainees or one group.", "Trainees download it from their course page."]],
  ),
  "/admin/articles": h(
    ["المقالات والأخبار", "المقالات التي تظهر في صفحة المعرفة والأخبار.", ["اضغط «جديد» لكتابة مقال.", "اكتب بالعربية والإنجليزية ثم انشر.", "عدّل أو أخفِ المقال في أي وقت."]],
    ["Articles and news", "Articles shown on the knowledge and news pages.", ["Press “New” to write an article.", "Write it in Arabic and English, then publish.", "Edit or hide an article at any time."]],
  ),

  "/admin/groups": h(
    ["المجموعات", "دفعات التدريب لكل دورة، بمواعيدها وعدد مقاعدها.", ["اضغط «مجموعة جديدة».", "اختر الدورة والرمز والتواريخ وعدد المقاعد.", "عيّن المدرب وأضف الجلسات من صفحة المجموعة."]],
    ["Groups", "Training cohorts for each course, with dates and seats.", ["Press “New group”.", "Choose the course, code, dates and capacity.", "Assign the trainer and add sessions from the group page."]],
  ),
  "/admin/sessions": h(
    ["الجلسات والحضور", "مواعيد المحاضرات وتسجيل حضور المتدربين.", ["اختر الجلسة.", "علّم كل متدرب: حاضر أو متأخر أو غائب أو معذور.", "احفظ؛ يُستخدم الحضور لاحقاً عند إصدار الشهادة."]],
    ["Sessions and attendance", "Lecture times and trainee attendance.", ["Open a session.", "Mark each trainee present, late, absent or excused.", "Save; attendance is used later when issuing the certificate."]],
  ),
  "/admin/my-groups": h(
    ["مجموعاتي", "المجموعات المسندة إليك.", ["اضغط على مجموعة لرؤية متدربيها وجلساتها.", "سجّل الحضور وارفع المواد لمجموعتك."]],
    ["My groups", "The groups assigned to you.", ["Open a group to see its trainees and sessions.", "Record attendance and upload materials for your group."]],
  ),

  "/admin/registration": h(
    ["التسجيل والتحصيل", "كل ما يخص طلبات التسجيل والمدفوعات والإيصالات.", ["ابدأ من الطلبات الجديدة.", "حوّل الطلب إلى تسجيل في مجموعة.", "سجّل المدفوعات وأصدر الإيصالات."]],
    ["Registration & payments", "Everything about registration requests, payments and receipts.", ["Start from new requests.", "Turn a request into an enrollment in a group.", "Record payments and issue receipts."]],
  ),
  "/admin/registration/requests": h(
    ["طلبات التسجيل", "استفسارات وطلبات من يرغب بالتسجيل.", ["افتح الطلب واقرأ بياناته.", "تواصل مع صاحبه، ثم سجّله في مجموعة.", "غيّر حالة الطلب بعد المعالجة."]],
    ["Registration requests", "Enquiries and requests from people who want to enrol.", ["Open a request and read the details.", "Contact the person, then enrol them in a group.", "Update the request status once handled."]],
  ),
  "/admin/registration/trainees": h(
    ["المتدربون", "المتدربون المسجلون وبياناتهم.", ["ابحث عن متدرب بالاسم أو البريد.", "افتح بياناته لرؤية تسجيلاته ومدفوعاته."]],
    ["Trainees", "Registered trainees and their details.", ["Search a trainee by name or email.", "Open their record to see enrollments and payments."]],
  ),
  "/admin/registration/enrollments": h(
    ["التسجيلات", "تسجيل كل متدرب في مجموعة وحالته.", ["سجّل متدرباً بالبريد في مجموعة.", "غيّر الحالة: بانتظار الدفع، نشط، مكتمل، ملغى.", "التسجيل يتأكد بعد اعتماد الدفع."]],
    ["Enrollments", "Each trainee's enrollment in a group and its status.", ["Enrol a trainee by email into a group.", "Change status: pending payment, active, completed, cancelled.", "An enrollment is confirmed once payment is approved."]],
  ),
  "/admin/registration/groups": h(
    ["مجموعات التسجيل", "المجموعات المفتوحة والمقاعد المتبقية.", ["راجع المقاعد المتبقية لكل مجموعة.", "افتح مجموعة لرؤية المسجلين فيها."]],
    ["Groups for registration", "Open groups and the seats left.", ["Check the seats left in each group.", "Open a group to see who is enrolled."]],
  ),
  "/admin/registration/payments": h(
    ["المدفوعات", "تسجيل الدفع النقدي ومراجعة إبلاغات الحوالات المصرفية.", ["الدفع النقدي: اختر التسجيل وأدخل المبلغ ثم سجّل.", "الحوالة: افتح الإبلاغ، شاهد صورة الإيصال، ثم اعتمد أو ارفض مع ذكر السبب.", "عند الاعتماد يُصدر النظام إيصالاً تلقائياً."]],
    ["Payments", "Record cash payments and review bank-transfer reports.", ["Cash: choose the enrollment, enter the amount and record.", "Transfer: open the report, view the receipt photo, then approve or reject with a reason.", "Approving issues a receipt automatically."]],
  ),
  "/admin/registration/receipts": h(
    ["الإيصالات", "إيصالات الدفع الصادرة.", ["ابحث عن إيصال.", "افتحه للطباعة أو إرسال رابط التحقق.", "الإيصال لا يُعدَّل؛ يُلغى فقط عند الخطأ."]],
    ["Receipts", "Issued payment receipts.", ["Search for a receipt.", "Open it to print or share its verification link.", "A receipt is never edited; it can only be voided."]],
  ),
  "/admin/payments": h(
    ["المدفوعات", "انتقلت المدفوعات إلى «التسجيل والتحصيل».", ["افتح التسجيل والتحصيل ثم المدفوعات."]],
    ["Payments", "Payments moved to Registration & payments.", ["Open Registration & payments, then Payments."]],
  ),
  "/admin/requests": h(
    ["الطلبات", "رسائل التواصل وطلبات الخدمات من الموقع.", ["افتح الرسالة واقرأها.", "غيّر الحالة بعد الرد."]],
    ["Requests", "Contact messages and service requests from the site.", ["Open a message and read it.", "Update its status after replying."]],
  ),

  "/admin/questions": h(
    ["بنك الأسئلة", "الأسئلة المستخدمة في الاختبارات.", ["أضف سؤالاً بالعربية والإنجليزية مع الإجابات والشرح.", "اعتمد السؤال ليصبح متاحاً للاختبارات.", "استورد أو صدّر الأسئلة من «نقل الأسئلة»."]],
    ["Question bank", "The questions used in exams.", ["Add a question in Arabic and English with answers and explanation.", "Approve a question so exams can use it.", "Import or export questions from “Transfer questions”."]],
  ),
  "/admin/exams": h(
    ["الاختبارات", "اختبارات الدورات ونتائجها.", ["أنشئ اختباراً واختر أسئلته من البنك.", "حدد الدرجة الناجحة وعدد المحاولات والمدة.", "راجع نتائج المتدربين."]],
    ["Exams", "Course exams and their results.", ["Create an exam and pick its questions from the bank.", "Set the pass mark, attempts and duration.", "Review trainees' results."]],
  ),
  "/admin/certificates": h(
    ["الشهادات", "إصدار الشهادات للمتدربين الذين أكملوا الدورة.", ["اختر المجموعة من «الإصدار من مجموعة».", "لا تصدر شهادة الإتمام إلا بعد إكمال المتدرب كل دروس الدورة واجتيازه الاختبار النهائي بنسبة 70% على الأقل؛ يتحقق الخادم من ذلك.", "يُشترط أن يكون التسجيل مؤكداً أو منتهياً.", "يمكن لأي شخص التحقق منها برمزها من صفحة التحقق العامة."]],
    ["Certificates", "Issue certificates to trainees who completed the course.", ["Choose a group under issuing from a group.", "A completion certificate needs every lesson completed and the final exam passed with at least 70%; the server checks this.", "The registration must be confirmed or completed.", "Anyone can verify it by its code on the public verification page."]],
  ),
  "/admin/ratings": h(
    ["التقييمات", "تقييمات المتدربين للدورات وآراؤهم.", ["اقرأ التقييم والرأي.", "وافق على الرأي ليظهر في الموقع العام أو أخفِه."]],
    ["Ratings", "Trainee ratings and opinions about courses.", ["Read the rating and opinion.", "Approve an opinion to show it on the public site, or hide it."]],
  ),
  "/admin/reports": h(
    ["التقارير", "تقارير المسجلين والدخل والحضور.", ["اختر الفترة والدورة.", "راجع الأرقام والجداول."]],
    ["Reports", "Reports on trainees, income and attendance.", ["Choose the period and course.", "Review the figures and tables."]],
  ),
  "/admin/audit": h(
    ["سجل التدقيق", "سجل بكل ما غُيّر في النظام: من فعله ومتى.", ["ابحث أو رشّح حسب النوع أو المستخدم.", "لا يمكن تعديل السجل أو حذفه."]],
    ["Audit log", "A record of every change: who did it and when.", ["Search or filter by type or user.", "The log cannot be edited or deleted."]],
  ),
  "/admin/settings": h(
    ["الإعدادات", "نصوص وبيانات الموقع العام (بيانات التواصل وغيرها).", ["عدّل القيمة بالعربية والإنجليزية.", "احفظ؛ يظهر التغيير في الموقع العام.", "التبويب الثاني لمراقبة استخدام الخادم."]],
    ["Settings", "Texts and details of the public site (contact details and more).", ["Edit each value in Arabic and English.", "Save; the change shows on the public site.", "The second tab monitors server usage."]],
  ),
  "/admin/settings/supabase": h(
    ["استخدام الخادم", "مراقبة استهلاك قاعدة البيانات والتخزين.", ["راجع نسب الاستخدام.", "تنبّه عند الاقتراب من الحد."]],
    ["Server usage", "Monitor database and storage usage.", ["Review the usage levels.", "Watch for anything near its limit."]],
  ),
  "/admin/tutor": h(
    ["المساعد الذكي", "مساعد يجيب عن أسئلة المتدربين، وإعداداته.", ["اضبط ما يجيب عنه المساعد.", "راجع الأسئلة المطروحة عليه."]],
    ["AI tutor", "The assistant that answers trainees' questions, and its settings.", ["Set what the assistant answers.", "Review the questions asked."]],
  ),
  "/admin/ai-tutor": h(
    ["المساعد الذكي", "مساعد يجيب عن أسئلة المتدربين، وإعداداته.", ["اضبط ما يجيب عنه المساعد.", "راجع الأسئلة المطروحة عليه."]],
    ["AI tutor", "The assistant that answers trainees' questions, and its settings.", ["Set what the assistant answers.", "Review the questions asked."]],
  ),

  "/trainer": h(
    ["بوابة المدرب", "مجموعاتك وجلساتك وموادك.", ["افتح «مجموعاتي» لمتابعة المتدربين.", "سجّل الحضور بعد كل جلسة.", "ارفع المواد وأضف الأسئلة."]],
    ["Trainer portal", "Your groups, sessions and materials.", ["Open “My groups” to follow trainees.", "Record attendance after each session.", "Upload materials and add questions."]],
  ),
  "/trainer/permissions": h(
    ["صلاحياتي", "ما يمكنك فعله كمدرب.", ["اقرأ الصلاحيات الخمس.", "لطلب صلاحية إضافية تواصل مع مدير النظام."]],
    ["My permissions", "What you can do as a trainer.", ["Read the five permissions.", "Ask the system administrator for more."]],
  ),

  "/learn": h(
    ["بوابة المتدرب", "دوراتك وتسجيلاتك واختباراتك وشهاداتك.", ["افتح دورتك لمتابعة الدروس.", "ادفع أو أبلغ عن الحوالة من صفحة تسجيلك.", "أدِّ الاختبار عندما يُفتح."]],
    ["Trainee portal", "Your courses, enrollments, exams and certificates.", ["Open your course to follow the lessons.", "Pay or report a transfer from your enrollment page.", "Take the exam when it opens."]],
  ),
  "/learn/courses": h(
    ["دورتي", "دروس الدورة ومواد التدريب.", ["افتح الدرس وشاهد الفيديو.", "حمّل المواد المرفقة.", "ارجع إلى الدورة لمتابعة تقدمك."]],
    ["My course", "The course lessons and training materials.", ["Open a lesson and watch the video.", "Download the attached materials.", "Return to the course to follow your progress."]],
  ),
  "/learn/enrollments/view": h(
    ["تسجيلي", "حالة تسجيلك ومدفوعاتك.", ["اقرأ المبلغ المطلوب والمتبقي.", "للدفع بالحوالة: حوّل المبلغ ثم اضغط «أبلغ عن حوالة» وارفع صورة الإيصال.", "ننتظر اعتماد الموظف، ثم يصلك إيصال."]],
    ["My enrollment", "Your enrollment status and payments.", ["Read the amount due and the balance.", "To pay by transfer: send the money, press “Report a transfer” and upload the receipt photo.", "Wait for staff approval, then you get a receipt."]],
  ),
  "/learn/exams": h(
    ["الاختبارات", "اختباراتك ونتائجك.", ["افتح الاختبار واقرأ التعليمات.", "أجب عن الأسئلة ثم سلّم قبل انتهاء الوقت.", "تظهر النتيجة بعد التسليم."]],
    ["Exams", "Your exams and results.", ["Open the exam and read the instructions.", "Answer the questions and submit before time runs out.", "The result shows after submitting."]],
  ),
  "/learn/certificates": h(
    ["شهاداتي", "شهاداتك الصادرة.", ["افتح الشهادة للطباعة أو الحفظ.", "شارك رمز التحقق مع من يريد التأكد منها."]],
    ["My certificates", "Your issued certificates.", ["Open a certificate to print or save it.", "Share the verification code with anyone who wants to check it."]],
  ),
  "/learn/tutor": h(
    ["المساعد الذكي", "اطرح أسئلتك عن محتوى الدورة.", ["اكتب سؤالك واضغط إرسال.", "راجع الإجابة مع مادة الدورة."]],
    ["AI tutor", "Ask questions about the course content.", ["Type your question and press send.", "Check the answer against the course material."]],
  ),
};

// Pages that share the help of their parent screen are matched by the longest path prefix.
// Trainer screens reuse the matching management screen; trainer groups are "my groups".
const TRAINER_ALIAS: Record<string, string> = {
  "/trainer/groups": "/admin/my-groups",
};

function normalize(path: string): string {
  let p = path.replace(/\/+$/, "") || "/";
  for (const [from, to] of Object.entries(TRAINER_ALIAS)) {
    if (p === from || p.startsWith(`${from}/`)) return to + p.slice(from.length);
  }
  if (p.startsWith("/trainer/") && p !== "/trainer/permissions") p = `/admin/${p.slice("/trainer/".length)}`;
  return p;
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

export const HELP_PATHS = Object.keys(HELP);

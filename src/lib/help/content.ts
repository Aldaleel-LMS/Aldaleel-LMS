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
  "/account": h(
    ["حسابي", "بياناتك الشخصية وكلمة المرور.", ["عدّل الاسم ورقم الهاتف ثم اضغط حفظ.", "غيّر كلمة المرور في أي وقت: اكتب الحالية ثم الجديدة مرتين.", "اختر لغة الموقع التي تفضلها.", "يستطيع المدير تفعيل تسجيل الدخول بخطوتين: امسح رمز QR بتطبيق مصادقة ثم اكتب أول رمز."]],
    ["My account", "Your personal details and password.", ["Edit your name and phone, then press Save.", "Change your password any time: type the current one, then the new one twice.", "Pick the site language you prefer.", "Administrators can turn on two-step sign-in: scan the QR code with an authenticator app and type the first code."]],
  ),

  "/admin": h(
    ["لوحة الإدارة: المستخدمون", "قائمة الحسابات، مع البحث والإضافة.", ["أضف مستخدماً من «إضافة مستخدم جديد».", "ابحث بالاسم أو البريد أو الهاتف.", "اضغط «تعديل» لفتح المستخدم."]],
    ["Dashboard: users", "The list of accounts, with search and adding.", ["Use Add a new user to create an account.", "Search by name, email or phone.", "Press Edit to open a user."]],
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

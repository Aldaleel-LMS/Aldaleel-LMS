# User guides · أدلة المستخدمين

Short guides for each role. Screens are in Arabic by default; use the language button in the header for English.
أدلة قصيرة لكل دور. الواجهة عربية افتراضياً، وزر اللغة في الأعلى يبدّل إلى الإنجليزية.

---

## 1. Administrator · مدير النظام

**English**
- **Sign in** and open `/ar/admin`. The overview shows registrations, payments, exams, certificates and ratings for a date range (default last 30 days) and can be filtered by course. Each tile opens the matching list.
- **Content**: Categories, Certifications, Programs, Courses (modules, lessons, pricing, delivery options), Articles, Site content. Nothing appears on the public site until its status is *published*. Enter real data only: prices, dates, trainers and accreditations are never filled in for you.
- **Groups**: create a group for a course, set capacity, dates and sessions, assign trainers. Seats are counted by the database, so the last seat can never be sold twice.
- **Payments and registrations**: open *Payments*, check the transfer or cash receipt, then approve or reject. Approval confirms the registration and notifies the trainee. Bank details are shown to trainees from *Site content* (`payment.bank_details`).
- **Exams and question bank**: add questions with correct answers, build exams, set time and attempts. Grading happens on the server.
- **Certificates**: issue by hand for a completed trainee. Certificates are issued by Aldaleel, not PMI. Revoke from the same screen; the public verification page then shows it as revoked.
- **Users**: grant or remove roles. The system refuses to remove the last active administrator.
- **Organizations**: create a company, add members by email. Managers see only progress data of their employees.
- **Requests**: contact, quotation and registration requests arrive in *Requests*.
- **Audit log** (`/admin/audit`): who changed what and when, filterable and paged. **Ratings** and **AI tutor** show feedback and usage totals (no conversation text is kept).

**العربية**
- **الدخول** ثم `/ar/admin`. تعرض اللوحة التسجيلات والمدفوعات والاختبارات والشهادات والتقييمات لفترة تختارها (آخر 30 يوماً افتراضياً) مع تصفية حسب الدورة. كل بطاقة تفتح القائمة المرتبطة بها.
- **المحتوى**: التصنيفات، الشهادات الاحترافية، البرامج، الدورات (الوحدات، الدروس، الأسعار، طرق التقديم)، المقالات، محتوى الموقع. لا يظهر شيء للزوار قبل حالة «منشور». أدخل بيانات حقيقية فقط؛ لا تُملأ الأسعار ولا التواريخ ولا المدربون ولا الاعتمادات تلقائياً.
- **المجموعات**: أنشئ مجموعة للدورة، حدد السعة والتواريخ والجلسات وعيّن المدربين. تُحسب المقاعد في قاعدة البيانات فلا يُباع المقعد الأخير مرتين.
- **المدفوعات والتسجيل**: افتح «المدفوعات» وتحقق من الحوالة أو الإيصال ثم اعتمد أو ارفض. الاعتماد يؤكد التسجيل ويُشعر المتدرب. تظهر بيانات الحساب البنكي للمتدربين من «محتوى الموقع» (`payment.bank_details`).
- **الاختبارات وبنك الأسئلة**: أضف الأسئلة وإجاباتها الصحيحة، وابنِ الاختبارات وحدد الزمن وعدد المحاولات. التصحيح يتم في الخادم.
- **الشهادات**: تُصدر يدوياً لمتدرب أنهى الدورة. الشهادة صادرة عن الدليل الرقمي وليست من PMI. يمكن سحبها من الشاشة نفسها وتظهر صفحة التحقق أنها ملغاة.
- **المستخدمون**: منح الأدوار وسحبها. يرفض النظام سحب دور آخر مدير فعّال.
- **الجهات**: أنشئ شركة وأضف أعضاءها بالبريد. يرى المدير بيانات تقدم موظفيه فقط.
- **الطلبات**: طلبات التواصل وعروض الأسعار والتسجيل تصل إلى «الطلبات».
- **سجل المراجعة** (`/admin/audit`): من غيّر ماذا ومتى. و«التقييمات» و«المساعد الذكي» تعرضان الملاحظات وإجمالي الاستخدام دون حفظ نص المحادثات.

---

## 2. Trainer · المدرب

**English**
- Open `/ar/admin` (the admin dashboard; trainers see only the training sections). You see only the groups you are assigned to.
- **Groups**: roster (names only), sessions with meeting links, attendance, and exam results for your group.
- **Materials**: add learning materials for a group. **Questions**: propose questions for the bank; staff approve them before use.
- **Reports** summarise attendance and results. The **AI tutor** answers study questions (30 messages per day, conversations are not stored).

**العربية**
- افتح `/ar/admin` (لوحة الإدارة؛ يرى المدرب أقسام التدريب فقط). تظهر لك المجموعات المسندة إليك فقط.
- **المجموعات**: قائمة المتدربين (الأسماء فقط)، الجلسات وروابط الاجتماع، الحضور، ونتائج الاختبارات لمجموعتك.
- **المواد**: أضف مواد تعليمية للمجموعة. **الأسئلة**: اقترح أسئلة لبنك الأسئلة ويعتمدها الفريق قبل استخدامها.
- **التقارير** تلخص الحضور والنتائج. **المساعد الذكي** يجيب عن أسئلة الدراسة (30 رسالة يومياً ولا تُحفظ المحادثات).

---

## 3. Trainee · المتدرب

**English**
1. **Register** at `/ar/auth/register`, confirm your email, sign in.
2. **Choose a course** from Programs and register for a group. Pay by the method shown (bank details are on the payment page). Your registration is *pending* until staff approve the payment.
3. **Learn** at `/ar/learn`: courses, lessons with progress, upcoming sessions, notifications.
4. **Exams**: start from *My exams*. The timer runs on the server; the attempt is submitted automatically when time ends, even if you close the page.
5. **Certificate**: after completion, staff issue it. Anyone can verify it at `/ar/verify` with the code or by scanning its QR code.
6. **Rate the course** after you finish. Use the **AI tutor** for study questions (30 per day).
7. **Account**: update your profile and password in *Account*.

**العربية**
1. **سجّل** من `/ar/auth/register`، أكّد بريدك ثم ادخل.
2. **اختر دورة** من البرامج وسجّل في مجموعة. ادفع بالطريقة الموضحة (بيانات الحساب في صفحة الدفع). يبقى تسجيلك «قيد الانتظار» حتى يعتمد الفريق الدفعة.
3. **تعلّم** من `/ar/learn`: الدورات والدروس والتقدم والجلسات القادمة والإشعارات.
4. **الاختبارات**: ابدأ من «اختباراتي». المؤقت يعمل في الخادم ويُسلَّم الاختبار تلقائياً عند انتهاء الوقت حتى لو أغلقت الصفحة.
5. **الشهادة**: يُصدرها الفريق بعد الإتمام، ويمكن لأي شخص التحقق منها في `/ar/verify` بالرمز أو بمسح رمز QR.
6. **قيّم الدورة** بعد إنهائها، واستخدم **المساعد الذكي** لأسئلة الدراسة (30 يومياً).
7. **الحساب**: حدّث ملفك وكلمة المرور من «الحساب».

---

## 4. Organization manager · مدير جهة

**English**: Open `/ar/org`. Your account must use the email the administrator added to the organization. You see employees' course progress and reports for your organization only, never payments or personal data beyond names and progress.

**العربية**: افتح `/ar/org`. يجب أن يكون حسابك بالبريد الذي أضافه المدير إلى الجهة. ترى تقدم موظفيك وتقاريرهم فقط، دون المدفوعات أو أي بيانات شخصية غير الأسماء والتقدم.

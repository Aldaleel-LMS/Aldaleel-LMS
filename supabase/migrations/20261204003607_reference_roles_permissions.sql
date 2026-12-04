-- =============================================================================
-- 0002 · Reference data: roles, permissions and the default role matrix
-- Mirrors section 5 of the phase-one plan. Later phases add their own
-- permissions in their own migrations.
-- =============================================================================

insert into public.roles (code, name_ar, name_en) values
  ('student',   'متدرب',        'Student'),
  ('trainer',   'مدرب',         'Trainer'),
  ('org_admin', 'مدير جهة',     'Organization manager'),
  ('admin',     'مدير النظام',  'System administrator');

insert into public.permissions (code, module, description_ar, description_en) values
  ('profile.update_own',     'profile',       'تعديل الحساب الشخصي',               'Edit own profile'),
  ('catalog.manage',         'catalog',       'إدارة البرامج والدورات والمحتوى',    'Manage programs, courses and content'),
  ('groups.manage',          'operations',    'إدارة المجموعات والجلسات والأسعار',  'Manage groups, sessions and pricing'),
  ('groups.teach',           'operations',    'إدارة المجموعات المسندة',            'Work with assigned groups'),
  ('attendance.record',      'operations',    'تسجيل الحضور',                      'Record attendance'),
  ('enrollments.self',       'sales',         'التسجيل في مجموعة',                 'Enroll in a group'),
  ('payments.review',        'sales',         'تأكيد أو رفض المدفوعات',             'Confirm or reject payments'),
  ('exams.take',             'assessment',    'أداء الاختبارات',                   'Take exams'),
  ('exams.manage',           'assessment',    'إدارة بنك الأسئلة والاختبارات',      'Manage question bank and exams'),
  ('certificates.manage',    'assessment',    'إصدار الشهادات وإلغاؤها',            'Issue and revoke certificates'),
  ('organizations.manage',   'organizations', 'إدارة الجهات وموظفيها',              'Manage organizations and members'),
  ('organizations.view_own', 'organizations', 'عرض بيانات الجهة',                  'View own organization data'),
  ('users.manage',           'system',        'إدارة المستخدمين والأدوار',          'Manage users and roles'),
  ('settings.manage',        'system',        'إدارة إعدادات الموقع والمقالات',     'Manage site settings and articles'),
  ('audit.read',             'system',        'قراءة سجل التدقيق',                 'Read the audit log'),
  ('reports.financial',      'reports',       'لوحة المعلومات المالية',             'Financial dashboard'),
  ('ai_tutor.use',           'ai',            'استخدام المساعد الذكي',              'Use the AI tutor');

insert into public.role_permissions (role_code, permission_code) values
  ('student',   'profile.update_own'),
  ('student',   'enrollments.self'),
  ('student',   'exams.take'),
  ('trainer',   'profile.update_own'),
  ('trainer',   'groups.teach'),
  ('trainer',   'attendance.record'),
  ('trainer',   'ai_tutor.use'),
  ('org_admin', 'profile.update_own'),
  ('org_admin', 'organizations.view_own');

-- Admin holds every permission
insert into public.role_permissions (role_code, permission_code)
select 'admin', code from public.permissions;

-- Note: a student's AI tutor access also depends on having an active or completed
-- enrollment, so it is checked against enrollments in phase 9, not granted here.

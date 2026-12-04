"""Fallback type generator used when the live schema can't be introspected.
Prefer: pnpm supabase gen types typescript --project-id <ref> > src/lib/supabase/database.types.ts"""
S, SN, N, B, BN, I, IN, J, A = "string", "string | null", "number", "boolean", "boolean | null", "number", "number | null", "Json | null", "string[]"
# table: [(col, type, insert_mode)] where insert_mode: 'r' required, 'o' optional, 'n' never
T = {
 "course_groups": [("id",S,"o"),("course_id",S,"r"),("delivery_option_id",SN,"o"),("code",S,"r"),("starts_on",SN,"o"),("ends_on",SN,"o"),("capacity",N,"r"),("status",S,"o"),("location_ar",SN,"o"),("location_en",SN,"o"),("notes_ar",SN,"o"),("notes_en",SN,"o"),("created_by",SN,"o"),("created_at",S,"o"),("updated_at",S,"o")],
 "group_trainers": [("group_id",S,"r"),("trainer_id",S,"r"),("created_at",S,"o")],
 "group_sessions": [("id",S,"o"),("group_id",S,"r"),("starts_at",S,"r"),("ends_at",S,"r"),("title_ar",SN,"o"),("title_en",SN,"o"),("location_ar",SN,"o"),("location_en",SN,"o"),("meeting_url",SN,"o"),("created_at",S,"o"),("updated_at",S,"o")],
 "enrollments": [("id",S,"o"),("user_id",S,"r"),("group_id",S,"r"),("status",S,"o"),("amount_due_lyd",IN,"o"),("staff_note",SN,"o"),("organization_id",SN,"o"),("confirmed_at",SN,"o"),("cancelled_at",SN,"o"),("created_by",SN,"o"),("created_at",S,"o"),("updated_at",S,"o")],
 "payments": [("id",S,"o"),("enrollment_id",S,"r"),("amount_lyd",N,"r"),("method",S,"r"),("provider",S,"o"),("reference",SN,"o"),("paid_on",SN,"o"),("payer_note",SN,"o"),("status",S,"o"),("review_note",SN,"o"),("recorded_by",SN,"o"),("reviewed_by",SN,"o"),("reviewed_at",SN,"o"),("created_at",S,"o"),("updated_at",S,"o")],
 "question_bank": [("id",S,"o"),("certification_code",SN,"o"),("domain",SN,"o"),("topic",SN,"o"),("difficulty",SN,"o"),("stem_ar",SN,"o"),("stem_en",SN,"o"),("explanation_ar",SN,"o"),("explanation_en",SN,"o"),("author_note",SN,"o"),("source",SN,"o"),("status",S,"o"),("created_by",SN,"o"),("approved_by",SN,"o"),("approved_at",SN,"o"),("created_at",S,"o"),("updated_at",S,"o")],
 "question_answers": [("id",S,"o"),("question_id",S,"r"),("label_ar",SN,"o"),("label_en",SN,"o"),("is_correct",B,"o"),("sort_order",N,"o"),("created_at",S,"o")],
 "exams": [("id",S,"o"),("course_id",S,"r"),("group_id",SN,"o"),("title_ar",S,"r"),("title_en",S,"r"),("instructions_ar",SN,"o"),("instructions_en",SN,"o"),("type",S,"o"),("question_count",IN,"o"),("duration_min",IN,"o"),("pass_score",N,"o"),("max_attempts",IN,"o"),("shuffle_questions",B,"o"),("shuffle_answers",B,"o"),("allow_review",B,"o"),("opens_at",SN,"o"),("closes_at",SN,"o"),("status",S,"o"),("created_by",SN,"o"),("created_at",S,"o"),("updated_at",S,"o")],
 "exam_questions": [("exam_id",S,"r"),("question_id",S,"r"),("sort_order",N,"o"),("weight",N,"o"),("created_at",S,"o")],
 "exam_attempts": [("id",S,"o"),("exam_id",S,"r"),("user_id",S,"r"),("attempt_no",N,"r"),("started_at",S,"o"),("deadline_at",SN,"o"),("submitted_at",SN,"o"),("auto_submitted",B,"o"),("score",IN,"o"),("passed",BN,"o"),("status",S,"o")],
 "exam_attempt_questions": [("attempt_id",S,"r"),("question_id",S,"r"),("position",N,"r"),("answer_order",A,"r"),("weight",N,"o")],
 "exam_responses": [("attempt_id",S,"r"),("question_id",S,"r"),("selected_answer_ids",A,"o"),("flagged",B,"o"),("answered_at",S,"o"),("is_correct",BN,"o")],
 "lesson_progress": [("user_id",S,"r"),("lesson_id",S,"r"),("completed_at",SN,"o"),("last_position_sec",IN,"o"),("created_at",S,"o"),("updated_at",S,"o")],
 "attendance": [("id",S,"o"),("session_id",S,"r"),("enrollment_id",S,"r"),("status",S,"r"),("note",SN,"o"),("recorded_by",SN,"o"),("recorded_at",S,"o"),("created_at",S,"o"),("updated_at",S,"o")],
 "group_materials": [("id",S,"o"),("group_id",S,"r"),("title_ar",S,"r"),("title_en",S,"r"),("description_ar",SN,"o"),("description_en",SN,"o"),("url",S,"r"),("is_visible",B,"o"),("created_by",SN,"o"),("created_at",S,"o"),("updated_at",S,"o")],
 "issued_certificates": [("id",S,"o"),("enrollment_id",S,"r"),("type",S,"r"),("verification_code",S,"r"),("holder_name_ar",SN,"o"),("holder_name_en",SN,"o"),("course_title_ar",S,"r"),("course_title_en",S,"r"),("duration_hours",IN,"o"),("issued_at",S,"o"),("issued_by",SN,"o"),("revoked_at",SN,"o"),("revoked_by",SN,"o"),("revoke_reason",SN,"o")],
 "organizations": [("id",S,"o"),("name_ar",S,"r"),("name_en",S,"r"),("type",S,"r"),("contact_email",SN,"o"),("status",S,"o"),("created_by",SN,"o"),("created_at",S,"o"),("updated_at",S,"o")],
 "organization_members": [("id",S,"o"),("organization_id",S,"r"),("user_id",SN,"o"),("employee_name",S,"r"),("employee_email",S,"r"),("employee_no",SN,"o"),("is_manager",B,"o"),("created_at",S,"o"),("updated_at",S,"o")],
 "notifications": [("id",S,"o"),("user_id",S,"r"),("kind",S,"r"),("title_ar",S,"r"),("title_en",S,"r"),("body_ar",SN,"o"),("body_en",SN,"o"),("link",SN,"o"),("read_at",SN,"o"),("created_at",S,"o")],

 "audit_logs": [("action",S,"r"),("actor_id",SN,"o"),("after",J,"o"),("before",J,"o"),("created_at",S,"o"),("entity",S,"r"),("entity_id",SN,"o"),("id",N,"n")],
 "permissions": [("code",S,"r"),("created_at",S,"o"),("description_ar",S,"r"),("description_en",S,"r"),("module",S,"r")],
 "profiles": [("avatar_path",SN,"o"),("created_at",S,"o"),("full_name_ar",SN,"o"),("full_name_en",SN,"o"),("id",S,"r"),("is_active",B,"o"),("locale",S,"o"),("phone",SN,"o"),("updated_at",S,"o")],
 "role_permissions": [("permission_code",S,"r"),("role_code",S,"r")],
 "roles": [("code",S,"r"),("created_at",S,"o"),("name_ar",S,"r"),("name_en",S,"r")],
 "site_settings": [("is_public",B,"o"),("key",S,"r"),("updated_at",S,"o"),("updated_by",SN,"o"),("value_ar",SN,"o"),("value_en",SN,"o")],
 "user_roles": [("granted_at",S,"o"),("granted_by",SN,"o"),("role_code",S,"r"),("user_id",S,"r")],
 "program_categories": [("id",S,"o"),("slug",S,"r"),("name_ar",S,"r"),("name_en",S,"r"),("sort_order",N,"o"),("created_at",S,"o"),("updated_at",S,"o")],
 "professional_certifications": [("code",S,"r"),("name_ar",S,"r"),("name_en",S,"r"),("description_ar",SN,"o"),("description_en",SN,"o"),("sort_order",N,"o"),("is_active",B,"o"),("created_at",S,"o"),("updated_at",S,"o")],
 "programs": [("id",S,"o"),("slug",S,"r"),("category_id",SN,"o"),("certification_code",SN,"o"),("title_ar",S,"r"),("title_en",S,"r"),("summary_ar",SN,"o"),("summary_en",SN,"o"),("audience_ar",SN,"o"),("audience_en",SN,"o"),("level",SN,"o"),("status",S,"o"),("sort_order",N,"o"),("published_at",SN,"o"),("created_by",SN,"o"),("created_at",S,"o"),("updated_at",S,"o")],
 "courses": [("id",S,"o"),("program_id",S,"r"),("slug",S,"r"),("title_ar",S,"r"),("title_en",S,"r"),("description_ar",SN,"o"),("description_en",SN,"o"),("objectives_ar",SN,"o"),("objectives_en",SN,"o"),("prerequisites_ar",SN,"o"),("prerequisites_en",SN,"o"),("duration_hours",IN,"o"),("status",S,"o"),("sort_order",N,"o"),("published_at",SN,"o"),("created_by",SN,"o"),("created_at",S,"o"),("updated_at",S,"o")],
 "course_delivery_options": [("id",S,"o"),("course_id",S,"r"),("mode",S,"r"),("notes_ar",SN,"o"),("notes_en",SN,"o"),("created_at",S,"o")],
 "course_pricing": [("id",S,"o"),("course_id",S,"r"),("delivery_option_id",SN,"o"),("amount_lyd",N,"r"),("valid_from",SN,"o"),("valid_to",SN,"o"),("is_published",B,"o"),("approved_by",SN,"o"),("created_at",S,"o"),("updated_at",S,"o")],
 "course_modules": [("id",S,"o"),("course_id",S,"r"),("title_ar",S,"r"),("title_en",S,"r"),("sort_order",N,"o"),("created_at",S,"o"),("updated_at",S,"o")],
 "lessons": [("id",S,"o"),("module_id",S,"r"),("title_ar",S,"r"),("title_en",S,"r"),("type",S,"r"),("body_ar",SN,"o"),("body_en",SN,"o"),("video_ref",SN,"o"),("duration_min",IN,"o"),("is_free_preview",B,"o"),("sort_order",N,"o"),("created_at",S,"o"),("updated_at",S,"o")],
 "lesson_resources": [("id",S,"o"),("lesson_id",S,"r"),("title_ar",S,"r"),("title_en",S,"r"),("kind",S,"r"),("storage_path",SN,"o"),("url",SN,"o"),("sort_order",N,"o"),("created_at",S,"o")],
 "articles": [("id",S,"o"),("slug",S,"r"),("type",S,"r"),("title_ar",S,"r"),("title_en",S,"r"),("excerpt_ar",SN,"o"),("excerpt_en",SN,"o"),("body_ar",SN,"o"),("body_en",SN,"o"),("cover_path",SN,"o"),("status",S,"o"),("published_at",SN,"o"),("author_id",SN,"o"),("created_at",S,"o"),("updated_at",S,"o")],
 "contact_requests": [("id",S,"o"),("name",S,"r"),("email",S,"r"),("phone",SN,"o"),("subject",SN,"o"),("message",S,"r"),("locale",S,"o"),("user_id",SN,"o"),("status",S,"o"),("handled_by",SN,"o"),("handled_at",SN,"o"),("staff_note",SN,"o"),("created_at",S,"o")],
 "registration_requests": [("id",S,"o"),("course_id",S,"r"),("name",S,"r"),("email",S,"r"),("phone",SN,"o"),("preferred_mode",SN,"o"),("message",SN,"o"),("locale",S,"o"),("user_id",SN,"o"),("status",S,"o"),("handled_by",SN,"o"),("handled_at",SN,"o"),("staff_note",SN,"o"),("created_at",S,"o")],
 "quotation_requests": [("id",S,"o"),("organization_name",S,"r"),("contact_name",S,"r"),("email",S,"r"),("phone",SN,"o"),("course_ids",A,"o"),("participants_count",IN,"o"),("message",SN,"o"),("locale",S,"o"),("user_id",SN,"o"),("status",S,"o"),("quoted_amount_lyd",IN,"o"),("handled_by",SN,"o"),("handled_at",SN,"o"),("staff_note",SN,"o"),("created_at",S,"o")],
}
# relationships needed for embedded selects: (table, fk_name, column, referenced table, referenced column)
R = {
 "course_groups": [("course_groups_course_id_fkey","course_id","courses","id"),("course_groups_delivery_option_id_fkey","delivery_option_id","course_delivery_options","id")],
 "group_trainers": [("group_trainers_group_id_fkey","group_id","course_groups","id"),("group_trainers_trainer_id_fkey","trainer_id","profiles","id")],
 "group_sessions": [("group_sessions_group_id_fkey","group_id","course_groups","id")],
 "enrollments": [("enrollments_user_id_fkey","user_id","profiles","id"),("enrollments_group_id_fkey","group_id","course_groups","id")],
 "payments": [("payments_enrollment_id_fkey","enrollment_id","enrollments","id")],
 "question_bank": [("question_bank_certification_code_fkey","certification_code","professional_certifications","code")],
 "question_answers": [("question_answers_question_id_fkey","question_id","question_bank","id")],
 "exams": [("exams_course_id_fkey","course_id","courses","id"),("exams_group_id_fkey","group_id","course_groups","id")],
 "exam_questions": [("exam_questions_exam_id_fkey","exam_id","exams","id"),("exam_questions_question_id_fkey","question_id","question_bank","id")],
 "exam_attempts": [("exam_attempts_exam_id_fkey","exam_id","exams","id"),("exam_attempts_user_id_fkey","user_id","profiles","id")],
 "exam_attempt_questions": [("exam_attempt_questions_attempt_id_fkey","attempt_id","exam_attempts","id"),("exam_attempt_questions_question_id_fkey","question_id","question_bank","id")],
 "exam_responses": [("exam_responses_attempt_id_question_id_fkey","attempt_id","exam_attempt_questions","attempt_id")],
 "lesson_progress": [("lesson_progress_lesson_id_fkey","lesson_id","lessons","id"),("lesson_progress_user_id_fkey","user_id","profiles","id")],
 "attendance": [("attendance_session_id_fkey","session_id","group_sessions","id"),("attendance_enrollment_id_fkey","enrollment_id","enrollments","id")],
 "group_materials": [("group_materials_group_id_fkey","group_id","course_groups","id")],
 "issued_certificates": [("issued_certificates_enrollment_id_fkey","enrollment_id","enrollments","id")],
 "organization_members": [("organization_members_organization_id_fkey","organization_id","organizations","id"),("organization_members_user_id_fkey","user_id","profiles","id")],
 "notifications": [("notifications_user_id_fkey","user_id","profiles","id")],

 "programs": [("programs_category_id_fkey","category_id","program_categories","id"),("programs_certification_code_fkey","certification_code","professional_certifications","code")],
 "courses": [("courses_program_id_fkey","program_id","programs","id")],
 "course_delivery_options": [("course_delivery_options_course_id_fkey","course_id","courses","id")],
 "course_pricing": [("course_pricing_course_id_fkey","course_id","courses","id"),("course_pricing_delivery_option_id_fkey","delivery_option_id","course_delivery_options","id")],
 "course_modules": [("course_modules_course_id_fkey","course_id","courses","id")],
 "lessons": [("lessons_module_id_fkey","module_id","course_modules","id")],
 "lesson_resources": [("lesson_resources_lesson_id_fkey","lesson_id","lessons","id")],
 "registration_requests": [("registration_requests_course_id_fkey","course_id","courses","id")],
 "role_permissions": [("role_permissions_permission_code_fkey","permission_code","permissions","code"),("role_permissions_role_code_fkey","role_code","roles","code")],
 "user_roles": [("user_roles_role_code_fkey","role_code","roles","code"),("user_roles_user_id_fkey","user_id","profiles","id")],
}
o = ['// Supabase schema types. Regenerate after each migration:',
     '//   pnpm supabase gen types typescript --project-id dztwkupcvjkvaqauvrsx > src/lib/supabase/database.types.ts',
     '// (scripts/db/gen-types.py writes the same shape when the live schema is not reachable.)', '',
     'export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];', '',
     'export type Database = {', '  __InternalSupabase: { PostgrestVersion: "17.1" };', '  public: {', '    Tables: {']
for t in sorted(T):
    cols = T[t]
    o.append(f'      {t}: {{')
    o.append('        Row: { ' + ' '.join(f'{c}: {ty};' for c, ty, _ in cols) + ' };')
    ins = []
    for c, ty, m in cols:
        ins.append(f'{c}?: never;' if m == 'n' else (f'{c}: {ty};' if m == 'r' else f'{c}?: {ty};'))
    o.append('        Insert: { ' + ' '.join(ins) + ' };')
    o.append('        Update: { ' + ' '.join(f'{c}?: {"never" if m == "n" else ty};' for c, ty, m in cols) + ' };')
    rels = R.get(t, [])
    o.append('        Relationships: [' + ''.join(f' {{ foreignKeyName: "{n}"; columns: ["{c}"]; isOneToOne: false; referencedRelation: "{rt}"; referencedColumns: ["{rc}"] }},' for n, c, rt, rc in rels) + ' ];')
    o.append('      };')
o += ['    };', '    Views: { [_ in never]: never };', '    Functions: {',
      '      course_outline: {',
      '        Args: { p_course_id: string };',
      '        Returns: { module_id: string; module_title_ar: string; module_title_en: string; module_order: number; lesson_id: string | null; lesson_title_ar: string | null; lesson_title_en: string | null; lesson_type: string | null; duration_min: number | null; is_free_preview: boolean | null; lesson_order: number | null }[];',
      '      };',
      '      enroll_in_group: { Args: { p_group_id: string }; Returns: string };',
      '      group_seats_left: { Args: { p_group_ids: string[] }; Returns: { group_id: string; seats_left: number }[] };',
      '      group_session_links: { Args: { p_group_id: string }; Returns: { session_id: string; meeting_url: string }[] };',
      '      start_exam_attempt: { Args: { p_exam_id: string }; Returns: string };',
      '      submit_exam_attempt: { Args: { p_attempt_id: string }; Returns: string };',
      '      save_exam_response: { Args: { p_attempt_id: string; p_question_id: string; p_selected: string[]; p_flagged: boolean }; Returns: undefined };',
      '      attempt_questions: { Args: { p_attempt_id: string }; Returns: { pos: number; question_id: string; stem_ar: string | null; stem_en: string | null; answers: Json; selected: string[]; flagged: boolean }[] };',
      '      attempt_items: { Args: { p_attempt_id: string }; Returns: { pos: number; question_id: string; stem_ar: string | null; stem_en: string | null; answers: Json; choose: number; selected: string[]; flagged: boolean }[] };',
      '      attempt_review: { Args: { p_attempt_id: string }; Returns: { pos: number; question_id: string; stem_ar: string | null; stem_en: string | null; explanation_ar: string | null; explanation_en: string | null; answers: Json; selected: string[]; is_correct: boolean }[] };',
      '      my_exams: { Args: Record<PropertyKey, never>; Returns: { exam_id: string; course_id: string; title_ar: string; title_en: string; type: string; duration_min: number | null; question_count: number | null; pass_score: number; max_attempts: number | null; opens_at: string | null; closes_at: string | null; attempts_used: number; best_score: number | null; passed: boolean; open_attempt: string | null; last_attempt: string | null }[] };',
      '      my_course_progress: { Args: { p_course_ids: string[] }; Returns: { course_id: string; total: number; completed: number }[] };',
      '      trainer_groups: { Args: { p_all?: boolean }; Returns: { group_id: string; code: string; status: string; starts_on: string | null; ends_on: string | null; course_id: string; course_slug: string; course_title_ar: string; course_title_en: string; active_trainees: number; sessions_total: number; sessions_done: number; next_session_at: string | null }[] };',
      '      trainer_group_roster: { Args: { p_group_id: string }; Returns: { enrollment_id: string; user_id: string; full_name_ar: string | null; full_name_en: string | null; status: string; lessons_done: number; lessons_total: number; present: number; late: number; absent: number; excused: number; exams_taken: number; exams_passed: number; best_score: number | null }[] };',
      '      trainer_group_exam_results: { Args: { p_group_id: string }; Returns: { exam_id: string; title_ar: string; title_en: string; type: string; pass_score: number; enrollment_id: string; attempts: number; best_score: number | null; passed: boolean; last_submitted_at: string | null }[] };',
      '      issue_certificate: { Args: { p_enrollment_id: string; p_type: string; p_holder_name_ar?: string; p_holder_name_en?: string }; Returns: string };',
      '      revoke_certificate: { Args: { p_certificate_id: string; p_reason: string }; Returns: undefined };',
      '      verify_certificate: { Args: { p_code: string }; Returns: { holder_name_ar: string | null; holder_name_en: string | null; course_title_ar: string; course_title_en: string; type: string; issued_at: string; revoked_at: string | null }[] };',
      '      my_organizations: { Args: Record<PropertyKey, never>; Returns: { id: string; name_ar: string; name_en: string; type: string; status: string }[] };',
      '      org_employee_progress: { Args: { p_org_id: string }; Returns: { member_id: string; employee_name: string; employee_email: string; employee_no: string | null; registered: boolean; is_manager: boolean; enrollment_id: string | null; enrollment_status: string | null; course_id: string | null; course_title_ar: string | null; course_title_en: string | null; group_code: string | null; starts_on: string | null; ends_on: string | null; lessons_done: number | null; lessons_total: number | null; present: number | null; late: number | null; absent: number | null; excused: number | null; exams_taken: number | null; exams_passed: number | null; certificates: number | null }[] };',
      '      admin_user_email: { Args: { p_user: string }; Returns: string };',
      '      admin_list_users: { Args: { p_search?: string; p_limit?: number; p_offset?: number }; Returns: { id: string; email: string; full_name_ar: string | null; full_name_en: string | null; phone: string | null; is_active: boolean; roles: string[]; created_at: string; total: number }[] };',
      '    };',
      '    Enums: { [_ in never]: never };', '    CompositeTypes: { [_ in never]: never };', '  };', '};', '',
      'type PublicSchema = Database["public"];',
      'export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];',
      'export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"];',
      'export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"];', '']
open('src/lib/supabase/database.types.ts', 'w').write('\n'.join(o))

// Supabase schema types. Regenerate after each migration:
//   pnpm supabase gen types typescript --project-id dztwkupcvjkvaqauvrsx > src/lib/supabase/database.types.ts
// (scripts/db/gen-types.py writes the same shape when the live schema is not reachable.)

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  __InternalSupabase: { PostgrestVersion: "17.1" };
  public: {
    Tables: {
      articles: {
        Row: {
          id: string;
          slug: string;
          type: string;
          title_ar: string;
          title_en: string;
          excerpt_ar: string | null;
          excerpt_en: string | null;
          body_ar: string | null;
          body_en: string | null;
          cover_path: string | null;
          status: string;
          published_at: string | null;
          author_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          type: string;
          title_ar: string;
          title_en: string;
          excerpt_ar?: string | null;
          excerpt_en?: string | null;
          body_ar?: string | null;
          body_en?: string | null;
          cover_path?: string | null;
          status?: string;
          published_at?: string | null;
          author_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          type?: string;
          title_ar?: string;
          title_en?: string;
          excerpt_ar?: string | null;
          excerpt_en?: string | null;
          body_ar?: string | null;
          body_en?: string | null;
          cover_path?: string | null;
          status?: string;
          published_at?: string | null;
          author_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      audit_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          after: Json | null;
          before: Json | null;
          created_at: string;
          entity: string;
          entity_id: string | null;
          id: number;
        };
        Insert: {
          action: string;
          actor_id?: string | null;
          after?: Json | null;
          before?: Json | null;
          created_at?: string;
          entity: string;
          entity_id?: string | null;
          id?: never;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          after?: Json | null;
          before?: Json | null;
          created_at?: string;
          entity?: string;
          entity_id?: string | null;
          id?: never;
        };
        Relationships: [];
      };
      contact_requests: {
        Row: {
          id: string;
          name: string;
          email: string;
          phone: string | null;
          subject: string | null;
          message: string;
          locale: string;
          user_id: string | null;
          status: string;
          handled_by: string | null;
          handled_at: string | null;
          staff_note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          email: string;
          phone?: string | null;
          subject?: string | null;
          message: string;
          locale?: string;
          user_id?: string | null;
          status?: string;
          handled_by?: string | null;
          handled_at?: string | null;
          staff_note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          email?: string;
          phone?: string | null;
          subject?: string | null;
          message?: string;
          locale?: string;
          user_id?: string | null;
          status?: string;
          handled_by?: string | null;
          handled_at?: string | null;
          staff_note?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      course_delivery_options: {
        Row: {
          id: string;
          course_id: string;
          mode: string;
          notes_ar: string | null;
          notes_en: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          course_id: string;
          mode: string;
          notes_ar?: string | null;
          notes_en?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          course_id?: string;
          mode?: string;
          notes_ar?: string | null;
          notes_en?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "course_delivery_options_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
        ];
      };
      course_groups: {
        Row: {
          id: string;
          course_id: string;
          delivery_option_id: string | null;
          code: string;
          starts_on: string | null;
          ends_on: string | null;
          capacity: number;
          status: string;
          location_ar: string | null;
          location_en: string | null;
          notes_ar: string | null;
          notes_en: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          course_id: string;
          delivery_option_id?: string | null;
          code: string;
          starts_on?: string | null;
          ends_on?: string | null;
          capacity: number;
          status?: string;
          location_ar?: string | null;
          location_en?: string | null;
          notes_ar?: string | null;
          notes_en?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          course_id?: string;
          delivery_option_id?: string | null;
          code?: string;
          starts_on?: string | null;
          ends_on?: string | null;
          capacity?: number;
          status?: string;
          location_ar?: string | null;
          location_en?: string | null;
          notes_ar?: string | null;
          notes_en?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "course_groups_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "course_groups_delivery_option_id_fkey";
            columns: ["delivery_option_id"];
            isOneToOne: false;
            referencedRelation: "course_delivery_options";
            referencedColumns: ["id"];
          },
        ];
      };
      course_modules: {
        Row: {
          id: string;
          course_id: string;
          title_ar: string;
          title_en: string;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          course_id: string;
          title_ar: string;
          title_en: string;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          course_id?: string;
          title_ar?: string;
          title_en?: string;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "course_modules_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
        ];
      };
      course_pricing: {
        Row: {
          id: string;
          course_id: string;
          delivery_option_id: string | null;
          amount_lyd: number;
          valid_from: string | null;
          valid_to: string | null;
          is_published: boolean;
          approved_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          course_id: string;
          delivery_option_id?: string | null;
          amount_lyd: number;
          valid_from?: string | null;
          valid_to?: string | null;
          is_published?: boolean;
          approved_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          course_id?: string;
          delivery_option_id?: string | null;
          amount_lyd?: number;
          valid_from?: string | null;
          valid_to?: string | null;
          is_published?: boolean;
          approved_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "course_pricing_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "course_pricing_delivery_option_id_fkey";
            columns: ["delivery_option_id"];
            isOneToOne: false;
            referencedRelation: "course_delivery_options";
            referencedColumns: ["id"];
          },
        ];
      };
      courses: {
        Row: {
          id: string;
          program_id: string;
          slug: string;
          title_ar: string;
          title_en: string;
          description_ar: string | null;
          description_en: string | null;
          objectives_ar: string | null;
          objectives_en: string | null;
          prerequisites_ar: string | null;
          prerequisites_en: string | null;
          duration_hours: number | null;
          status: string;
          sort_order: number;
          published_at: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          program_id: string;
          slug: string;
          title_ar: string;
          title_en: string;
          description_ar?: string | null;
          description_en?: string | null;
          objectives_ar?: string | null;
          objectives_en?: string | null;
          prerequisites_ar?: string | null;
          prerequisites_en?: string | null;
          duration_hours?: number | null;
          status?: string;
          sort_order?: number;
          published_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          program_id?: string;
          slug?: string;
          title_ar?: string;
          title_en?: string;
          description_ar?: string | null;
          description_en?: string | null;
          objectives_ar?: string | null;
          objectives_en?: string | null;
          prerequisites_ar?: string | null;
          prerequisites_en?: string | null;
          duration_hours?: number | null;
          status?: string;
          sort_order?: number;
          published_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "courses_program_id_fkey";
            columns: ["program_id"];
            isOneToOne: false;
            referencedRelation: "programs";
            referencedColumns: ["id"];
          },
        ];
      };
      enrollments: {
        Row: {
          id: string;
          user_id: string;
          group_id: string;
          status: string;
          amount_due_lyd: number | null;
          staff_note: string | null;
          confirmed_at: string | null;
          cancelled_at: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          group_id: string;
          status?: string;
          amount_due_lyd?: number | null;
          staff_note?: string | null;
          confirmed_at?: string | null;
          cancelled_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          group_id?: string;
          status?: string;
          amount_due_lyd?: number | null;
          staff_note?: string | null;
          confirmed_at?: string | null;
          cancelled_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "enrollments_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "enrollments_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "course_groups";
            referencedColumns: ["id"];
          },
        ];
      };
      exam_attempt_questions: {
        Row: {
          attempt_id: string;
          question_id: string;
          position: number;
          answer_order: string[];
          weight: number;
        };
        Insert: {
          attempt_id: string;
          question_id: string;
          position: number;
          answer_order: string[];
          weight?: number;
        };
        Update: {
          attempt_id?: string;
          question_id?: string;
          position?: number;
          answer_order?: string[];
          weight?: number;
        };
        Relationships: [
          {
            foreignKeyName: "exam_attempt_questions_attempt_id_fkey";
            columns: ["attempt_id"];
            isOneToOne: false;
            referencedRelation: "exam_attempts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exam_attempt_questions_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "question_bank";
            referencedColumns: ["id"];
          },
        ];
      };
      exam_attempts: {
        Row: {
          id: string;
          exam_id: string;
          user_id: string;
          attempt_no: number;
          started_at: string;
          deadline_at: string | null;
          submitted_at: string | null;
          auto_submitted: boolean;
          score: number | null;
          passed: boolean | null;
          status: string;
        };
        Insert: {
          id?: string;
          exam_id: string;
          user_id: string;
          attempt_no: number;
          started_at?: string;
          deadline_at?: string | null;
          submitted_at?: string | null;
          auto_submitted?: boolean;
          score?: number | null;
          passed?: boolean | null;
          status?: string;
        };
        Update: {
          id?: string;
          exam_id?: string;
          user_id?: string;
          attempt_no?: number;
          started_at?: string;
          deadline_at?: string | null;
          submitted_at?: string | null;
          auto_submitted?: boolean;
          score?: number | null;
          passed?: boolean | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exam_attempts_exam_id_fkey";
            columns: ["exam_id"];
            isOneToOne: false;
            referencedRelation: "exams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exam_attempts_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      exam_questions: {
        Row: { exam_id: string; question_id: string; sort_order: number; weight: number; created_at: string };
        Insert: {
          exam_id: string;
          question_id: string;
          sort_order?: number;
          weight?: number;
          created_at?: string;
        };
        Update: {
          exam_id?: string;
          question_id?: string;
          sort_order?: number;
          weight?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exam_questions_exam_id_fkey";
            columns: ["exam_id"];
            isOneToOne: false;
            referencedRelation: "exams";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exam_questions_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "question_bank";
            referencedColumns: ["id"];
          },
        ];
      };
      exam_responses: {
        Row: {
          attempt_id: string;
          question_id: string;
          selected_answer_ids: string[];
          flagged: boolean;
          answered_at: string;
          is_correct: boolean | null;
        };
        Insert: {
          attempt_id: string;
          question_id: string;
          selected_answer_ids?: string[];
          flagged?: boolean;
          answered_at?: string;
          is_correct?: boolean | null;
        };
        Update: {
          attempt_id?: string;
          question_id?: string;
          selected_answer_ids?: string[];
          flagged?: boolean;
          answered_at?: string;
          is_correct?: boolean | null;
        };
        Relationships: [
          {
            foreignKeyName: "exam_responses_attempt_id_question_id_fkey";
            columns: ["attempt_id"];
            isOneToOne: false;
            referencedRelation: "exam_attempt_questions";
            referencedColumns: ["attempt_id"];
          },
        ];
      };
      exams: {
        Row: {
          id: string;
          course_id: string;
          group_id: string | null;
          title_ar: string;
          title_en: string;
          instructions_ar: string | null;
          instructions_en: string | null;
          type: string;
          question_count: number | null;
          duration_min: number | null;
          pass_score: number;
          max_attempts: number | null;
          shuffle_questions: boolean;
          shuffle_answers: boolean;
          allow_review: boolean;
          opens_at: string | null;
          closes_at: string | null;
          status: string;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          course_id: string;
          group_id?: string | null;
          title_ar: string;
          title_en: string;
          instructions_ar?: string | null;
          instructions_en?: string | null;
          type?: string;
          question_count?: number | null;
          duration_min?: number | null;
          pass_score?: number;
          max_attempts?: number | null;
          shuffle_questions?: boolean;
          shuffle_answers?: boolean;
          allow_review?: boolean;
          opens_at?: string | null;
          closes_at?: string | null;
          status?: string;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          course_id?: string;
          group_id?: string | null;
          title_ar?: string;
          title_en?: string;
          instructions_ar?: string | null;
          instructions_en?: string | null;
          type?: string;
          question_count?: number | null;
          duration_min?: number | null;
          pass_score?: number;
          max_attempts?: number | null;
          shuffle_questions?: boolean;
          shuffle_answers?: boolean;
          allow_review?: boolean;
          opens_at?: string | null;
          closes_at?: string | null;
          status?: string;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "exams_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "exams_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "course_groups";
            referencedColumns: ["id"];
          },
        ];
      };
      group_sessions: {
        Row: {
          id: string;
          group_id: string;
          starts_at: string;
          ends_at: string;
          title_ar: string | null;
          title_en: string | null;
          location_ar: string | null;
          location_en: string | null;
          meeting_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          starts_at: string;
          ends_at: string;
          title_ar?: string | null;
          title_en?: string | null;
          location_ar?: string | null;
          location_en?: string | null;
          meeting_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          group_id?: string;
          starts_at?: string;
          ends_at?: string;
          title_ar?: string | null;
          title_en?: string | null;
          location_ar?: string | null;
          location_en?: string | null;
          meeting_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_sessions_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "course_groups";
            referencedColumns: ["id"];
          },
        ];
      };
      group_trainers: {
        Row: { group_id: string; trainer_id: string; created_at: string };
        Insert: { group_id: string; trainer_id: string; created_at?: string };
        Update: { group_id?: string; trainer_id?: string; created_at?: string };
        Relationships: [
          {
            foreignKeyName: "group_trainers_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "course_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "group_trainers_trainer_id_fkey";
            columns: ["trainer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      lesson_progress: {
        Row: {
          user_id: string;
          lesson_id: string;
          completed_at: string | null;
          last_position_sec: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          lesson_id: string;
          completed_at?: string | null;
          last_position_sec?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          lesson_id?: string;
          completed_at?: string | null;
          last_position_sec?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lesson_progress_lesson_id_fkey";
            columns: ["lesson_id"];
            isOneToOne: false;
            referencedRelation: "lessons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lesson_progress_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      lesson_resources: {
        Row: {
          id: string;
          lesson_id: string;
          title_ar: string;
          title_en: string;
          kind: string;
          storage_path: string | null;
          url: string | null;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          lesson_id: string;
          title_ar: string;
          title_en: string;
          kind: string;
          storage_path?: string | null;
          url?: string | null;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          lesson_id?: string;
          title_ar?: string;
          title_en?: string;
          kind?: string;
          storage_path?: string | null;
          url?: string | null;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lesson_resources_lesson_id_fkey";
            columns: ["lesson_id"];
            isOneToOne: false;
            referencedRelation: "lessons";
            referencedColumns: ["id"];
          },
        ];
      };
      lessons: {
        Row: {
          id: string;
          module_id: string;
          title_ar: string;
          title_en: string;
          type: string;
          body_ar: string | null;
          body_en: string | null;
          video_ref: string | null;
          duration_min: number | null;
          is_free_preview: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          module_id: string;
          title_ar: string;
          title_en: string;
          type: string;
          body_ar?: string | null;
          body_en?: string | null;
          video_ref?: string | null;
          duration_min?: number | null;
          is_free_preview?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          module_id?: string;
          title_ar?: string;
          title_en?: string;
          type?: string;
          body_ar?: string | null;
          body_en?: string | null;
          video_ref?: string | null;
          duration_min?: number | null;
          is_free_preview?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lessons_module_id_fkey";
            columns: ["module_id"];
            isOneToOne: false;
            referencedRelation: "course_modules";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          kind: string;
          title_ar: string;
          title_en: string;
          body_ar: string | null;
          body_en: string | null;
          link: string | null;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          kind: string;
          title_ar: string;
          title_en: string;
          body_ar?: string | null;
          body_en?: string | null;
          link?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          kind?: string;
          title_ar?: string;
          title_en?: string;
          body_ar?: string | null;
          body_en?: string | null;
          link?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          id: string;
          enrollment_id: string;
          amount_lyd: number;
          method: string;
          provider: string;
          reference: string | null;
          paid_on: string | null;
          payer_note: string | null;
          status: string;
          review_note: string | null;
          recorded_by: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          enrollment_id: string;
          amount_lyd: number;
          method: string;
          provider?: string;
          reference?: string | null;
          paid_on?: string | null;
          payer_note?: string | null;
          status?: string;
          review_note?: string | null;
          recorded_by?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          enrollment_id?: string;
          amount_lyd?: number;
          method?: string;
          provider?: string;
          reference?: string | null;
          paid_on?: string | null;
          payer_note?: string | null;
          status?: string;
          review_note?: string | null;
          recorded_by?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_enrollment_id_fkey";
            columns: ["enrollment_id"];
            isOneToOne: false;
            referencedRelation: "enrollments";
            referencedColumns: ["id"];
          },
        ];
      };
      permissions: {
        Row: {
          code: string;
          created_at: string;
          description_ar: string;
          description_en: string;
          module: string;
        };
        Insert: {
          code: string;
          created_at?: string;
          description_ar: string;
          description_en: string;
          module: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          description_ar?: string;
          description_en?: string;
          module?: string;
        };
        Relationships: [];
      };
      professional_certifications: {
        Row: {
          code: string;
          name_ar: string;
          name_en: string;
          description_ar: string | null;
          description_en: string | null;
          sort_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          code: string;
          name_ar: string;
          name_en: string;
          description_ar?: string | null;
          description_en?: string | null;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          code?: string;
          name_ar?: string;
          name_en?: string;
          description_ar?: string | null;
          description_en?: string | null;
          sort_order?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_path: string | null;
          created_at: string;
          full_name_ar: string | null;
          full_name_en: string | null;
          id: string;
          is_active: boolean;
          locale: string;
          phone: string | null;
          updated_at: string;
        };
        Insert: {
          avatar_path?: string | null;
          created_at?: string;
          full_name_ar?: string | null;
          full_name_en?: string | null;
          id: string;
          is_active?: boolean;
          locale?: string;
          phone?: string | null;
          updated_at?: string;
        };
        Update: {
          avatar_path?: string | null;
          created_at?: string;
          full_name_ar?: string | null;
          full_name_en?: string | null;
          id?: string;
          is_active?: boolean;
          locale?: string;
          phone?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      program_categories: {
        Row: {
          id: string;
          slug: string;
          name_ar: string;
          name_en: string;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name_ar: string;
          name_en: string;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name_ar?: string;
          name_en?: string;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      programs: {
        Row: {
          id: string;
          slug: string;
          category_id: string | null;
          certification_code: string | null;
          title_ar: string;
          title_en: string;
          summary_ar: string | null;
          summary_en: string | null;
          audience_ar: string | null;
          audience_en: string | null;
          level: string | null;
          status: string;
          sort_order: number;
          published_at: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          category_id?: string | null;
          certification_code?: string | null;
          title_ar: string;
          title_en: string;
          summary_ar?: string | null;
          summary_en?: string | null;
          audience_ar?: string | null;
          audience_en?: string | null;
          level?: string | null;
          status?: string;
          sort_order?: number;
          published_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          category_id?: string | null;
          certification_code?: string | null;
          title_ar?: string;
          title_en?: string;
          summary_ar?: string | null;
          summary_en?: string | null;
          audience_ar?: string | null;
          audience_en?: string | null;
          level?: string | null;
          status?: string;
          sort_order?: number;
          published_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "programs_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "program_categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "programs_certification_code_fkey";
            columns: ["certification_code"];
            isOneToOne: false;
            referencedRelation: "professional_certifications";
            referencedColumns: ["code"];
          },
        ];
      };
      question_answers: {
        Row: {
          id: string;
          question_id: string;
          label_ar: string | null;
          label_en: string | null;
          is_correct: boolean;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          question_id: string;
          label_ar?: string | null;
          label_en?: string | null;
          is_correct?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          question_id?: string;
          label_ar?: string | null;
          label_en?: string | null;
          is_correct?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "question_answers_question_id_fkey";
            columns: ["question_id"];
            isOneToOne: false;
            referencedRelation: "question_bank";
            referencedColumns: ["id"];
          },
        ];
      };
      question_bank: {
        Row: {
          id: string;
          certification_code: string | null;
          domain: string | null;
          topic: string | null;
          difficulty: string | null;
          stem_ar: string | null;
          stem_en: string | null;
          explanation_ar: string | null;
          explanation_en: string | null;
          author_note: string | null;
          source: string | null;
          status: string;
          created_by: string | null;
          approved_by: string | null;
          approved_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          certification_code?: string | null;
          domain?: string | null;
          topic?: string | null;
          difficulty?: string | null;
          stem_ar?: string | null;
          stem_en?: string | null;
          explanation_ar?: string | null;
          explanation_en?: string | null;
          author_note?: string | null;
          source?: string | null;
          status?: string;
          created_by?: string | null;
          approved_by?: string | null;
          approved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          certification_code?: string | null;
          domain?: string | null;
          topic?: string | null;
          difficulty?: string | null;
          stem_ar?: string | null;
          stem_en?: string | null;
          explanation_ar?: string | null;
          explanation_en?: string | null;
          author_note?: string | null;
          source?: string | null;
          status?: string;
          created_by?: string | null;
          approved_by?: string | null;
          approved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "question_bank_certification_code_fkey";
            columns: ["certification_code"];
            isOneToOne: false;
            referencedRelation: "professional_certifications";
            referencedColumns: ["code"];
          },
        ];
      };
      quotation_requests: {
        Row: {
          id: string;
          organization_name: string;
          contact_name: string;
          email: string;
          phone: string | null;
          course_ids: string[];
          participants_count: number | null;
          message: string | null;
          locale: string;
          user_id: string | null;
          status: string;
          quoted_amount_lyd: number | null;
          handled_by: string | null;
          handled_at: string | null;
          staff_note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_name: string;
          contact_name: string;
          email: string;
          phone?: string | null;
          course_ids?: string[];
          participants_count?: number | null;
          message?: string | null;
          locale?: string;
          user_id?: string | null;
          status?: string;
          quoted_amount_lyd?: number | null;
          handled_by?: string | null;
          handled_at?: string | null;
          staff_note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_name?: string;
          contact_name?: string;
          email?: string;
          phone?: string | null;
          course_ids?: string[];
          participants_count?: number | null;
          message?: string | null;
          locale?: string;
          user_id?: string | null;
          status?: string;
          quoted_amount_lyd?: number | null;
          handled_by?: string | null;
          handled_at?: string | null;
          staff_note?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      registration_requests: {
        Row: {
          id: string;
          course_id: string;
          name: string;
          email: string;
          phone: string | null;
          preferred_mode: string | null;
          message: string | null;
          locale: string;
          user_id: string | null;
          status: string;
          handled_by: string | null;
          handled_at: string | null;
          staff_note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          course_id: string;
          name: string;
          email: string;
          phone?: string | null;
          preferred_mode?: string | null;
          message?: string | null;
          locale?: string;
          user_id?: string | null;
          status?: string;
          handled_by?: string | null;
          handled_at?: string | null;
          staff_note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          course_id?: string;
          name?: string;
          email?: string;
          phone?: string | null;
          preferred_mode?: string | null;
          message?: string | null;
          locale?: string;
          user_id?: string | null;
          status?: string;
          handled_by?: string | null;
          handled_at?: string | null;
          staff_note?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "registration_requests_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
        ];
      };
      role_permissions: {
        Row: { permission_code: string; role_code: string };
        Insert: { permission_code: string; role_code: string };
        Update: { permission_code?: string; role_code?: string };
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_code_fkey";
            columns: ["permission_code"];
            isOneToOne: false;
            referencedRelation: "permissions";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "role_permissions_role_code_fkey";
            columns: ["role_code"];
            isOneToOne: false;
            referencedRelation: "roles";
            referencedColumns: ["code"];
          },
        ];
      };
      roles: {
        Row: { code: string; created_at: string; name_ar: string; name_en: string };
        Insert: { code: string; created_at?: string; name_ar: string; name_en: string };
        Update: { code?: string; created_at?: string; name_ar?: string; name_en?: string };
        Relationships: [];
      };
      site_settings: {
        Row: {
          is_public: boolean;
          key: string;
          updated_at: string;
          updated_by: string | null;
          value_ar: string | null;
          value_en: string | null;
        };
        Insert: {
          is_public?: boolean;
          key: string;
          updated_at?: string;
          updated_by?: string | null;
          value_ar?: string | null;
          value_en?: string | null;
        };
        Update: {
          is_public?: boolean;
          key?: string;
          updated_at?: string;
          updated_by?: string | null;
          value_ar?: string | null;
          value_en?: string | null;
        };
        Relationships: [];
      };
      user_roles: {
        Row: { granted_at: string; granted_by: string | null; role_code: string; user_id: string };
        Insert: { granted_at?: string; granted_by?: string | null; role_code: string; user_id: string };
        Update: { granted_at?: string; granted_by?: string | null; role_code?: string; user_id?: string };
        Relationships: [
          {
            foreignKeyName: "user_roles_role_code_fkey";
            columns: ["role_code"];
            isOneToOne: false;
            referencedRelation: "roles";
            referencedColumns: ["code"];
          },
          {
            foreignKeyName: "user_roles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      course_outline: {
        Args: { p_course_id: string };
        Returns: {
          module_id: string;
          module_title_ar: string;
          module_title_en: string;
          module_order: number;
          lesson_id: string | null;
          lesson_title_ar: string | null;
          lesson_title_en: string | null;
          lesson_type: string | null;
          duration_min: number | null;
          is_free_preview: boolean | null;
          lesson_order: number | null;
        }[];
      };
      enroll_in_group: { Args: { p_group_id: string }; Returns: string };
      group_seats_left: {
        Args: { p_group_ids: string[] };
        Returns: { group_id: string; seats_left: number }[];
      };
      group_session_links: {
        Args: { p_group_id: string };
        Returns: { session_id: string; meeting_url: string }[];
      };
      start_exam_attempt: { Args: { p_exam_id: string }; Returns: string };
      submit_exam_attempt: { Args: { p_attempt_id: string }; Returns: string };
      save_exam_response: {
        Args: { p_attempt_id: string; p_question_id: string; p_selected: string[]; p_flagged: boolean };
        Returns: undefined;
      };
      attempt_questions: {
        Args: { p_attempt_id: string };
        Returns: {
          pos: number;
          question_id: string;
          stem_ar: string | null;
          stem_en: string | null;
          answers: Json;
          selected: string[];
          flagged: boolean;
        }[];
      };
      attempt_items: {
        Args: { p_attempt_id: string };
        Returns: {
          pos: number;
          question_id: string;
          stem_ar: string | null;
          stem_en: string | null;
          answers: Json;
          choose: number;
          selected: string[];
          flagged: boolean;
        }[];
      };
      attempt_review: {
        Args: { p_attempt_id: string };
        Returns: {
          pos: number;
          question_id: string;
          stem_ar: string | null;
          stem_en: string | null;
          explanation_ar: string | null;
          explanation_en: string | null;
          answers: Json;
          selected: string[];
          is_correct: boolean;
        }[];
      };
      my_exams: {
        Args: Record<PropertyKey, never>;
        Returns: {
          exam_id: string;
          course_id: string;
          title_ar: string;
          title_en: string;
          type: string;
          duration_min: number | null;
          question_count: number | null;
          pass_score: number;
          max_attempts: number | null;
          opens_at: string | null;
          closes_at: string | null;
          attempts_used: number;
          best_score: number | null;
          passed: boolean;
          open_attempt: string | null;
          last_attempt: string | null;
        }[];
      };
      my_course_progress: {
        Args: { p_course_ids: string[] };
        Returns: { course_id: string; total: number; completed: number }[];
      };
      admin_user_email: { Args: { p_user: string }; Returns: string };
      admin_list_users: {
        Args: { p_search?: string; p_limit?: number; p_offset?: number };
        Returns: {
          id: string;
          email: string;
          full_name_ar: string | null;
          full_name_en: string | null;
          phone: string | null;
          is_active: boolean;
          roles: string[];
          created_at: string;
          total: number;
        }[];
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

type PublicSchema = Database["public"];
export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"];

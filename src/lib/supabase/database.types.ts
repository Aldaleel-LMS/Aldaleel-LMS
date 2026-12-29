// Supabase schema types. Regenerate after each migration:
//   pnpm supabase gen types typescript --project-id dztwkupcvjkvaqauvrsx > src/lib/supabase/database.types.ts
// (scripts/db/gen-types.py writes the same shape when the live schema is not reachable.)

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  __InternalSupabase: { PostgrestVersion: "17.1" };
  public: {
    Tables: {
      ai_usage: {
        Row: {
          id: string;
          user_id: string;
          usage_date: string;
          message_count: number;
          tokens_in: number;
          tokens_out: number;
        };
        Insert: {
          id?: string;
          user_id: string;
          usage_date?: string;
          message_count?: number;
          tokens_in?: number;
          tokens_out?: number;
        };
        Update: {
          id?: string;
          user_id?: string;
          usage_date?: string;
          message_count?: number;
          tokens_in?: number;
          tokens_out?: number;
        };
        Relationships: [
          {
            foreignKeyName: "ai_usage_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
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
      attendance: {
        Row: {
          id: string;
          session_id: string;
          enrollment_id: string;
          status: string;
          note: string | null;
          recorded_by: string | null;
          recorded_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          enrollment_id: string;
          status: string;
          note?: string | null;
          recorded_by?: string | null;
          recorded_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string;
          enrollment_id?: string;
          status?: string;
          note?: string | null;
          recorded_by?: string | null;
          recorded_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attendance_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "group_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_enrollment_id_fkey";
            columns: ["enrollment_id"];
            isOneToOne: false;
            referencedRelation: "enrollments";
            referencedColumns: ["id"];
          },
        ];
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
      course_files: {
        Row: {
          id: string;
          course_id: string;
          kind: string;
          title_ar: string | null;
          title_en: string | null;
          url: string | null;
          storage_path: string | null;
          file_name: string | null;
          mime_type: string | null;
          size_bytes: number | null;
          sort_order: number;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          course_id: string;
          kind: string;
          title_ar?: string | null;
          title_en?: string | null;
          url?: string | null;
          storage_path?: string | null;
          file_name?: string | null;
          mime_type?: string | null;
          size_bytes?: number | null;
          sort_order?: number;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          course_id?: string;
          kind?: string;
          title_ar?: string | null;
          title_en?: string | null;
          url?: string | null;
          storage_path?: string | null;
          file_name?: string | null;
          mime_type?: string | null;
          size_bytes?: number | null;
          sort_order?: number;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "course_files_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
          },
        ];
      };
      course_groups: {
        Row: {
          sent_to_trainer_at: string | null;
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
          sent_to_trainer_at?: string | null;
          id?: string;
          course_id: string;
          delivery_option_id?: string | null;
          code?: string;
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
          sent_to_trainer_at?: string | null;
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
      course_trainers: {
        Row: { course_id: string; trainer_id: string; created_at: string };
        Insert: { course_id: string; trainer_id: string; created_at?: string };
        Update: { course_id?: string; trainer_id?: string; created_at?: string };
        Relationships: [];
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
      course_ratings: {
        Row: {
          id: string;
          enrollment_id: string;
          user_id: string;
          rating: number;
          comment: string | null;
          publish_consent: boolean;
          show_name: boolean;
          approved_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          enrollment_id: string;
          user_id?: string;
          rating: number;
          comment?: string | null;
          publish_consent?: boolean;
          show_name?: boolean;
          approved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          enrollment_id?: string;
          user_id?: string;
          rating?: number;
          comment?: string | null;
          publish_consent?: boolean;
          show_name?: boolean;
          approved_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "course_ratings_enrollment_id_fkey";
            columns: ["enrollment_id"];
            isOneToOne: false;
            referencedRelation: "enrollments";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "course_ratings_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      payment_receipts: {
        Row: {
          trainer_name: string | null;
          id: string;
          receipt_no: string;
          payment_id: string;
          enrollment_id: string;
          trainee_id: string;
          course_id: string;
          group_id: string;
          trainee_name_ar: string | null;
          trainee_name_en: string | null;
          course_title_ar: string;
          course_title_en: string;
          group_code: string;
          amount_due_lyd: number | null;
          amount_paid_lyd: number;
          total_paid_lyd: number;
          balance_lyd: number | null;
          method: string;
          reference: string | null;
          paid_on: string | null;
          issued_by: string | null;
          issued_by_name_ar: string | null;
          issued_by_name_en: string | null;
          issued_at: string;
          status: string;
          voided_at: string | null;
          voided_by: string | null;
          void_reason: string | null;
          notes: string | null;
          replaces_receipt_id: string | null;
          verification_code: string;
        };
        Insert: {
          trainer_name?: string | null;
          id?: string;
          receipt_no: string;
          payment_id: string;
          enrollment_id: string;
          trainee_id: string;
          course_id: string;
          group_id: string;
          trainee_name_ar?: string | null;
          trainee_name_en?: string | null;
          course_title_ar: string;
          course_title_en: string;
          group_code: string;
          amount_due_lyd?: number | null;
          amount_paid_lyd: number;
          total_paid_lyd: number;
          balance_lyd?: number | null;
          method: string;
          reference?: string | null;
          paid_on?: string | null;
          issued_by?: string | null;
          issued_by_name_ar?: string | null;
          issued_by_name_en?: string | null;
          issued_at?: string;
          status?: string;
          voided_at?: string | null;
          voided_by?: string | null;
          void_reason?: string | null;
          notes?: string | null;
          replaces_receipt_id?: string | null;
          verification_code?: string;
        };
        Update: {
          trainer_name?: string | null;
          id?: string;
          receipt_no?: string;
          payment_id?: string;
          enrollment_id?: string;
          trainee_id?: string;
          course_id?: string;
          group_id?: string;
          trainee_name_ar?: string | null;
          trainee_name_en?: string | null;
          course_title_ar?: string;
          course_title_en?: string;
          group_code?: string;
          amount_due_lyd?: number | null;
          amount_paid_lyd?: number;
          total_paid_lyd?: number;
          balance_lyd?: number | null;
          method?: string;
          reference?: string | null;
          paid_on?: string | null;
          issued_by?: string | null;
          issued_by_name_ar?: string | null;
          issued_by_name_en?: string | null;
          issued_at?: string;
          status?: string;
          voided_at?: string | null;
          voided_by?: string | null;
          void_reason?: string | null;
          notes?: string | null;
          replaces_receipt_id?: string | null;
        };
        Relationships: [];
      };
      trainer_contacts: {
        Row: {
          trainer_id: string;
          phone: string | null;
          email: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          trainer_id: string;
          phone?: string | null;
          email?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          trainer_id?: string;
          phone?: string | null;
          email?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trainer_contacts_trainer_id_fkey";
            columns: ["trainer_id"];
            isOneToOne: true;
            referencedRelation: "trainer_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      trainer_profiles: {
        Row: {
          id: string;
          name_ar: string;
          name_en: string | null;
          title_ar: string | null;
          title_en: string | null;
          certifications_ar: string | null;
          certifications_en: string | null;
          qualifications_ar: string | null;
          qualifications_en: string | null;
          experience_ar: string | null;
          experience_en: string | null;
          expertise_ar: string | null;
          expertise_en: string | null;
          photo_url: string | null;
          is_published: boolean;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name_ar: string;
          name_en?: string | null;
          title_ar?: string | null;
          title_en?: string | null;
          certifications_ar?: string | null;
          certifications_en?: string | null;
          qualifications_ar?: string | null;
          qualifications_en?: string | null;
          experience_ar?: string | null;
          experience_en?: string | null;
          expertise_ar?: string | null;
          expertise_en?: string | null;
          photo_url?: string | null;
          is_published?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name_ar?: string;
          name_en?: string | null;
          title_ar?: string | null;
          title_en?: string | null;
          certifications_ar?: string | null;
          certifications_en?: string | null;
          qualifications_ar?: string | null;
          qualifications_en?: string | null;
          experience_ar?: string | null;
          experience_en?: string | null;
          expertise_ar?: string | null;
          expertise_en?: string | null;
          photo_url?: string | null;
          is_published?: boolean;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      courses: {
        Row: {
          id: string;
          program_id: string;
          slug: string;
          title_ar: string;
          title_en: string;
          trainer_id: string | null;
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
          code: string;
          created_at: string;
          updated_at: string;
          access_days: number | null
          first_payment_percent: number | null
          audience_ar: string | null;
          audience_en: string | null;
          level: string | null;
          logo_path: string | null;
        };
        Insert: {
          id?: string;
          program_id: string;
          slug: string;
          title_ar: string;
          title_en: string;
          trainer_id?: string | null;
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
          code?: string;
          created_at?: string;
          updated_at?: string;
          access_days?: number | null
          first_payment_percent?: number | null
          audience_ar?: string | null;
          audience_en?: string | null;
          level?: string | null;
          logo_path?: string | null;
        };
        Update: {
          id?: string;
          program_id?: string;
          slug?: string;
          title_ar?: string;
          title_en?: string;
          trainer_id?: string | null;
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
          code?: string;
          created_at?: string;
          updated_at?: string;
          access_days?: number | null
          first_payment_percent?: number | null
          audience_ar?: string | null;
          audience_en?: string | null;
          level?: string | null;
          logo_path?: string | null;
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
          subscribed_on: string;
          trainer_id: string | null;
          id: string;
          user_id: string;
          group_id: string;
          status: string;
          amount_due_lyd: number | null;
          staff_note: string | null;
          organization_id: string | null;
          confirmed_at: string | null;
          cancelled_at: string | null;
          expires_at: string | null;
          created_by: string | null;
          trainee_code: string | null;
          reg_no: string | null;
          created_at: string;
          updated_at: string;
          learning_path: string;
          start_unit: number;
        };
        Insert: {
          subscribed_on?: string;
          trainer_id?: string | null;
          id?: string;
          user_id: string;
          group_id: string;
          status?: string;
          amount_due_lyd?: number | null;
          staff_note?: string | null;
          organization_id?: string | null;
          confirmed_at?: string | null;
          cancelled_at?: string | null;
          expires_at?: string | null;
          created_by?: string | null;
          trainee_code?: string | null;
          reg_no?: string | null;
          created_at?: string;
          updated_at?: string;
          learning_path?: string;
          start_unit?: number;
        };
        Update: {
          subscribed_on?: string;
          trainer_id?: string | null;
          id?: string;
          user_id?: string;
          group_id?: string;
          status?: string;
          amount_due_lyd?: number | null;
          staff_note?: string | null;
          organization_id?: string | null;
          confirmed_at?: string | null;
          cancelled_at?: string | null;
          expires_at?: string | null;
          created_by?: string | null;
          trainee_code?: string | null;
          reg_no?: string | null;
          created_at?: string;
          updated_at?: string;
          learning_path?: string;
          start_unit?: number;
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
          matches: Json | null;
          flagged: boolean;
          answered_at: string;
          is_correct: boolean | null;
        };
        Insert: {
          attempt_id: string;
          question_id: string;
          selected_answer_ids?: string[];
          matches?: Json | null;
          flagged?: boolean;
          answered_at?: string;
          is_correct?: boolean | null;
        };
        Update: {
          attempt_id?: string;
          question_id?: string;
          selected_answer_ids?: string[];
          matches?: Json | null;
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
          is_diagnostic: boolean;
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
          is_diagnostic?: boolean;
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
          is_diagnostic?: boolean;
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
      group_materials: {
        Row: {
          id: string;
          group_id: string;
          title_ar: string;
          title_en: string;
          description_ar: string | null;
          description_en: string | null;
          url: string;
          is_visible: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          title_ar: string;
          title_en: string;
          description_ar?: string | null;
          description_en?: string | null;
          url: string;
          is_visible?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          group_id?: string;
          title_ar?: string;
          title_en?: string;
          description_ar?: string | null;
          description_en?: string | null;
          url?: string;
          is_visible?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_materials_group_id_fkey";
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
      certificate_designs: {
        Row: {
          course_id: string;
          enabled: boolean;
          auto_issue: boolean;
          require_domain_exams: boolean;
          show_verification: boolean;
          design: Json;
          updated_at: string;
        };
        Insert: {
          course_id: string;
          enabled?: boolean;
          auto_issue?: boolean;
          require_domain_exams?: boolean;
          show_verification?: boolean;
          design?: Json;
          updated_at?: string;
        };
        Update: {
          course_id?: string;
          enabled?: boolean;
          auto_issue?: boolean;
          require_domain_exams?: boolean;
          show_verification?: boolean;
          design?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
      issued_certificates: {
        Row: {
          sent_to_trainer_at: string | null;
          id: string;
          enrollment_id: string;
          type: string;
          verification_code: string;
          holder_name_ar: string | null;
          holder_name_en: string | null;
          course_title_ar: string;
          course_title_en: string;
          duration_hours: number | null;
          issued_at: string;
          issued_by: string | null;
          revoked_at: string | null;
          revoked_by: string | null;
          cert_no: string | null;
          reg_no: string | null;
          trainer_id: string | null;
          trainer_name: string | null;
          replaces_id: string | null;
          revoke_reason: string | null;
        };
        Insert: {
          sent_to_trainer_at?: string | null;
          id?: string;
          enrollment_id: string;
          type: string;
          verification_code: string;
          holder_name_ar?: string | null;
          holder_name_en?: string | null;
          course_title_ar: string;
          course_title_en: string;
          duration_hours?: number | null;
          issued_at?: string;
          issued_by?: string | null;
          revoked_at?: string | null;
          revoked_by?: string | null;
          cert_no?: string | null;
          reg_no?: string | null;
          trainer_id?: string | null;
          trainer_name?: string | null;
          replaces_id?: string | null;
          revoke_reason?: string | null;
        };
        Update: {
          sent_to_trainer_at?: string | null;
          id?: string;
          enrollment_id?: string;
          type?: string;
          verification_code?: string;
          holder_name_ar?: string | null;
          holder_name_en?: string | null;
          course_title_ar?: string;
          course_title_en?: string;
          duration_hours?: number | null;
          issued_at?: string;
          issued_by?: string | null;
          revoked_at?: string | null;
          revoked_by?: string | null;
          cert_no?: string | null;
          reg_no?: string | null;
          trainer_id?: string | null;
          trainer_name?: string | null;
          replaces_id?: string | null;
          revoke_reason?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "issued_certificates_enrollment_id_fkey";
            columns: ["enrollment_id"];
            isOneToOne: false;
            referencedRelation: "enrollments";
            referencedColumns: ["id"];
          },
        ];
      };
      installments: {
        Row: {
          id: string;
          enrollment_id: string;
          seq: number;
          amount_lyd: number;
          due_on: string;
          created_by: string | null;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "installments_enrollment_id_fkey";
            columns: ["enrollment_id"];
            isOneToOne: false;
            referencedRelation: "enrollments";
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
          is_free_preview: boolean
          is_hidden: boolean;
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
          is_free_preview?: boolean
          is_hidden?: boolean;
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
          is_free_preview?: boolean
          is_hidden?: boolean;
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
      organization_members: {
        Row: {
          id: string;
          organization_id: string;
          user_id: string | null;
          employee_name: string;
          employee_email: string;
          employee_no: string | null;
          is_manager: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          user_id?: string | null;
          employee_name: string;
          employee_email: string;
          employee_no?: string | null;
          is_manager?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          user_id?: string | null;
          employee_name?: string;
          employee_email?: string;
          employee_no?: string | null;
          is_manager?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "organization_members_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      organizations: {
        Row: {
          id: string;
          name_ar: string;
          name_en: string;
          type: string;
          contact_email: string | null;
          status: string;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name_ar: string;
          name_en: string;
          type: string;
          contact_email?: string | null;
          status?: string;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name_ar?: string;
          name_en?: string;
          type?: string;
          contact_email?: string | null;
          status?: string;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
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
          corrects_payment_id: string | null;
          proof_path: string | null;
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
          corrects_payment_id?: string | null;
          proof_path?: string | null;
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
          corrects_payment_id?: string | null;
          proof_path?: string | null;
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
      profiles: {
        Row: {
          avatar_path: string | null;
          trainer_code: string | null;
          member_code: string | null;
          trainer_no: number | null;
          trainee_no: number | null;
          city: string | null;
          country: string | null;
          created_at: string;
          full_name_ar: string | null;
          full_name_en: string | null;
          id: string;
          is_active: boolean;
          locale: string;
          user_no: number;
          phone: string | null;
          updated_at: string;
        };
        Insert: {
          avatar_path?: string | null;
          trainer_code?: string | null;
          member_code?: string | null;
          trainer_no?: number | null;
          trainee_no?: number | null;
          city?: string | null;
          country?: string | null;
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
          trainer_code?: string | null;
          member_code?: string | null;
          trainer_no?: number | null;
          trainee_no?: number | null;
          city?: string | null;
          country?: string | null;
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
      programs: {
        Row: {
          id: string;
          slug: string;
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
        Relationships: [];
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
          feedback_ar: string | null;
          feedback_en: string | null;
          match_ar: string | null;
          match_en: string | null;
          area: number[] | null;
        };
        Insert: {
          id?: string;
          question_id: string;
          label_ar?: string | null;
          label_en?: string | null;
          is_correct?: boolean;
          sort_order?: number;
          created_at?: string;
          feedback_ar?: string | null;
          feedback_en?: string | null;
          match_ar?: string | null;
          match_en?: string | null;
          area?: number[] | null;
        };
        Update: {
          id?: string;
          question_id?: string;
          label_ar?: string | null;
          label_en?: string | null;
          is_correct?: boolean;
          sort_order?: number;
          created_at?: string;
          feedback_ar?: string | null;
          feedback_en?: string | null;
          match_ar?: string | null;
          match_en?: string | null;
          area?: number[] | null;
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
      question_cases: {
        Row: {
          id: string;
          title: string;
          scenario_ar: string | null;
          scenario_en: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          scenario_ar?: string | null;
          scenario_en?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          scenario_ar?: string | null;
          scenario_en?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      question_bank: {
        Row: {
          id: string;
          course_id: string | null;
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
          bloom_level: string | null;
          type: string;
          case_id: string | null;
          image_path: string | null;
          explanation_image_path: string | null;
        };
        Insert: {
          id?: string;
          course_id?: string | null;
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
          bloom_level?: string | null;
          type?: string;
          case_id?: string | null;
          image_path?: string | null;
          explanation_image_path?: string | null;
        };
        Update: {
          id?: string;
          course_id?: string | null;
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
          bloom_level?: string | null;
          type?: string;
          case_id?: string | null;
          image_path?: string | null;
          explanation_image_path?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "question_bank_case_id_fkey";
            columns: ["case_id"];
            isOneToOne: false;
            referencedRelation: "question_cases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "question_bank_course_id_fkey";
            columns: ["course_id"];
            isOneToOne: false;
            referencedRelation: "courses";
            referencedColumns: ["id"];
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
      supabase_monitor_settings: {
        Row: {
          id: number;
          alerts_enabled: boolean;
          thresholds: number[];
          billing_cycle_day: number | null;
          plan_override: string | null;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          id?: number;
          alerts_enabled?: boolean;
          thresholds?: number[];
          billing_cycle_day?: number | null;
          plan_override?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          id?: number;
          alerts_enabled?: boolean;
          thresholds?: number[];
          billing_cycle_day?: number | null;
          plan_override?: string | null;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      supabase_usage_daily: {
        Row: { day: string; metric: string; value: number; kind: string; updated_at: string };
        Insert: { day: string; metric: string; value: number; kind: string; updated_at?: string };
        Update: { day?: string; metric?: string; value?: number; kind?: string; updated_at?: string };
        Relationships: [];
      };
      supabase_usage_snapshots: {
        Row: { id: number; created_at: string; created_by: string | null; payload: Json; alerts: Json };
        Insert: { id?: never; created_at?: string; created_by?: string | null; payload: Json; alerts?: Json };
        Update: {
          id?: never;
          created_at?: string;
          created_by?: string | null;
          payload?: Json;
          alerts?: Json;
        };
        Relationships: [];
      };
    };
    Views: {
      enrollment_balances: {
        Row: {
          enrollment_id: string;
          user_id: string;
          group_id: string;
          amount_due_lyd: number | null;
          paid_lyd: number;
          balance_lyd: number | null;
          payment_status: "unpaid" | "partial" | "paid";
        };
        Relationships: [];
      };
      installment_status: {
        Row: {
          id: string;
          enrollment_id: string;
          user_id: string;
          group_id: string;
          enrollment_status: string;
          seq: number;
          amount_lyd: number;
          due_on: string;
          paid_lyd: number;
          remaining_lyd: number;
          status: "paid" | "overdue" | "upcoming";
          days_late: number;
        };
        Relationships: [];
      };
      overdue_installments: {
        Row: {
          id: string;
          enrollment_id: string;
          user_id: string;
          group_id: string;
          enrollment_status: string;
          seq: number;
          amount_lyd: number;
          due_on: string;
          paid_lyd: number;
          remaining_lyd: number;
          status: "paid" | "overdue" | "upcoming";
          days_late: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      published_testimonials: {
        Args: Record<PropertyKey, never>;
        Returns: {
          rating: number;
          comment: string;
          name_ar: string | null;
          name_en: string | null;
          course_ar: string;
          course_en: string;
        }[];
      };
      set_testimonial_approval: { Args: { p_rating_id: string; p_approved: boolean }; Returns: undefined };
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
      save_exam_matches: {
        Args: { p_attempt_id: string; p_question_id: string; p_matches: Json; p_flagged: boolean };
        Returns: undefined;
      };
      save_exam_response: {
        Args: { p_attempt_id: string; p_question_id: string; p_selected: string[]; p_flagged: boolean };
        Returns: undefined;
      };
      attempt_paper: { Args: { p_attempt_id: string }; Returns: Json };
      attempt_result: { Args: { p_attempt_id: string }; Returns: Json };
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
      assign_group_trainer: { Args: { p_group_id: string; p_trainer_id: string }; Returns: undefined };
      accept_certificate: { Args: { p_certificate_id: string }; Returns: undefined };
      accept_group: { Args: { p_group_id: string }; Returns: undefined };
      send_certificate_to_trainee: { Args: { p_certificate_id: string }; Returns: undefined };
      send_group_to_trainer: {
        Args: { p_group_id: string };
        Returns: undefined;
      };
      send_certificate_to_trainer: {
        Args: { p_certificate_id: string };
        Returns: undefined;
      };
      sent_certificate_course: {
        Args: { p_certificate_id: string };
        Returns: { course_id: string; course_code: string }[];
      };
      trainer_inbox: {
        Args: Record<string, never>;
        Returns: unknown;
      };
      set_course_published: {
        Args: { p_course_id: string; p_published: boolean };
        Returns: undefined;
      };
      trainer_groups: {
        Args: { p_all?: boolean };
        Returns: {
          group_id: string;
          code: string;
          status: string;
          starts_on: string | null;
          ends_on: string | null;
          course_id: string;
          course_slug: string;
          course_title_ar: string;
          course_title_en: string;
          active_trainees: number;
          sessions_total: number;
          sessions_done: number;
          next_session_at: string | null;
        }[];
      };
      trainer_group_roster: {
        Args: { p_group_id: string };
        Returns: {
          enrollment_id: string;
          user_id: string;
          full_name_ar: string | null;
          full_name_en: string | null;
          status: string;
          lessons_done: number;
          lessons_total: number;
          present: number;
          late: number;
          absent: number;
          excused: number;
          exams_taken: number;
          exams_passed: number;
          best_score: number | null;
        }[];
      };
      trainer_group_exam_results: {
        Args: { p_group_id: string };
        Returns: {
          exam_id: string;
          title_ar: string;
          title_en: string;
          type: string;
          pass_score: number;
          enrollment_id: string;
          attempts: number;
          best_score: number | null;
          passed: boolean;
          last_submitted_at: string | null;
        }[];
      };
      issue_certificate: {
        Args: {
          p_enrollment_id: string;
          p_type: string;
          p_holder_name_ar?: string;
          p_holder_name_en?: string;
        };
        Returns: string;
      };
      revoke_certificate: { Args: { p_certificate_id: string; p_reason: string }; Returns: undefined };
      verify_certificate: {
        Args: { p_code: string };
        Returns: {
          holder_name_ar: string | null;
          holder_name_en: string | null;
          course_title_ar: string;
          course_title_en: string;
          type: string;
          issued_at: string;
          revoked_at: string | null;
          cert_no: string | null;
          replaced_by: string | null;
        }[];
      };
      certificate_eligible: {
        Args: Record<PropertyKey, never>;
        Returns: { enrollment_id: string; name_en: string | null; course_ar: string; course_en: string; reg_no: string | null }[];
      };
      registration_groups: {
        Args: Record<PropertyKey, never>;
        Returns: { id: string; code: string; course_id: string; trainer_ids: string[]; free: number; starts_on: string | null }[];
      };
      replace_certificate: {
        Args: { p_certificate_id: string; p_reason: string; p_holder_name: string };
        Returns: string;
      };
      ai_usage_today: {
        Args: Record<PropertyKey, never>;
        Returns: { eligible: boolean; used: number; daily_limit: number }[];
      };
      ai_claim_message: { Args: Record<PropertyKey, never>; Returns: number };
      ai_record_tokens: { Args: { p_in: number; p_out: number }; Returns: undefined };
      admin_supabase_db_stats: { Args: { p_cycle_start?: string | null }; Returns: Json };
      admin_ai_usage: {
        Args: { p_days?: number };
        Returns: {
          usage_date: string;
          users: number;
          messages: number;
          tokens_in: number;
          tokens_out: number;
        }[];
      };
      admin_dashboard: {
        Args: { p_from: string | null; p_to: string | null; p_course?: string | null };
        Returns: { metric: string; value: number | null }[];
      };
      my_organizations: {
        Args: Record<PropertyKey, never>;
        Returns: { id: string; name_ar: string; name_en: string; type: string; status: string }[];
      };
      org_employee_progress: {
        Args: { p_org_id: string };
        Returns: {
          member_id: string;
          employee_name: string;
          employee_email: string;
          employee_no: string | null;
          registered: boolean;
          is_manager: boolean;
          enrollment_id: string | null;
          enrollment_status: string | null;
          course_id: string | null;
          course_title_ar: string | null;
          course_title_en: string | null;
          group_code: string | null;
          starts_on: string | null;
          ends_on: string | null;
          lessons_done: number | null;
          lessons_total: number | null;
          present: number | null;
          late: number | null;
          absent: number | null;
          excused: number | null;
          exams_taken: number | null;
          exams_passed: number | null;
          certificates: number | null;
        }[];
      };
      admin_set_user_active: { Args: { p_user: string; p_active: boolean }; Returns: undefined };
      admin_user_email: { Args: { p_user: string }; Returns: string };
      registrar_dashboard: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      registrar_list_trainees: {
        Args: {
          p_search?: string;
          p_without_enrollment?: boolean;
          p_id?: string;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: {
          id: string;
          email: string;
          full_name_ar: string | null;
          full_name_en: string | null;
          phone: string | null;
          is_active: boolean;
          created_at: string;
          active_enrollments: number;
          total: number;
        }[];
      };
      registrar_update_trainee: {
        Args: { p_user: string; p_full_name_ar: string; p_full_name_en: string; p_phone: string };
        Returns: undefined;
      };
      collection_list: {
        Args: Record<PropertyKey, never>;
        Returns: {
          enrollment_id: string;
          subscribed_on: string;
          status: string;
          trainee_ar: string | null;
          trainee_en: string | null;
          phone: string | null;
          course_ar: string;
          course_en: string;
          trainer: string | null;
          fee: number;
          paid: number;
          receipt_id: string | null;
          receipt_no: string | null;
          first_part: number | null;
          trainee_code: string | null;
        }[];
      };
      admin_set_trainer_code: {
        Args: { p_user: string; p_code: string };
        Returns: undefined;
      };
      set_enrollment_trainer: {
        Args: { p_enrollment: string; p_trainer: string };
        Returns: undefined;
      };
      registration_course_prices: {
        Args: Record<PropertyKey, never>;
        Returns: { course_id: string; price: number | null; first_percent: number | null }[];
      };
      registration_enroll: {
        Args: { p_users: string[]; p_course: string; p_trainer: string | null; p_date: string; p_group?: string | null; p_months?: number | null };
        Returns: number;
      };
      subscriptions_list: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string; user_id: string; code: string | null; trainee_ar: string; trainee_en: string;
          course_id: string; course_ar: string; course_en: string;
          trainer_id: string | null; trainer_ar: string | null; trainer_en: string | null;
          subscribed_on: string; expires_at: string | null; months: number | null; status: string; deletable: boolean;
        }[];
      };
      subscription_edit: {
        Args: { p_enrollment: string; p_trainer: string; p_date: string; p_months?: number | null };
        Returns: undefined;
      };
      subscription_cancel: {
        Args: { p_enrollment: string };
        Returns: undefined;
      };
      subscription_delete: {
        Args: { p_enrollment: string };
        Returns: undefined;
      };
      registration_self_registered: {
        Args: Record<PropertyKey, never>;
        Returns: { id: string }[];
      };
      registration_trainers: {
        Args: Record<PropertyKey, never>;
        Returns: { id: string; name_ar: string; name_en: string }[];
      };
      registrar_set_enrollment: {
        Args: { p_enrollment: string; p_status: string };
        Returns: undefined;
      };
      registrar_enroll: {
        Args: { p_user: string; p_group: string; p_request?: string; p_note?: string };
        Returns: string;
      };
      registrar_decide_enrollment: {
        Args: { p_enrollment: string; p_decision: string; p_note?: string };
        Returns: undefined;
      };
      registrar_handle_request: {
        Args: { p_request: string; p_status: string; p_note?: string };
        Returns: undefined;
      };
      registrar_direct_payment: {
        Args: {
          p_user: string;
          p_group: string;
          p_kind: string;
          p_amount: number;
          p_paid_on: string;
          p_reference?: string;
          p_note?: string;
          p_method?: string;
        };
        Returns: string;
      };
      verify_receipt: {
        Args: { p_code: string };
        Returns: {
          receipt_no: string;
          issued_at: string;
          paid_on: string | null;
          trainee_name_ar: string | null;
          trainee_name_en: string | null;
          course_title_ar: string;
          course_title_en: string;
          group_code: string;
          amount_due_lyd: number | null;
          amount_paid_lyd: number;
          total_paid_lyd: number;
          balance_lyd: number | null;
          method: string;
          status: string;
          admits: boolean;
        }[];
      };
      choose_learning_path: { Args: { p_enrollment: string; p_path: string }; Returns: undefined };
      my_bloom_performance: {
        Args: { p_course: string };
        Returns: { bloom_level: string; answered: number; correct: number }[];
      };
      registrar_set_installment_plan: {
        Args: { p_enrollment: string; p_amounts: number[]; p_due_dates: string[] };
        Returns: number;
      };
      registrar_record_payment: {
        Args: {
          p_enrollment: string;
          p_amount: number;
          p_method: string;
          p_paid_on: string;
          p_reference?: string;
          p_note?: string;
        };
        Returns: string;
      };
      registrar_confirm_payment: {
        Args: { p_payment: string };
        Returns: string;
      };
      registrar_find_accounts: {
        Args: { p_email: string; p_phone?: string };
        Returns: {
          id: string | null;
          email: string | null;
          full_name_ar: string | null;
          full_name_en: string | null;
          phone: string | null;
          is_trainee: boolean;
          match_email: boolean;
          match_phone: boolean;
        }[];
      };
      registrar_groups: {
        Args: { p_course?: string; p_search?: string };
        Returns: {
          id: string;
          course_id: string;
          course_title_ar: string;
          course_title_en: string;
          course_slug: string;
          code: string;
          starts_on: string | null;
          ends_on: string | null;
          capacity: number;
          taken: number;
          status: string;
          state: "open" | "full" | "closed";
          fee_lyd: number | null;
          enrollments: number;
          paid_full: number;
          paid_partial: number;
          unpaid: number;
        }[];
      };
      registrar_list_enrollments: {
        Args: {
          p_search?: string;
          p_course?: string;
          p_group?: string;
          p_status?: string;
          p_payment_status?: string;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: {
          id: string;
          user_id: string;
          trainee_name_ar: string | null;
          trainee_name_en: string | null;
          email: string;
          phone: string | null;
          course_id: string;
          course_title_ar: string;
          course_title_en: string;
          group_id: string;
          group_code: string;
          status: string;
          created_at: string;
          self_registered: boolean;
          registered_by_ar: string | null;
          registered_by_en: string | null;
          amount_due_lyd: number | null;
          paid_lyd: number;
          balance_lyd: number | null;
          payment_status: "unpaid" | "partial" | "paid";
          total: number;
        }[];
      };
      registrar_list_payments: {
        Args: {
          p_search?: string;
          p_status?: string;
          p_enrollment?: string;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: {
          id: string;
          enrollment_id: string;
          user_id: string;
          trainee_name_ar: string | null;
          trainee_name_en: string | null;
          email: string;
          phone: string | null;
          course_title_ar: string;
          course_title_en: string;
          group_code: string;
          amount_lyd: number;
          method: string;
          reference: string | null;
          paid_on: string | null;
          note: string | null;
          status: string;
          review_note: string | null;
          created_at: string;
          reviewed_at: string | null;
          recorded_by_ar: string | null;
          recorded_by_en: string | null;
          approved_by_ar: string | null;
          approved_by_en: string | null;
          receipt_id: string | null;
          receipt_no: string | null;
          receipt_status: string | null;
          corrects_payment_id: string | null;
          total: number;
        }[];
      };
      correct_payment: {
        Args: {
          p_receipt: string;
          p_amount: number;
          p_method: string;
          p_paid_on: string;
          p_reference?: string;
          p_note?: string;
          p_reason?: string;
        };
        Returns: string;
      };
      void_receipt: {
        Args: { p_receipt: string; p_reason: string };
        Returns: undefined;
      };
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

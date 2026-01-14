export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      achievements: {
        Row: {
          badge_color: string | null
          category: string
          condition_type: string
          condition_value: Json | null
          created_at: string
          description: string | null
          description_ar: string | null
          icon: string | null
          id: string
          is_active: boolean | null
          name: string
          name_ar: string | null
          xp_reward: number | null
        }
        Insert: {
          badge_color?: string | null
          category?: string
          condition_type: string
          condition_value?: Json | null
          created_at?: string
          description?: string | null
          description_ar?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          name_ar?: string | null
          xp_reward?: number | null
        }
        Update: {
          badge_color?: string | null
          category?: string
          condition_type?: string
          condition_value?: Json | null
          created_at?: string
          description?: string | null
          description_ar?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          name_ar?: string | null
          xp_reward?: number | null
        }
        Relationships: []
      }
      advisor_student_assignments: {
        Row: {
          advisor_id: string
          assigned_at: string
          id: string
          student_id: string
        }
        Insert: {
          advisor_id: string
          assigned_at?: string
          id?: string
          student_id: string
        }
        Update: {
          advisor_id?: string
          assigned_at?: string
          id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "advisor_student_assignments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          id: string
          key: string
          updated_at: string | null
          updated_by: string | null
          value: Json
        }
        Insert: {
          id?: string
          key: string
          updated_at?: string | null
          updated_by?: string | null
          value: Json
        }
        Update: {
          id?: string
          key?: string
          updated_at?: string | null
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      career_paths: {
        Row: {
          color: string | null
          created_at: string
          demand: string | null
          description: string | null
          description_ar: string | null
          icon: string | null
          id: string
          name: string
          name_ar: string | null
          neo4j_id: number | null
          salary_range_max: number | null
          salary_range_min: number | null
        }
        Insert: {
          color?: string | null
          created_at?: string
          demand?: string | null
          description?: string | null
          description_ar?: string | null
          icon?: string | null
          id?: string
          name: string
          name_ar?: string | null
          neo4j_id?: number | null
          salary_range_max?: number | null
          salary_range_min?: number | null
        }
        Update: {
          color?: string | null
          created_at?: string
          demand?: string | null
          description?: string | null
          description_ar?: string | null
          icon?: string | null
          id?: string
          name?: string
          name_ar?: string | null
          neo4j_id?: number | null
          salary_range_max?: number | null
          salary_range_min?: number | null
        }
        Relationships: []
      }
      chat_analytics: {
        Row: {
          cache_hit: boolean | null
          confidence: number | null
          conversation_id: string | null
          created_at: string
          faq_match: boolean | null
          id: string
          latency_ms: number | null
          query_text: string
          response_mode: string
          route_type: string | null
          sources_count: number | null
          user_id: string | null
        }
        Insert: {
          cache_hit?: boolean | null
          confidence?: number | null
          conversation_id?: string | null
          created_at?: string
          faq_match?: boolean | null
          id?: string
          latency_ms?: number | null
          query_text: string
          response_mode?: string
          route_type?: string | null
          sources_count?: number | null
          user_id?: string | null
        }
        Update: {
          cache_hit?: boolean | null
          confidence?: number | null
          conversation_id?: string | null
          created_at?: string
          faq_match?: boolean | null
          id?: string
          latency_ms?: number | null
          query_text?: string
          response_mode?: string
          route_type?: string | null
          sources_count?: number | null
          user_id?: string | null
        }
        Relationships: []
      }
      chat_conversations: {
        Row: {
          created_at: string
          id: string
          title: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          role: string
          metadata: Record<string, any> | null
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          role: string
          metadata?: Record<string, any> | null
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          role?: string
          metadata?: Record<string, any> | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      course_career_paths: {
        Row: {
          career_path_id: string
          course_id: string
          created_at: string
          id: string
          importance: string | null
        }
        Insert: {
          career_path_id: string
          course_id: string
          created_at?: string
          id?: string
          importance?: string | null
        }
        Update: {
          career_path_id?: string
          course_id?: string
          created_at?: string
          id?: string
          importance?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_career_paths_career_path_id_fkey"
            columns: ["career_path_id"]
            isOneToOne: false
            referencedRelation: "career_paths"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_career_paths_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_majors: {
        Row: {
          course_id: string
          created_at: string
          id: string
          is_required: boolean | null
          major_id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          is_required?: boolean | null
          major_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          is_required?: boolean | null
          major_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_majors_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_majors_major_id_fkey"
            columns: ["major_id"]
            isOneToOne: false
            referencedRelation: "majors"
            referencedColumns: ["id"]
          },
        ]
      }
      course_prerequisites: {
        Row: {
          course_id: string
          created_at: string
          id: string
          prerequisite_id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          prerequisite_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          prerequisite_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_prerequisites_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_prerequisites_prerequisite_id_fkey"
            columns: ["prerequisite_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_relations: {
        Row: {
          course_id: string
          created_at: string
          id: string
          related_course_id: string
          relation_type: string | null
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          related_course_id: string
          relation_type?: string | null
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          related_course_id?: string
          relation_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_relations_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_relations_related_course_id_fkey"
            columns: ["related_course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_skills: {
        Row: {
          course_id: string
          created_at: string
          id: string
          level: string | null
          skill_id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          level?: string | null
          skill_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          level?: string | null
          skill_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_skills_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_skills_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      course_statistics: {
        Row: {
          average_gpa: number | null
          average_grade: number | null
          conditional_count: number | null
          course_code: string
          created_at: string | null
          difficulty_rating: number | null
          fail_count: number | null
          id: string
          last_calculated_at: string | null
          pass_count: number | null
          pass_rate: number | null
          recommended_semester: string | null
          total_enrollments: number | null
          updated_at: string | null
          withdraw_count: number | null
        }
        Insert: {
          average_gpa?: number | null
          average_grade?: number | null
          conditional_count?: number | null
          course_code: string
          created_at?: string | null
          difficulty_rating?: number | null
          fail_count?: number | null
          id?: string
          last_calculated_at?: string | null
          pass_count?: number | null
          pass_rate?: number | null
          recommended_semester?: string | null
          total_enrollments?: number | null
          updated_at?: string | null
          withdraw_count?: number | null
        }
        Update: {
          average_gpa?: number | null
          average_grade?: number | null
          conditional_count?: number | null
          course_code?: string
          created_at?: string | null
          difficulty_rating?: number | null
          fail_count?: number | null
          id?: string
          last_calculated_at?: string | null
          pass_count?: number | null
          pass_rate?: number | null
          recommended_semester?: string | null
          total_enrollments?: number | null
          updated_at?: string | null
          withdraw_count?: number | null
        }
        Relationships: []
      }
      course_tools: {
        Row: {
          course_id: string
          created_at: string
          id: string
          tool_id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          tool_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          tool_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_tools_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_tools_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      course_topics: {
        Row: {
          course_id: string
          created_at: string
          id: string
          topic_id: string
        }
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          topic_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          topic_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_topics_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_topics_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "topics"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          code: string
          created_at: string
          credits: number
          critical_path_depth: number | null
          department: string
          description: string | null
          description_ar: string | null
          difficulty_rating: number | null
          hours_lab: number | null
          hours_theory: number | null
          id: string
          is_active: boolean | null
          is_bottleneck: boolean | null
          name: string
          name_ar: string | null
          neo4j_id: number | null
          objectives_ar: string | null
          objectives_en: string | null
          semester: string | null
          updated_at: string
          year_level: number
        }
        Insert: {
          code: string
          created_at?: string
          credits?: number
          critical_path_depth?: number | null
          department: string
          description?: string | null
          description_ar?: string | null
          difficulty_rating?: number | null
          hours_lab?: number | null
          hours_theory?: number | null
          id?: string
          is_active?: boolean | null
          is_bottleneck?: boolean | null
          name: string
          name_ar?: string | null
          neo4j_id?: number | null
          objectives_ar?: string | null
          objectives_en?: string | null
          semester?: string | null
          updated_at?: string
          year_level?: number
        }
        Update: {
          code?: string
          created_at?: string
          credits?: number
          critical_path_depth?: number | null
          department?: string
          description?: string | null
          description_ar?: string | null
          difficulty_rating?: number | null
          hours_lab?: number | null
          hours_theory?: number | null
          id?: string
          is_active?: boolean | null
          is_bottleneck?: boolean | null
          name?: string
          name_ar?: string | null
          neo4j_id?: number | null
          objectives_ar?: string | null
          objectives_en?: string | null
          semester?: string | null
          updated_at?: string
          year_level?: number
        }
        Relationships: []
      }
      deadlines: {
        Row: {
          assigned_by: string | null
          category: string | null
          course_id: string | null
          created_at: string
          description: string | null
          due_date: string
          id: string
          is_advisor_assigned: boolean | null
          is_completed: boolean
          priority: string | null
          reminder_days: number
          student_id: string
          title: string
          title_ar: string | null
          academic_period: string | null
          start_date: string | null
          end_date: string | null
          status: string | null
        }
        Insert: {
          assigned_by?: string | null
          category?: string | null
          course_id?: string | null
          created_at?: string
          description?: string | null
          due_date: string
          id?: string
          is_advisor_assigned?: boolean | null
          is_completed?: boolean
          priority?: string | null
          reminder_days?: number
          student_id: string
          title: string
          title_ar?: string | null
          academic_period?: string | null
          start_date?: string | null
          end_date?: string | null
          status?: string | null
        }
        Update: {
          assigned_by?: string | null
          category?: string | null
          course_id?: string | null
          created_at?: string
          description?: string | null
          due_date?: string
          id?: string
          is_advisor_assigned?: boolean | null
          is_completed?: boolean
          priority?: string | null
          reminder_days?: number
          student_id?: string
          title?: string
          title_ar?: string | null
          academic_period?: string | null
          start_date?: string | null
          end_date?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deadlines_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deadlines_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollments: {
        Row: {
          academic_year: string
          completed_hours: number | null
          course_id: string
          created_at: string
          grade: number | null
          grade_points: number | null
          id: string
          letter_grade: string | null
          registered_hours: number | null
          semester: string
          status: string
          student_id: string
          updated_at: string
        }
        Insert: {
          academic_year: string
          completed_hours?: number | null
          course_id: string
          created_at?: string
          grade?: number | null
          grade_points?: number | null
          id?: string
          letter_grade?: string | null
          registered_hours?: number | null
          semester: string
          status?: string
          student_id: string
          updated_at?: string
        }
        Update: {
          academic_year?: string
          completed_hours?: number | null
          course_id?: string
          created_at?: string
          grade?: number | null
          grade_points?: number | null
          id?: string
          letter_grade?: string | null
          registered_hours?: number | null
          semester?: string
          status?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      faqs: {
        Row: {
          answer: string
          answer_ar: string | null
          category: string
          created_at: string
          department: string | null
          hit_count: number | null
          id: string
          is_active: boolean | null
          keywords: string[] | null
          priority: number | null
          question: string
          question_ar: string | null
          updated_at: string
          year_level: number | null
        }
        Insert: {
          answer: string
          answer_ar?: string | null
          category?: string
          created_at?: string
          department?: string | null
          hit_count?: number | null
          id?: string
          is_active?: boolean | null
          keywords?: string[] | null
          priority?: number | null
          question: string
          question_ar?: string | null
          updated_at?: string
          year_level?: number | null
        }
        Update: {
          answer?: string
          answer_ar?: string | null
          category?: string
          created_at?: string
          department?: string | null
          hit_count?: number | null
          id?: string
          is_active?: boolean | null
          keywords?: string[] | null
          priority?: number | null
          question?: string
          question_ar?: string | null
          updated_at?: string
          year_level?: number | null
        }
        Relationships: []
      }
      import_file_logs: {
        Row: {
          completed_at: string | null
          created_at: string | null
          error_message: string | null
          file_name: string
          id: string
          import_log_id: string | null
          records_count: number | null
          status: string
          student_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          file_name: string
          id?: string
          import_log_id?: string | null
          records_count?: number | null
          status?: string
          student_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          file_name?: string
          id?: string
          import_log_id?: string | null
          records_count?: number | null
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "import_file_logs_import_log_id_fkey"
            columns: ["import_log_id"]
            isOneToOne: false
            referencedRelation: "import_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      import_logs: {
        Row: {
          completed_at: string | null
          created_at: string
          duplicates_merged: number
          errors: Json
          failed_records: number
          file_name: string
          file_type: string
          id: string
          inserted_records: number
          parsed_rows: number
          status: string
          successful_records: number
          total_records: number
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          duplicates_merged?: number
          errors?: Json
          failed_records?: number
          file_name: string
          file_type: string
          id?: string
          inserted_records?: number
          parsed_rows?: number
          status?: string
          successful_records?: number
          total_records?: number
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          duplicates_merged?: number
          errors?: Json
          failed_records?: number
          file_name?: string
          file_type?: string
          id?: string
          inserted_records?: number
          parsed_rows?: number
          status?: string
          successful_records?: number
          total_records?: number
          user_id?: string
        }
        Relationships: []
      }
      learning_style_results: {
        Row: {
          answers: Json | null
          assigned_by: string | null
          auditory_score: number | null
          created_at: string | null
          dominant_style: string | null
          id: string
          is_advisor_assigned: boolean | null
          kinesthetic_score: number | null
          notes: string | null
          reading_score: number | null
          student_id: string
          updated_at: string | null
          visual_score: number | null
        }
        Insert: {
          answers?: Json | null
          assigned_by?: string | null
          auditory_score?: number | null
          created_at?: string | null
          dominant_style?: string | null
          id?: string
          is_advisor_assigned?: boolean | null
          kinesthetic_score?: number | null
          notes?: string | null
          reading_score?: number | null
          student_id: string
          updated_at?: string | null
          visual_score?: number | null
        }
        Update: {
          answers?: Json | null
          assigned_by?: string | null
          auditory_score?: number | null
          created_at?: string | null
          dominant_style?: string | null
          id?: string
          is_advisor_assigned?: boolean | null
          kinesthetic_score?: number | null
          notes?: string | null
          reading_score?: number | null
          student_id?: string
          updated_at?: string | null
          visual_score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "learning_style_results_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      majors: {
        Row: {
          created_at: string
          description: string | null
          duration_years: number | null
          id: string
          name: string
          name_en: string | null
          neo4j_id: number | null
          total_credits: number | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          duration_years?: number | null
          id?: string
          name: string
          name_en?: string | null
          neo4j_id?: number | null
          total_credits?: number | null
        }
        Update: {
          created_at?: string
          description?: string | null
          duration_years?: number | null
          id?: string
          name?: string
          name_en?: string | null
          neo4j_id?: number | null
          total_credits?: number | null
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string
          created_at: string
          id: string
          is_read: boolean
          receiver_id: string
          sender_id: string
          subject: string | null
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          is_read?: boolean
          receiver_id: string
          sender_id: string
          subject?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_read?: boolean
          receiver_id?: string
          sender_id?: string
          subject?: string | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          is_read: boolean
          link: string | null
          message: string
          message_ar: string | null
          title: string
          title_ar: string | null
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string | null
          message: string
          message_ar?: string | null
          title: string
          title_ar?: string | null
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string | null
          message?: string
          message_ar?: string | null
          title?: string
          title_ar?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      peer_connections: {
        Row: {
          created_at: string | null
          id: string
          message: string | null
          requester_id: string
          status: string | null
          target_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          message?: string | null
          requester_id: string
          status?: string | null
          target_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          message?: string | null
          requester_id?: string
          status?: string | null
          target_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "peer_connections_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "peer_connections_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string
          full_name_ar: string | null
          id: string
          phone: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name: string
          full_name_ar?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string
          full_name_ar?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      qdrant_sync_status: {
        Row: {
          chunk_id: string | null
          embedding_model: string | null
          error_message: string | null
          id: string
          qdrant_point_id: string | null
          status: string | null
          synced_at: string | null
        }
        Insert: {
          chunk_id?: string | null
          embedding_model?: string | null
          error_message?: string | null
          id?: string
          qdrant_point_id?: string | null
          status?: string | null
          synced_at?: string | null
        }
        Update: {
          chunk_id?: string | null
          embedding_model?: string | null
          error_message?: string | null
          id?: string
          qdrant_point_id?: string | null
          status?: string | null
          synced_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "qdrant_sync_status_chunk_id_fkey"
            columns: ["chunk_id"]
            isOneToOne: true
            referencedRelation: "rag_document_chunks"
            referencedColumns: ["id"]
          },
        ]
      }
      query_cache: {
        Row: {
          created_at: string
          expires_at: string
          hit_count: number | null
          id: string
          metadata_filter: Json | null
          query_hash: string
          query_text: string
          response: Json
          user_id: string | null
        }
        Insert: {
          created_at?: string
          expires_at: string
          hit_count?: number | null
          id?: string
          metadata_filter?: Json | null
          query_hash: string
          query_text: string
          response: Json
          user_id?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string
          hit_count?: number | null
          id?: string
          metadata_filter?: Json | null
          query_hash?: string
          query_text?: string
          response?: Json
          user_id?: string | null
        }
        Relationships: []
      }
      rag_document_chunks: {
        Row: {
          chunk_index: number
          chunk_size: number
          chunk_text: string
          created_at: string
          document_id: string
          embedding: Json | null
          embedding_vector: string | null
          end_char: number | null
          id: string
          metadata: Json | null
          page_number: number | null
          start_char: number | null
        }
        Insert: {
          chunk_index: number
          chunk_size: number
          chunk_text: string
          created_at?: string
          document_id: string
          embedding?: Json | null
          embedding_vector?: string | null
          end_char?: number | null
          id?: string
          metadata?: Json | null
          page_number?: number | null
          start_char?: number | null
        }
        Update: {
          chunk_index?: number
          chunk_size?: number
          chunk_text?: string
          created_at?: string
          document_id?: string
          embedding?: Json | null
          embedding_vector?: string | null
          end_char?: number | null
          id?: string
          metadata?: Json | null
          page_number?: number | null
          start_char?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "rag_document_chunks_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "rag_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      rag_documents: {
        Row: {
          category: string | null
          chunk_count: number | null
          content_chunks: Json | null
          content_text: string | null
          created_at: string
          description: string | null
          description_ar: string | null
          embedding_dimensions: number | null
          embedding_model: string | null
          error_message: string | null
          file_name: string
          file_path: string
          file_size: number
          file_type: string
          has_embeddings: boolean | null
          id: string
          images_extracted: number | null
          is_active: boolean | null
          is_public: boolean | null
          ocr_applied: boolean | null
          original_name: string | null
          pages_count: number | null
          processing_completed_at: string | null
          processing_started_at: string | null
          source_type: string | null
          source_url: string | null
          status: string | null
          tables_extracted: number | null
          tags: string[] | null
          title: string
          title_ar: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          category?: string | null
          chunk_count?: number | null
          content_chunks?: Json | null
          content_text?: string | null
          created_at?: string
          description?: string | null
          description_ar?: string | null
          embedding_dimensions?: number | null
          embedding_model?: string | null
          error_message?: string | null
          file_name: string
          file_path: string
          file_size: number
          file_type: string
          has_embeddings?: boolean | null
          id?: string
          images_extracted?: number | null
          is_active?: boolean | null
          is_public?: boolean | null
          ocr_applied?: boolean | null
          original_name?: string | null
          pages_count?: number | null
          processing_completed_at?: string | null
          processing_started_at?: string | null
          source_type?: string | null
          source_url?: string | null
          status?: string | null
          tables_extracted?: number | null
          tags?: string[] | null
          title: string
          title_ar?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string | null
          chunk_count?: number | null
          content_chunks?: Json | null
          content_text?: string | null
          created_at?: string
          description?: string | null
          description_ar?: string | null
          embedding_dimensions?: number | null
          embedding_model?: string | null
          error_message?: string | null
          file_name?: string
          file_path?: string
          file_size?: number
          file_type?: string
          has_embeddings?: boolean | null
          id?: string
          images_extracted?: number | null
          is_active?: boolean | null
          is_public?: boolean | null
          ocr_applied?: boolean | null
          original_name?: string | null
          pages_count?: number | null
          processing_completed_at?: string | null
          processing_started_at?: string | null
          source_type?: string | null
          source_url?: string | null
          status?: string | null
          tables_extracted?: number | null
          tags?: string[] | null
          title?: string
          title_ar?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      rag_processing_queue: {
        Row: {
          attempts: number | null
          completed_at: string | null
          created_at: string
          document_id: string
          error_message: string | null
          id: string
          max_attempts: number | null
          priority: number | null
          started_at: string | null
          status: string | null
        }
        Insert: {
          attempts?: number | null
          completed_at?: string | null
          created_at?: string
          document_id: string
          error_message?: string | null
          id?: string
          max_attempts?: number | null
          priority?: number | null
          started_at?: string | null
          status?: string | null
        }
        Update: {
          attempts?: number | null
          completed_at?: string | null
          created_at?: string
          document_id?: string
          error_message?: string | null
          id?: string
          max_attempts?: number | null
          priority?: number | null
          started_at?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rag_processing_queue_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "rag_documents"
            referencedColumns: ["id"]
          },
        ]
      }
      rag_upload_logs: {
        Row: {
          completed_at: string | null
          created_at: string
          error_message: string | null
          errors: Json | null
          failed_files: number | null
          id: string
          processed_files: number | null
          started_at: string | null
          status: string | null
          total_files: number | null
          upload_type: string | null
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          errors?: Json | null
          failed_files?: number | null
          id?: string
          processed_files?: number | null
          started_at?: string | null
          status?: string | null
          total_files?: number | null
          upload_type?: string | null
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_message?: string | null
          errors?: Json | null
          failed_files?: number | null
          id?: string
          processed_files?: number | null
          started_at?: string | null
          status?: string | null
          total_files?: number | null
          upload_type?: string | null
          user_id?: string
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          created_at: string
          endpoint: string
          id: string
          request_count: number | null
          user_id: string
          window_start: string
        }
        Insert: {
          created_at?: string
          endpoint: string
          id?: string
          request_count?: number | null
          user_id: string
          window_start?: string
        }
        Update: {
          created_at?: string
          endpoint?: string
          id?: string
          request_count?: number | null
          user_id?: string
          window_start?: string
        }
        Relationships: []
      }
      simulation_scenarios: {
        Row: {
          ai_analysis: Json | null
          courses_data: Json
          created_at: string
          current_credits: number | null
          current_gpa: number | null
          description: string | null
          id: string
          name: string
          name_ar: string | null
          projected_credits: number | null
          projected_gpa: number | null
          risk_level: string | null
          simulation_type: string
          student_id: string
          updated_at: string
        }
        Insert: {
          ai_analysis?: Json | null
          courses_data?: Json
          created_at?: string
          current_credits?: number | null
          current_gpa?: number | null
          description?: string | null
          id?: string
          name: string
          name_ar?: string | null
          projected_credits?: number | null
          projected_gpa?: number | null
          risk_level?: string | null
          simulation_type?: string
          student_id: string
          updated_at?: string
        }
        Update: {
          ai_analysis?: Json | null
          courses_data?: Json
          created_at?: string
          current_credits?: number | null
          current_gpa?: number | null
          description?: string | null
          id?: string
          name?: string
          name_ar?: string | null
          projected_credits?: number | null
          projected_gpa?: number | null
          risk_level?: string | null
          simulation_type?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "simulation_scenarios_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      skills: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          id: string
          name: string
          name_ar: string | null
          neo4j_id: number | null
        }
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          name_ar?: string | null
          neo4j_id?: number | null
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          name_ar?: string | null
          neo4j_id?: number | null
        }
        Relationships: []
      }
      specialization_change_requests: {
        Row: {
          created_at: string
          current_specialization: string
          id: string
          reason: string | null
          requested_specialization: string
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          student_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          current_specialization: string
          id?: string
          reason?: string | null
          requested_specialization: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          student_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_specialization?: string
          id?: string
          reason?: string | null
          requested_specialization?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          student_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "specialization_change_requests_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_academic_records: {
        Row: {
          academic_warning: string | null
          academic_year: string
          baccalaureate_country: string | null
          baccalaureate_type: string | null
          certificate_average: number | null
          certificate_score: number | null
          college: string | null
          completed_hours_semester: number | null
          course_code: string
          course_credits: number | null
          course_name: string
          created_at: string
          cumulative_gpa_percent: number | null
          cumulative_gpa_points: number | null
          final_grade: number | null
          grade_points: number | null
          has_ministry_scholarship: boolean | null
          id: string
          last_registration_semester: string | null
          letter_grade: string | null
          major: string | null
          permanent_status: string | null
          previous_academic_warning: string | null
          raw_data: Json | null
          registered_hours_semester: number | null
          semester: string
          semester_status: string | null
          student_id: string
          study_mode: string | null
          total_completed_hours: number | null
          updated_at: string
        }
        Insert: {
          academic_warning?: string | null
          academic_year: string
          baccalaureate_country?: string | null
          baccalaureate_type?: string | null
          certificate_average?: number | null
          certificate_score?: number | null
          college?: string | null
          completed_hours_semester?: number | null
          course_code: string
          course_credits?: number | null
          course_name: string
          created_at?: string
          cumulative_gpa_percent?: number | null
          cumulative_gpa_points?: number | null
          final_grade?: number | null
          grade_points?: number | null
          has_ministry_scholarship?: boolean | null
          id?: string
          last_registration_semester?: string | null
          letter_grade?: string | null
          major?: string | null
          permanent_status?: string | null
          previous_academic_warning?: string | null
          raw_data?: Json | null
          registered_hours_semester?: number | null
          semester: string
          semester_status?: string | null
          student_id: string
          study_mode?: string | null
          total_completed_hours?: number | null
          updated_at?: string
        }
        Update: {
          academic_warning?: string | null
          academic_year?: string
          baccalaureate_country?: string | null
          baccalaureate_type?: string | null
          certificate_average?: number | null
          certificate_score?: number | null
          college?: string | null
          completed_hours_semester?: number | null
          course_code?: string
          course_credits?: number | null
          course_name?: string
          created_at?: string
          cumulative_gpa_percent?: number | null
          cumulative_gpa_points?: number | null
          final_grade?: number | null
          grade_points?: number | null
          has_ministry_scholarship?: boolean | null
          id?: string
          last_registration_semester?: string | null
          letter_grade?: string | null
          major?: string | null
          permanent_status?: string | null
          previous_academic_warning?: string | null
          raw_data?: Json | null
          registered_hours_semester?: number | null
          semester?: string
          semester_status?: string | null
          student_id?: string
          study_mode?: string | null
          total_completed_hours?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      student_achievements: {
        Row: {
          achievement_id: string
          earned_at: string
          id: string
          student_id: string
        }
        Insert: {
          achievement_id: string
          earned_at?: string
          id?: string
          student_id: string
        }
        Update: {
          achievement_id?: string
          earned_at?: string
          id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_achievements_achievement_id_fkey"
            columns: ["achievement_id"]
            isOneToOne: false
            referencedRelation: "achievements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_achievements_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_career_progress: {
        Row: {
          ai_recommendations: Json | null
          career_path_id: string
          completed_courses: Json | null
          completed_skills: Json | null
          id: string
          is_active: boolean | null
          milestones: Json | null
          progress_percentage: number | null
          started_at: string
          student_id: string
          updated_at: string
        }
        Insert: {
          ai_recommendations?: Json | null
          career_path_id: string
          completed_courses?: Json | null
          completed_skills?: Json | null
          id?: string
          is_active?: boolean | null
          milestones?: Json | null
          progress_percentage?: number | null
          started_at?: string
          student_id: string
          updated_at?: string
        }
        Update: {
          ai_recommendations?: Json | null
          career_path_id?: string
          completed_courses?: Json | null
          completed_skills?: Json | null
          id?: string
          is_active?: boolean | null
          milestones?: Json | null
          progress_percentage?: number | null
          started_at?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_career_progress_career_path_id_fkey"
            columns: ["career_path_id"]
            isOneToOne: false
            referencedRelation: "career_paths"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_career_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_challenge_progress: {
        Row: {
          challenge_id: string
          completed_at: string | null
          created_at: string | null
          current_progress: number | null
          id: string
          is_completed: boolean | null
          student_id: string
          updated_at: string | null
        }
        Insert: {
          challenge_id: string
          completed_at?: string | null
          created_at?: string | null
          current_progress?: number | null
          id?: string
          is_completed?: boolean | null
          student_id: string
          updated_at?: string | null
        }
        Update: {
          challenge_id?: string
          completed_at?: string | null
          created_at?: string | null
          current_progress?: number | null
          id?: string
          is_completed?: boolean | null
          student_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_challenge_progress_challenge_id_fkey"
            columns: ["challenge_id"]
            isOneToOne: false
            referencedRelation: "weekly_challenges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_challenge_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_leaderboard: {
        Row: {
          achievements_count: number | null
          calculated_at: string | null
          id: string
          last_activity_at: string | null
          level: number | null
          login_streak: number | null
          rank: number | null
          student_id: string
          total_xp: number | null
        }
        Insert: {
          achievements_count?: number | null
          calculated_at?: string | null
          id?: string
          last_activity_at?: string | null
          level?: number | null
          login_streak?: number | null
          rank?: number | null
          student_id: string
          total_xp?: number | null
        }
        Update: {
          achievements_count?: number | null
          calculated_at?: string | null
          id?: string
          last_activity_at?: string | null
          level?: number | null
          login_streak?: number | null
          rank?: number | null
          student_id?: string
          total_xp?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "student_leaderboard_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_skills: {
        Row: {
          acquired_at: string
          id: string
          notes: string | null
          proficiency_level: string | null
          skill_id: string
          source: string | null
          source_id: string | null
          student_id: string
        }
        Insert: {
          acquired_at?: string
          id?: string
          notes?: string | null
          proficiency_level?: string | null
          skill_id: string
          source?: string | null
          source_id?: string | null
          student_id: string
        }
        Update: {
          acquired_at?: string
          id?: string
          notes?: string | null
          proficiency_level?: string | null
          skill_id?: string
          source?: string | null
          source_id?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_skills_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_skills_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_tools: {
        Row: {
          acquired_at: string
          id: string
          proficiency_level: string | null
          source: string | null
          student_id: string
          tool_id: string
        }
        Insert: {
          acquired_at?: string
          id?: string
          proficiency_level?: string | null
          source?: string | null
          student_id: string
          tool_id: string
        }
        Update: {
          acquired_at?: string
          id?: string
          proficiency_level?: string | null
          source?: string | null
          student_id?: string
          tool_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_tools_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_tools_tool_id_fkey"
            columns: ["tool_id"]
            isOneToOne: false
            referencedRelation: "tools"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          academic_warning: string | null
          baccalaureate_country: string | null
          baccalaureate_type: string | null
          certificate_average: number | null
          certificate_score: number | null
          created_at: string
          department: string
          gpa: number | null
          has_ministry_scholarship: boolean | null
          id: string
          last_activity_at: string | null
          level: number | null
          major: string | null
          permanent_status: string | null
          streak_days: number | null
          student_id: string
          study_mode: string | null
          total_credits: number | null
          updated_at: string
          user_id: string
          xp_points: number | null
          year_level: number
        }
        Insert: {
          academic_warning?: string | null
          baccalaureate_country?: string | null
          baccalaureate_type?: string | null
          certificate_average?: number | null
          certificate_score?: number | null
          created_at?: string
          department: string
          gpa?: number | null
          has_ministry_scholarship?: boolean | null
          id?: string
          last_activity_at?: string | null
          level?: number | null
          major?: string | null
          permanent_status?: string | null
          streak_days?: number | null
          student_id: string
          study_mode?: string | null
          total_credits?: number | null
          updated_at?: string
          user_id: string
          xp_points?: number | null
          year_level?: number
        }
        Update: {
          academic_warning?: string | null
          baccalaureate_country?: string | null
          baccalaureate_type?: string | null
          certificate_average?: number | null
          certificate_score?: number | null
          created_at?: string
          department?: string
          gpa?: number | null
          has_ministry_scholarship?: boolean | null
          id?: string
          last_activity_at?: string | null
          level?: number | null
          major?: string | null
          permanent_status?: string | null
          streak_days?: number | null
          student_id?: string
          study_mode?: string | null
          total_credits?: number | null
          updated_at?: string
          user_id?: string
          xp_points?: number | null
          year_level?: number
        }
        Relationships: []
      }
      study_group_members: {
        Row: {
          group_id: string
          id: string
          joined_at: string | null
          role: string | null
          student_id: string
        }
        Insert: {
          group_id: string
          id?: string
          joined_at?: string | null
          role?: string | null
          student_id: string
        }
        Update: {
          group_id?: string
          id?: string
          joined_at?: string | null
          role?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "study_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "study_group_members_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      study_groups: {
        Row: {
          course_id: string | null
          created_at: string | null
          creator_id: string
          description: string | null
          id: string
          is_public: boolean | null
          max_members: number | null
          meeting_link: string | null
          meeting_location: string | null
          name: string
          name_ar: string | null
          next_meeting_at: string | null
          updated_at: string | null
        }
        Insert: {
          course_id?: string | null
          created_at?: string | null
          creator_id: string
          description?: string | null
          id?: string
          is_public?: boolean | null
          max_members?: number | null
          meeting_link?: string | null
          meeting_location?: string | null
          name: string
          name_ar?: string | null
          next_meeting_at?: string | null
          updated_at?: string | null
        }
        Update: {
          course_id?: string | null
          created_at?: string | null
          creator_id?: string
          description?: string | null
          id?: string
          is_public?: boolean | null
          max_members?: number | null
          meeting_link?: string | null
          meeting_location?: string | null
          name?: string
          name_ar?: string | null
          next_meeting_at?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "study_groups_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "study_groups_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      study_materials: {
        Row: {
          content_chunks: Json | null
          content_text: string | null
          course_id: string | null
          created_at: string
          description: string | null
          download_count: number | null
          file_name: string
          file_path: string
          file_size: number | null
          file_type: string
          id: string
          is_processed: boolean | null
          is_public: boolean | null
          metadata: Json | null
          title: string
          title_ar: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          content_chunks?: Json | null
          content_text?: string | null
          course_id?: string | null
          created_at?: string
          description?: string | null
          download_count?: number | null
          file_name: string
          file_path: string
          file_size?: number | null
          file_type: string
          id?: string
          is_processed?: boolean | null
          is_public?: boolean | null
          metadata?: Json | null
          title: string
          title_ar?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          content_chunks?: Json | null
          content_text?: string | null
          course_id?: string | null
          created_at?: string
          description?: string | null
          download_count?: number | null
          file_name?: string
          file_path?: string
          file_size?: number | null
          file_type?: string
          id?: string
          is_processed?: boolean | null
          is_public?: boolean | null
          metadata?: Json | null
          title?: string
          title_ar?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_materials_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_certificates: {
        Row: {
          assigned_by: string | null
          created_at: string | null
          credential_id: string | null
          credential_url: string | null
          expiry_date: string | null
          id: string
          is_advisor_assigned: boolean | null
          is_verified: boolean | null
          issue_date: string | null
          issuer: string
          issuer_ar: string | null
          name: string
          name_ar: string | null
          student_id: string
        }
        Insert: {
          assigned_by?: string | null
          created_at?: string | null
          credential_id?: string | null
          credential_url?: string | null
          expiry_date?: string | null
          id?: string
          is_advisor_assigned?: boolean | null
          is_verified?: boolean | null
          issue_date?: string | null
          issuer: string
          issuer_ar?: string | null
          name: string
          name_ar?: string | null
          student_id: string
        }
        Update: {
          assigned_by?: string | null
          created_at?: string | null
          credential_id?: string | null
          credential_url?: string | null
          expiry_date?: string | null
          id?: string
          is_advisor_assigned?: boolean | null
          is_verified?: boolean | null
          issue_date?: string | null
          issuer?: string
          issuer_ar?: string | null
          name?: string
          name_ar?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_certificates_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_projects: {
        Row: {
          assigned_by: string | null
          created_at: string | null
          description: string | null
          description_ar: string | null
          end_date: string | null
          github_url: string | null
          id: string
          is_advisor_assigned: boolean | null
          is_verified: boolean | null
          project_url: string | null
          related_course_id: string | null
          start_date: string | null
          student_id: string
          technologies: string[] | null
          title: string
          title_ar: string | null
          updated_at: string | null
        }
        Insert: {
          assigned_by?: string | null
          created_at?: string | null
          description?: string | null
          description_ar?: string | null
          end_date?: string | null
          github_url?: string | null
          id?: string
          is_advisor_assigned?: boolean | null
          is_verified?: boolean | null
          project_url?: string | null
          related_course_id?: string | null
          start_date?: string | null
          student_id: string
          technologies?: string[] | null
          title: string
          title_ar?: string | null
          updated_at?: string | null
        }
        Update: {
          assigned_by?: string | null
          created_at?: string | null
          description?: string | null
          description_ar?: string | null
          end_date?: string | null
          github_url?: string | null
          id?: string
          is_advisor_assigned?: boolean | null
          is_verified?: boolean | null
          project_url?: string | null
          related_course_id?: string | null
          start_date?: string | null
          student_id?: string
          technologies?: string[] | null
          title?: string
          title_ar?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "talent_projects_related_course_id_fkey"
            columns: ["related_course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_projects_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_skills: {
        Row: {
          assigned_by: string | null
          category: string | null
          created_at: string | null
          id: string
          is_advisor_assigned: boolean | null
          is_verified: boolean | null
          name: string
          name_ar: string | null
          proficiency_level: number | null
          source_course_id: string | null
          student_id: string
          updated_at: string | null
        }
        Insert: {
          assigned_by?: string | null
          category?: string | null
          created_at?: string | null
          id?: string
          is_advisor_assigned?: boolean | null
          is_verified?: boolean | null
          name: string
          name_ar?: string | null
          proficiency_level?: number | null
          source_course_id?: string | null
          student_id: string
          updated_at?: string | null
        }
        Update: {
          assigned_by?: string | null
          category?: string | null
          created_at?: string | null
          id?: string
          is_advisor_assigned?: boolean | null
          is_verified?: boolean | null
          name?: string
          name_ar?: string | null
          proficiency_level?: number | null
          source_course_id?: string | null
          student_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "talent_skills_source_course_id_fkey"
            columns: ["source_course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_skills_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      tools: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          id: string
          name: string
          name_ar: string | null
          neo4j_id: number | null
          url: string | null
        }
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          name_ar?: string | null
          neo4j_id?: number | null
          url?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          name_ar?: string | null
          neo4j_id?: number | null
          url?: string | null
        }
        Relationships: []
      }
      topics: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          name_ar: string | null
          neo4j_id: number | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          name_ar?: string | null
          neo4j_id?: number | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          name_ar?: string | null
          neo4j_id?: number | null
        }
        Relationships: []
      }
      user_memories: {
        Row: {
          access_count: number | null
          content: Json | null
          created_at: string
          expires_at: string | null
          id: string
          importance: number | null
          last_accessed_at: string | null
          memory_type: string
          summary: string
          updated_at: string
          user_id: string
        }
        Insert: {
          access_count?: number | null
          content?: Json | null
          created_at?: string
          expires_at?: string | null
          id?: string
          importance?: number | null
          last_accessed_at?: string | null
          memory_type: string
          summary: string
          updated_at?: string
          user_id: string
        }
        Update: {
          access_count?: number | null
          content?: Json | null
          created_at?: string
          expires_at?: string | null
          id?: string
          importance?: number | null
          last_accessed_at?: string | null
          memory_type?: string
          summary?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      weekly_challenges: {
        Row: {
          challenge_type: string
          created_at: string | null
          description: string | null
          description_ar: string | null
          end_date: string | null
          id: string
          is_active: boolean | null
          start_date: string | null
          target_count: number | null
          title: string
          title_ar: string | null
          xp_reward: number | null
        }
        Insert: {
          challenge_type: string
          created_at?: string | null
          description?: string | null
          description_ar?: string | null
          end_date?: string | null
          id?: string
          is_active?: boolean | null
          start_date?: string | null
          target_count?: number | null
          title: string
          title_ar?: string | null
          xp_reward?: number | null
        }
        Update: {
          challenge_type?: string
          created_at?: string | null
          description?: string | null
          description_ar?: string | null
          end_date?: string | null
          id?: string
          is_active?: boolean | null
          start_date?: string | null
          target_count?: number | null
          title?: string
          title_ar?: string | null
          xp_reward?: number | null
        }
        Relationships: []
      }
      wellness_checkins: {
        Row: {
          advisor_feedback: string | null
          assigned_by: string | null
          created_at: string | null
          id: string
          is_advisor_assigned: boolean | null
          mood_score: number | null
          notes: string | null
          sleep_hours: number | null
          stress_level: number | null
          student_id: string
        }
        Insert: {
          advisor_feedback?: string | null
          assigned_by?: string | null
          created_at?: string | null
          id?: string
          is_advisor_assigned?: boolean | null
          mood_score?: number | null
          notes?: string | null
          sleep_hours?: number | null
          stress_level?: number | null
          student_id: string
        }
        Update: {
          advisor_feedback?: string | null
          assigned_by?: string | null
          created_at?: string | null
          id?: string
          is_advisor_assigned?: boolean | null
          mood_score?: number | null
          notes?: string | null
          sleep_hours?: number | null
          stress_level?: number | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wellness_checkins_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      cleanup_expired_memories: { Args: never; Returns: undefined }
      get_cleanup_stats: { Args: never; Returns: Json }
      get_course_statistics: {
        Args: never
        Returns: {
          average_grade: number
          conditional_count: number
          course_code: string
          course_name: string
          difficulty_rating: number
          fail_count: number
          fail_rate: number
          pass_count: number
          pass_rate: number
          total_enrollments: number
          withdraw_count: number
        }[]
      }
      get_unsynced_chunks: {
        Args: { batch_limit?: number }
        Returns: {
          chunk_id: string
          chunk_index: number
          chunk_text: string
          document_category: string
          document_id: string
          document_title: string
          page_number: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hybrid_text_search: {
        Args: { result_limit?: number; search_query: string }
        Returns: {
          chunk_id: string
          chunk_index: number
          chunk_text: string
          combined_score: number
          document_id: string
          fts_rank: number
          source_category: string
          source_title: string
          trigram_similarity: number
        }[]
      }
      jsonb_array_to_vector: { Args: { jsonb_array: Json }; Returns: string }
      search_similar_chunks: {
        Args: {
          filter_document_id?: string
          match_count?: number
          match_threshold?: number
          query_embedding: string
        }
        Returns: {
          chunk_index: number
          chunk_text: string
          document_id: string
          id: string
          metadata: Json
          similarity: number
        }[]
      }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      upsert_rate_limit: {
        Args: {
          p_endpoint: string
          p_request_count?: number
          p_user_id: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "student" | "advisor" | "admin"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["student", "advisor", "admin"],
    },
  },
} as const

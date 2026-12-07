// Generated from the Supabase project schema (public). Regenerate after schema changes.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Rel = { foreignKeyName: string; columns: string[]; isOneToOne: boolean; referencedRelation: string; referencedColumns: string[] }[];

export type Database = {
  __InternalSupabase: { PostgrestVersion: "17.1" };
  public: {
    Tables: {
      adjustments: {
        Row: { cycle_id: string; decided_at: string; decided_by: string; decision: string; employee_id: string; final_score: number; id: string; raw_score: number; reason: string; suggested_score: number };
        Insert: { cycle_id: string; decided_at?: string; decided_by: string; decision: string; employee_id: string; final_score: number; id?: string; raw_score: number; reason: string; suggested_score: number };
        Update: Partial<Database["public"]["Tables"]["adjustments"]["Insert"]>;
        Relationships: Rel;
      };
      audit_log: {
        Row: { action: string; actor_employee_id: string | null; at: string; details: Json; entity: string; entity_id: string | null; id: number };
        Insert: { action: string; actor_employee_id?: string | null; at?: string; details?: Json; entity: string; entity_id?: string | null };
        Update: Partial<Database["public"]["Tables"]["audit_log"]["Insert"]>;
        Relationships: Rel;
      };
      check_ins: {
        Row: { author_id: string; blockers: string | null; created_at: string; cycle_id: string; employee_id: string; held_on: string; highlights: string | null; id: string; mood: number | null; next_steps: string | null };
        Insert: { author_id: string; blockers?: string | null; created_at?: string; cycle_id: string; employee_id: string; held_on?: string; highlights?: string | null; id?: string; mood?: number | null; next_steps?: string | null };
        Update: Partial<Database["public"]["Tables"]["check_ins"]["Insert"]>;
        Relationships: Rel;
      };
      competencies: {
        Row: { code: string; description: string; id: string; name: string; sort_order: number };
        Insert: { code: string; description: string; id?: string; name: string; sort_order?: number };
        Update: Partial<Database["public"]["Tables"]["competencies"]["Insert"]>;
        Relationships: Rel;
      };
      cycle_transitions: {
        Row: { from_status: CycleStatus; label: string; to_status: CycleStatus };
        Insert: { from_status: CycleStatus; label: string; to_status: CycleStatus };
        Update: Partial<Database["public"]["Tables"]["cycle_transitions"]["Insert"]>;
        Relationships: Rel;
      };
      cycles: {
        Row: { bias_threshold: number; competency_weight: number | null; created_at: string; develop_below: number; self_deadline: string | null; goal_weight: number; id: string; min_reviews_for_flag: number; min_tenure_days: number; name: string; period_end: string; period_start: string; published_at: string | null; review_deadline: string; shrink_k: number; status: CycleStatus };
        Insert: { bias_threshold?: number; created_at?: string; develop_below?: number; self_deadline?: string | null; goal_weight?: number; id?: string; min_reviews_for_flag?: number; min_tenure_days?: number; name: string; period_end: string; period_start: string; published_at?: string | null; review_deadline: string; shrink_k?: number; status?: CycleStatus };
        Update: Partial<Database["public"]["Tables"]["cycles"]["Insert"]>;
        Relationships: Rel;
      };
      departments: {
        Row: { id: string; name: string };
        Insert: { id?: string; name: string };
        Update: { id?: string; name?: string };
        Relationships: Rel;
      };
      employees: {
        Row: { code: string; created_at: string; department_id: string | null; email: string; end_date: string | null; full_name: string; hire_date: string; id: string; manager_id: string | null; title: string; seniority: Seniority | null };
        Insert: { code: string; created_at?: string; department_id?: string | null; email: string; end_date?: string | null; full_name: string; hire_date: string; id?: string; manager_id?: string | null; title: string; seniority?: Seniority | null };
        Update: Partial<Database["public"]["Tables"]["employees"]["Insert"]>;
        Relationships: Rel;
      };
      explanation_requests: {
        Row: { created_at: string; cycle_id: string; employee_id: string; id: string; question: string; status: string };
        Insert: { created_at?: string; cycle_id: string; employee_id: string; id?: string; question: string; status?: string };
        Update: Partial<Database["public"]["Tables"]["explanation_requests"]["Insert"]>;
        Relationships: Rel;
      };
      goals: {
        Row: { completed_at: string | null; created_at: string; cross_team: boolean; cross_team_note: string | null; cycle_id: string; description: string | null; due_date: string | null; employee_id: string; estimate_days: number | null; id: string; is_stretch: boolean; late_reason: string | null; metric: string | null; priority: string; progress: number; start_date: string | null; status: GoalStatus; title: string; updated_at: string; weight: number; approval: GoalApproval; approval_note: string | null; approved_by: string | null; approval_at: string | null };
        Insert: { completed_at?: string | null; created_at?: string; cross_team?: boolean; cross_team_note?: string | null; cycle_id: string; description?: string | null; due_date?: string | null; employee_id: string; estimate_days?: number | null; id?: string; is_stretch?: boolean; late_reason?: string | null; metric?: string | null; priority?: string; progress?: number; start_date?: string | null; status?: GoalStatus; title: string; updated_at?: string; weight: number; approval?: GoalApproval; approval_note?: string | null; approved_by?: string | null; approval_at?: string | null };
        Update: Partial<Database["public"]["Tables"]["goals"]["Insert"]>;
        Relationships: Rel;
      };
      learning_items: {
        Row: { competency_id: string; format: string; id: string; minutes: number; title: string };
        Insert: { competency_id: string; format?: string; id?: string; minutes?: number; title: string };
        Update: Partial<Database["public"]["Tables"]["learning_items"]["Insert"]>;
        Relationships: Rel;
      };
      participants: {
        Row: { cycle_id: string; deadline_override: string | null; employee_id: string; excluded: boolean; id: string; note: string | null; rankable: boolean; reason_code: ParticipantReason | null; reviewer_id: string | null; secondary_months: number; secondary_reviewer_id: string | null };
        Insert: { cycle_id: string; deadline_override?: string | null; employee_id: string; excluded?: boolean; id?: string; note?: string | null; rankable?: boolean; reason_code?: ParticipantReason | null; reviewer_id?: string | null; secondary_months?: number; secondary_reviewer_id?: string | null };
        Update: Partial<Database["public"]["Tables"]["participants"]["Insert"]>;
        Relationships: Rel;
      };
      calibration_ratings: {
        Row: { cycle_id: string; employee_id: string; reviewer_id: string | null; department: string | null; raw_score: number | null; final_score: number | null; rating: number | null; rankable: boolean; adjusted: boolean; updated_at: string };
        Insert: { cycle_id: string; employee_id: string; reviewer_id?: string | null; department?: string | null; raw_score?: number | null; final_score?: number | null; rating?: number | null; rankable?: boolean; adjusted?: boolean; updated_at?: string };
        Update: Partial<Database["public"]["Tables"]["calibration_ratings"]["Insert"]>;
        Relationships: Rel;
      };
      calibration_signoffs: {
        Row: { cycle_id: string; manager_id: string; signed_at: string; note: string | null };
        Insert: { cycle_id: string; manager_id: string; signed_at?: string; note?: string | null };
        Update: Partial<Database["public"]["Tables"]["calibration_signoffs"]["Insert"]>;
        Relationships: Rel;
      };
      profiles: {
        Row: { employee_id: string; role: AppRole; user_id: string };
        Insert: { employee_id: string; role?: AppRole; user_id: string };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
        Relationships: Rel;
      };
      peer_assignments: {
        Row: { cycle_id: string; created_at: string; employee_id: string; peer_id: string };
        Insert: { cycle_id: string; created_at?: string; employee_id: string; peer_id: string };
        Update: Partial<Database["public"]["Tables"]["peer_assignments"]["Insert"]>;
        Relationships: Rel;
      };
      upward_answers: {
        Row: { comment: string | null; item: string; review_id: string; score: number };
        Insert: { comment?: string | null; item: string; review_id: string; score: number };
        Update: Partial<Database["public"]["Tables"]["upward_answers"]["Insert"]>;
        Relationships: Rel;
      };
      reminders: {
        Row: { cycle_id: string; id: string; message: string; sent_at: string; sent_by: string | null; to_employee_id: string };
        Insert: { cycle_id: string; id?: string; message: string; sent_at?: string; sent_by?: string | null; to_employee_id: string };
        Update: Partial<Database["public"]["Tables"]["reminders"]["Insert"]>;
        Relationships: Rel;
      };
      results: {
        Row: { cycle_id: string; details: Json; employee_id: string; final_score: number | null; published_at: string; rankable: boolean; rating: number | null };
        Insert: { cycle_id: string; details?: Json; employee_id: string; final_score?: number | null; published_at?: string; rankable: boolean; rating?: number | null };
        Update: Partial<Database["public"]["Tables"]["results"]["Insert"]>;
        Relationships: Rel;
      };
      review_scores: {
        Row: { comment: string | null; competency_id: string | null; goal_id: string | null; id: string; review_id: string; score: number };
        Insert: { comment?: string | null; competency_id?: string | null; goal_id?: string | null; id?: string; review_id: string; score: number };
        Update: Partial<Database["public"]["Tables"]["review_scores"]["Insert"]>;
        Relationships: Rel;
      };
      reviews: {
        Row: { cycle_id: string; employee_id: string; id: string; kind: ReviewKind; overall_comment: string | null; potential: number | null; reviewer_id: string; status: ReviewStatus; submitted_at: string | null; updated_at: string };
        Insert: { cycle_id: string; employee_id: string; id?: string; kind: ReviewKind; overall_comment?: string | null; potential?: number | null; reviewer_id: string; status?: ReviewStatus; submitted_at?: string | null; updated_at?: string };
        Update: Partial<Database["public"]["Tables"]["reviews"]["Insert"]>;
        Relationships: Rel;
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      advance_cycle: { Args: { p_cycle: string; p_to: CycleStatus }; Returns: CycleStatus };
      create_cycle: {
        Args: { p_bias_threshold?: number; p_goal_weight?: number; p_min_reviews_for_flag?: number; p_min_tenure_days?: number; p_name: string; p_period_end: string; p_period_start: string; p_review_deadline: string };
        Returns: string;
      };
      person_history: { Args: { p_employee: string }; Returns: { cycle_name: string; final_score: number; period_end: string; rating: number }[] };
      upward_summary: { Args: { p_cycle: string; p_manager: string }; Returns: { answers: number; avg_score: number | null; item: string | null; total: number }[] };
      upward_progress: { Args: { p_cycle: string }; Returns: { done: boolean; manager_id: string; reviewer_id: string }[] };
      peer_summary: { Args: { p_cycle: string; p_employee: string }; Returns: { answers: number; avg_score: number; competency_id: string }[] };
      my_rating_pattern: { Args: { p_cycle: string }; Returns: { company_avg: number; company_reviews: number; my_avg: number; my_reviews: number }[] };
      publish_cycle: { Args: { p_cycle: string; p_results: Json }; Returns: number };
      reset_demo: { Args: Record<PropertyKey, never>; Returns: undefined };
      demo_fill_missing_reviews: { Args: { p_cycle: string }; Returns: number };
      demo_fill_goals: { Args: { p_cycle: string }; Returns: number };
      demo_state: { Args: Record<string, never>; Returns: Json };
      demo_sign_off_all: { Args: { p_cycle: string }; Returns: number };
      submit_review: { Args: { p_review: string }; Returns: undefined };
    };
    Enums: {
      app_role: AppRole;
      cycle_status: CycleStatus;
      goal_status: GoalStatus;
      participant_reason: ParticipantReason;
      review_kind: ReviewKind;
      review_status: ReviewStatus;
    };
    CompositeTypes: { [_ in never]: never };
  };
};

export type AppRole = "hr" | "manager" | "employee";
export type CycleStatus = "draft" | "active" | "reviewing" | "calibrating" | "locked" | "closed" | "published";
export type GoalApproval = "proposed" | "agreed" | "changes_requested";
export type GoalStatus = "not_started" | "on_track" | "at_risk" | "blocked" | "done" | "missed";
export type ParticipantReason = "resigned" | "new_joiner" | "no_reviewer" | "reviewer_left" | "transfer" | "not_reviewed";
export type ReviewKind = "self" | "manager" | "peer" | "upward";
export type Seniority = "junior" | "mid" | "senior" | "lead" | "manager" | "head";
export const SENIORITIES: Seniority[] = ["junior", "mid", "senior", "lead", "manager", "head"];
export type ReviewStatus = "draft" | "submitted";

export type Tables<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];

export const GOAL_STATUSES: GoalStatus[] = ["not_started", "on_track", "at_risk", "blocked", "done", "missed"];
/** The stages a cycle moves through ("closed" is legacy, no longer used). */
export const CYCLE_STATUSES: CycleStatus[] = ["draft", "active", "reviewing", "calibrating", "locked", "published"];

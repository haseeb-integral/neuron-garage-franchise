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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      ai_action_log: {
        Row: {
          action_type: string
          created_at: string
          error: string | null
          id: string
          payload: NonNullable<Json>
          route: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          error?: string | null
          id?: string
          payload?: NonNullable<Json>
          route: string
          status?: string
          user_id: string
        }
        Update: {
          action_type?: string
          created_at?: string
          error?: string | null
          id?: string
          payload?: NonNullable<Json>
          route?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_query_history: {
        Row: {
          created_at: string
          id: string
          parent_id: string | null
          query: string
          response: NonNullable<Json>
          thread_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          parent_id?: string | null
          query: string
          response: NonNullable<Json>
          thread_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          parent_id?: string | null
          query?: string
          response?: NonNullable<Json>
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_query_history_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "ai_query_history"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_thread_messages: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          id: string
          role: string
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          created_at?: string
          id?: string
          role: string
          thread_id: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          role?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_thread_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "ai_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_threads: {
        Row: {
          created_at: string
          id: string
          last_message_at: string
          route_at_start: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string
          route_at_start?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string
          route_at_start?: string | null
          user_id?: string
        }
        Relationships: []
      }
      apify_breaker_state: {
        Row: {
          consecutive_failures: number
          id: boolean
          last_actor: string | null
          last_error: string | null
          next_retry_at: string | null
          opened_at: string | null
          paused_at: string | null
          paused_by: string | null
          paused_by_user: boolean
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          consecutive_failures?: number
          id?: boolean
          last_actor?: string | null
          last_error?: string | null
          next_retry_at?: string | null
          opened_at?: string | null
          paused_at?: string | null
          paused_by?: string | null
          paused_by_user?: boolean
          state?: string
          updated_at?: string
        }
        Update: {
          consecutive_failures?: number
          id?: boolean
          last_actor?: string | null
          last_error?: string | null
          next_retry_at?: string | null
          opened_at?: string | null
          paused_at?: string | null
          paused_by?: string | null
          paused_by_user?: boolean
          state?: string
          updated_at?: string
        }
        Relationships: []
      }
      ask_city_conversations: {
        Row: {
          city_id: string
          created_at: string
          id: string
          messages: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          city_id: string
          created_at?: string
          id?: string
          messages?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Update: {
          city_id?: string
          created_at?: string
          id?: string
          messages?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      campaign_cache: {
        Row: {
          id: string
          last_synced: string
          name: string | null
          raw_data: Json | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          id: string
          last_synced?: string
          name?: string | null
          raw_data?: Json | null
          status?: string | null
        }
        Update: {
          id?: string
          last_synced?: string
          name?: string | null
          raw_data?: Json | null
          status?: string | null
        }
        Relationships: []
      }
      campaign_mailbox_assignments: {
        Row: {
          campaign_cache_id: string
          created_at: string
          email: string | null
          email_account_smartlead_id: number
          id: string
          last_synced_at: string
          smartlead_campaign_id: number
        }
        ComputedFields: never
        Insert: {
          campaign_cache_id: string
          created_at?: string
          email?: string | null
          email_account_smartlead_id: number
          id?: string
          last_synced_at?: string
          smartlead_campaign_id: number
        }
        Update: {
          campaign_cache_id?: string
          created_at?: string
          email?: string | null
          email_account_smartlead_id?: number
          id?: string
          last_synced_at?: string
          smartlead_campaign_id?: number
        }
        Relationships: []
      }
      candidate_activities: {
        Row: {
          actor_email: string | null
          candidate_id: string
          content: string
          created_at: string
          id: string
          metadata: NonNullable<Json>
          type: string
        }
        ComputedFields: never
        Insert: {
          actor_email?: string | null
          candidate_id: string
          content: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          type: string
        }
        Update: {
          actor_email?: string | null
          candidate_id?: string
          content?: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_activities_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_checklist_items: {
        Row: {
          candidate_id: string
          completed_at: string | null
          completed_by: string | null
          created_at: string
          id: string
          is_completed: boolean
          kind: string
          label: string
          stage: Database["public"]["Enums"]["candidate_stage"]
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          id?: string
          is_completed?: boolean
          kind?: string
          label: string
          stage: Database["public"]["Enums"]["candidate_stage"]
        }
        Update: {
          candidate_id?: string
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          id?: string
          is_completed?: boolean
          kind?: string
          label?: string
          stage?: Database["public"]["Enums"]["candidate_stage"]
        }
        Relationships: [
          {
            foreignKeyName: "candidate_checklist_items_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_compliance: {
        Row: {
          candidate_id: string
          compliance_override: boolean
          created_at: string
          fa_proof_file_id: string | null
          fa_signed_at: string | null
          fdd_file_id: string | null
          fdd_proof_file_id: string | null
          fdd_received_at: string | null
          fdd_sent_at: string | null
          override_at: string | null
          override_by: string | null
          override_reason: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          compliance_override?: boolean
          created_at?: string
          fa_proof_file_id?: string | null
          fa_signed_at?: string | null
          fdd_file_id?: string | null
          fdd_proof_file_id?: string | null
          fdd_received_at?: string | null
          fdd_sent_at?: string | null
          override_at?: string | null
          override_by?: string | null
          override_reason?: string | null
          updated_at?: string
        }
        Update: {
          candidate_id?: string
          compliance_override?: boolean
          created_at?: string
          fa_proof_file_id?: string | null
          fa_signed_at?: string | null
          fdd_file_id?: string | null
          fdd_proof_file_id?: string | null
          fdd_received_at?: string | null
          fdd_sent_at?: string | null
          override_at?: string | null
          override_by?: string | null
          override_reason?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_compliance_fa_proof_file_id_fkey"
            columns: ["fa_proof_file_id"]
            isOneToOne: false
            referencedRelation: "candidate_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_compliance_fdd_file_id_fkey"
            columns: ["fdd_file_id"]
            isOneToOne: false
            referencedRelation: "portal_step_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_compliance_fdd_proof_file_id_fkey"
            columns: ["fdd_proof_file_id"]
            isOneToOne: false
            referencedRelation: "candidate_files"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_compliance_audit: {
        Row: {
          candidate_id: string
          changed_at: string
          changed_by: string | null
          field: string
          id: string
          new_value: Json | null
          old_value: Json | null
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          changed_at?: string
          changed_by?: string | null
          field: string
          id?: string
          new_value?: Json | null
          old_value?: Json | null
        }
        Update: {
          candidate_id?: string
          changed_at?: string
          changed_by?: string | null
          field?: string
          id?: string
          new_value?: Json | null
          old_value?: Json | null
        }
        Relationships: []
      }
      candidate_events: {
        Row: {
          all_day: boolean
          candidate_id: string
          created_at: string
          created_by: string | null
          duration_minutes: number
          event_type: string
          google_event_id: string | null
          google_notice_before: Json | null
          google_sync_pending: boolean
          google_sync_revision: string
          id: string
          meet_url: string | null
          notes: string | null
          notify_prospect: boolean
          owner_email: string | null
          source_process_step: number | null
          starts_at: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          all_day?: boolean
          candidate_id: string
          created_at?: string
          created_by?: string | null
          duration_minutes?: number
          event_type?: string
          google_event_id?: string | null
          google_notice_before?: Json | null
          google_sync_pending?: boolean
          google_sync_revision?: string
          id?: string
          meet_url?: string | null
          notes?: string | null
          notify_prospect?: boolean
          owner_email?: string | null
          source_process_step?: number | null
          starts_at: string
          status?: string
          title?: string
          updated_at?: string
        }
        Update: {
          all_day?: boolean
          candidate_id?: string
          created_at?: string
          created_by?: string | null
          duration_minutes?: number
          event_type?: string
          google_event_id?: string | null
          google_notice_before?: Json | null
          google_sync_pending?: boolean
          google_sync_revision?: string
          id?: string
          meet_url?: string | null
          notes?: string | null
          notify_prospect?: boolean
          owner_email?: string | null
          source_process_step?: number | null
          starts_at?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_events_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_files: {
        Row: {
          bucket_path: string
          candidate_id: string
          category: string
          created_at: string
          deleted_at: string | null
          file_name: string
          id: string
          mime_type: string | null
          portal_step: number | null
          size_bytes: number | null
          uploaded_by: string | null
          uploaded_by_email: string | null
          uploaded_by_prospect: boolean
        }
        ComputedFields: never
        Insert: {
          bucket_path: string
          candidate_id: string
          category?: string
          created_at?: string
          deleted_at?: string | null
          file_name: string
          id?: string
          mime_type?: string | null
          portal_step?: number | null
          size_bytes?: number | null
          uploaded_by?: string | null
          uploaded_by_email?: string | null
          uploaded_by_prospect?: boolean
        }
        Update: {
          bucket_path?: string
          candidate_id?: string
          category?: string
          created_at?: string
          deleted_at?: string | null
          file_name?: string
          id?: string
          mime_type?: string | null
          portal_step?: number | null
          size_bytes?: number | null
          uploaded_by?: string | null
          uploaded_by_email?: string | null
          uploaded_by_prospect?: boolean
        }
        Relationships: []
      }
      candidate_portal_checklist: {
        Row: {
          candidate_id: string
          done_at: string
          done_by: string | null
          id: string
          item_key: string
          item_label: string
          step_num: number
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          done_at?: string
          done_by?: string | null
          id?: string
          item_key: string
          item_label: string
          step_num: number
        }
        Update: {
          candidate_id?: string
          done_at?: string
          done_by?: string | null
          id?: string
          item_key?: string
          item_label?: string
          step_num?: number
        }
        Relationships: [
          {
            foreignKeyName: "candidate_portal_checklist_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_portal_corrections: {
        Row: {
          candidate_id: string
          fdd_file_id: string | null
          form_id: string
          id: string
          reason: string
          requested_at: string
          requested_by: string
          source_signature_id: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          fdd_file_id?: string | null
          form_id: string
          id?: string
          reason: string
          requested_at?: string
          requested_by: string
          source_signature_id: string
        }
        Update: {
          candidate_id?: string
          fdd_file_id?: string | null
          form_id?: string
          id?: string
          reason?: string
          requested_at?: string
          requested_by?: string
          source_signature_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_portal_corrections_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_portal_corrections_fdd_file_id_fkey"
            columns: ["fdd_file_id"]
            isOneToOne: false
            referencedRelation: "portal_step_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_portal_corrections_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "candidate_portal_forms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_portal_corrections_source_signature_id_fkey"
            columns: ["source_signature_id"]
            isOneToOne: false
            referencedRelation: "candidate_portal_signatures"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_portal_forms: {
        Row: {
          answers: NonNullable<Json>
          candidate_id: string
          created_at: string
          form_key: string
          form_version: string
          id: string
          last_section: number
          progress: number
          reopen_reason: string | null
          reopened_at: string | null
          reopened_by: string | null
          status: string
          submitted_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          candidate_id: string
          created_at?: string
          form_key: string
          form_version?: string
          id?: string
          last_section?: number
          progress?: number
          reopen_reason?: string | null
          reopened_at?: string | null
          reopened_by?: string | null
          status?: string
          submitted_at?: string | null
          updated_at?: string
        }
        Update: {
          answers?: NonNullable<Json>
          candidate_id?: string
          created_at?: string
          form_key?: string
          form_version?: string
          id?: string
          last_section?: number
          progress?: number
          reopen_reason?: string | null
          reopened_at?: string | null
          reopened_by?: string | null
          status?: string
          submitted_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_portal_forms_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_portal_signatures: {
        Row: {
          answers_sha256: string
          answers_snapshot: NonNullable<Json>
          candidate_id: string
          correction_request_id: string | null
          esign_consent_at: string | null
          esign_consent_text: string | null
          fdd_file_id: string | null
          form_id: string
          form_key: string
          form_version: string
          id: string
          ip: string | null
          pdf_path: string | null
          pdf_sha256: string | null
          signed_at: string
          signed_text: string
          signer_name: string
          user_agent: string | null
          user_email: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers_sha256: string
          answers_snapshot: NonNullable<Json>
          candidate_id: string
          correction_request_id?: string | null
          esign_consent_at?: string | null
          esign_consent_text?: string | null
          fdd_file_id?: string | null
          form_id: string
          form_key: string
          form_version: string
          id?: string
          ip?: string | null
          pdf_path?: string | null
          pdf_sha256?: string | null
          signed_at?: string
          signed_text: string
          signer_name: string
          user_agent?: string | null
          user_email?: string | null
          user_id: string
        }
        Update: {
          answers_sha256?: string
          answers_snapshot?: NonNullable<Json>
          candidate_id?: string
          correction_request_id?: string | null
          esign_consent_at?: string | null
          esign_consent_text?: string | null
          fdd_file_id?: string | null
          form_id?: string
          form_key?: string
          form_version?: string
          id?: string
          ip?: string | null
          pdf_path?: string | null
          pdf_sha256?: string | null
          signed_at?: string
          signed_text?: string
          signer_name?: string
          user_agent?: string | null
          user_email?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_portal_signatures_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_portal_signatures_correction_request_id_fkey"
            columns: ["correction_request_id"]
            isOneToOne: false
            referencedRelation: "candidate_portal_corrections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_portal_signatures_fdd_file_id_fkey"
            columns: ["fdd_file_id"]
            isOneToOne: false
            referencedRelation: "portal_step_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candidate_portal_signatures_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "candidate_portal_forms"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_portal_users: {
        Row: {
          activated_at: string | null
          candidate_id: string
          created_at: string
          invited_at: string
          invited_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          candidate_id: string
          created_at?: string
          invited_at?: string
          invited_by?: string | null
          user_id: string
        }
        Update: {
          activated_at?: string | null
          candidate_id?: string
          created_at?: string
          invited_at?: string
          invited_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_portal_users_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: true
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_process_steps: {
        Row: {
          candidate_id: string
          completed: boolean
          completed_at: string | null
          completed_by: string | null
          created_at: string
          data: NonNullable<Json>
          homework: NonNullable<Json>
          id: string
          notes: string | null
          post_call_actions: NonNullable<Json>
          step_number: number
          trial_close: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          completed?: boolean
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          data?: NonNullable<Json>
          homework?: NonNullable<Json>
          id?: string
          notes?: string | null
          post_call_actions?: NonNullable<Json>
          step_number: number
          trial_close?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          candidate_id?: string
          completed?: boolean
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          data?: NonNullable<Json>
          homework?: NonNullable<Json>
          id?: string
          notes?: string | null
          post_call_actions?: NonNullable<Json>
          step_number?: number
          trial_close?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_process_steps_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_profiles: {
        Row: {
          additional_notes: string | null
          background: string | null
          can_invest_min: boolean | null
          candidate_id: string
          city: string | null
          created_at: string
          desired_market_city: string | null
          desired_market_state: string | null
          discovery_source: string | null
          educational_philosophy: string | null
          experience_with_children: string | null
          general_timeline_explained: boolean
          interest_in_neuron_garage: string | null
          liquid_capital: number | null
          location_preferences: string | null
          married: boolean | null
          model_interest: string | null
          motivation: string | null
          net_worth: number | null
          other_opportunities: string | null
          owner_operator_explained: boolean
          partner_involved: boolean
          role: string | null
          role_other: string | null
          state: string | null
          sweat_equity_ok: boolean | null
          timeline: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          additional_notes?: string | null
          background?: string | null
          can_invest_min?: boolean | null
          candidate_id: string
          city?: string | null
          created_at?: string
          desired_market_city?: string | null
          desired_market_state?: string | null
          discovery_source?: string | null
          educational_philosophy?: string | null
          experience_with_children?: string | null
          general_timeline_explained?: boolean
          interest_in_neuron_garage?: string | null
          liquid_capital?: number | null
          location_preferences?: string | null
          married?: boolean | null
          model_interest?: string | null
          motivation?: string | null
          net_worth?: number | null
          other_opportunities?: string | null
          owner_operator_explained?: boolean
          partner_involved?: boolean
          role?: string | null
          role_other?: string | null
          state?: string | null
          sweat_equity_ok?: boolean | null
          timeline?: string | null
          updated_at?: string
        }
        Update: {
          additional_notes?: string | null
          background?: string | null
          can_invest_min?: boolean | null
          candidate_id?: string
          city?: string | null
          created_at?: string
          desired_market_city?: string | null
          desired_market_state?: string | null
          discovery_source?: string | null
          educational_philosophy?: string | null
          experience_with_children?: string | null
          general_timeline_explained?: boolean
          interest_in_neuron_garage?: string | null
          liquid_capital?: number | null
          location_preferences?: string | null
          married?: boolean | null
          model_interest?: string | null
          motivation?: string | null
          net_worth?: number | null
          other_opportunities?: string | null
          owner_operator_explained?: boolean
          partner_involved?: boolean
          role?: string | null
          role_other?: string | null
          state?: string | null
          sweat_equity_ok?: boolean | null
          timeline?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_profiles_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: true
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_qualification: {
        Row: {
          candidate_id: string
          composite_score: number
          culture_fit: number
          culture_fit_override: number | null
          financial_readiness: number
          financial_readiness_override: number | null
          leadership: number
          leadership_override: number | null
          market_fit: number
          market_fit_override: number | null
          override_at: string | null
          override_by: string | null
          override_reason: string | null
          pillar_notes: NonNullable<Json>
          teaching_experience: number
          teaching_experience_override: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          composite_score?: number
          culture_fit?: number
          culture_fit_override?: number | null
          financial_readiness?: number
          financial_readiness_override?: number | null
          leadership?: number
          leadership_override?: number | null
          market_fit?: number
          market_fit_override?: number | null
          override_at?: string | null
          override_by?: string | null
          override_reason?: string | null
          pillar_notes?: NonNullable<Json>
          teaching_experience?: number
          teaching_experience_override?: number | null
          updated_at?: string
        }
        Update: {
          candidate_id?: string
          composite_score?: number
          culture_fit?: number
          culture_fit_override?: number | null
          financial_readiness?: number
          financial_readiness_override?: number | null
          leadership?: number
          leadership_override?: number | null
          market_fit?: number
          market_fit_override?: number | null
          override_at?: string | null
          override_by?: string | null
          override_reason?: string | null
          pillar_notes?: NonNullable<Json>
          teaching_experience?: number
          teaching_experience_override?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "candidate_qualification_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: true
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_score_overrides_history: {
        Row: {
          action: string
          candidate_id: string
          changed_at: string
          changed_by: string | null
          field: string | null
          id: string
          new_value: number | null
          old_value: number | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          candidate_id: string
          changed_at?: string
          changed_by?: string | null
          field?: string | null
          id?: string
          new_value?: number | null
          old_value?: number | null
          reason?: string | null
        }
        Update: {
          action?: string
          candidate_id?: string
          changed_at?: string
          changed_by?: string | null
          field?: string | null
          id?: string
          new_value?: number | null
          old_value?: number | null
          reason?: string | null
        }
        Relationships: []
      }
      candidate_source_options: {
        Row: {
          active: boolean
          created_at: string
          id: string
          sort_order: number
          source_name: string | null
          source_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          sort_order?: number
          source_name?: string | null
          source_type: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          sort_order?: number
          source_name?: string | null
          source_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      candidate_stage_history: {
        Row: {
          candidate_id: string
          changed_at: string
          changed_by: string | null
          from_stage: Database["public"]["Enums"]["candidate_stage"] | null
          id: string
          notes: string | null
          to_stage: Database["public"]["Enums"]["candidate_stage"]
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          changed_at?: string
          changed_by?: string | null
          from_stage?: Database["public"]["Enums"]["candidate_stage"] | null
          id?: string
          notes?: string | null
          to_stage: Database["public"]["Enums"]["candidate_stage"]
        }
        Update: {
          candidate_id?: string
          changed_at?: string
          changed_by?: string | null
          from_stage?: Database["public"]["Enums"]["candidate_stage"] | null
          id?: string
          notes?: string | null
          to_stage?: Database["public"]["Enums"]["candidate_stage"]
        }
        Relationships: [
          {
            foreignKeyName: "candidate_stage_history_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      candidate_votes: {
        Row: {
          candidate_id: string
          comment: string | null
          created_at: string
          id: string
          recorded_by: string | null
          updated_at: string
          vote: Database["public"]["Enums"]["candidate_vote_value"]
          voter: string
          voter_name: string | null
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          comment?: string | null
          created_at?: string
          id?: string
          recorded_by?: string | null
          updated_at?: string
          vote: Database["public"]["Enums"]["candidate_vote_value"]
          voter: string
          voter_name?: string | null
        }
        Update: {
          candidate_id?: string
          comment?: string | null
          created_at?: string
          id?: string
          recorded_by?: string | null
          updated_at?: string
          vote?: Database["public"]["Enums"]["candidate_vote_value"]
          voter?: string
          voter_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "candidate_votes_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      candidates: {
        Row: {
          assigned_to: string | null
          background_check_completed_at: string | null
          city: string
          created_at: string
          credit_check_completed_at: string | null
          current_stage: Database["public"]["Enums"]["candidate_stage"]
          email: string
          email_source: string
          first_name: string
          fit_score: number
          fit_tag: string
          id: string
          import_batch_id: string | null
          last_name: string
          mailing_city: string | null
          mailing_state: string | null
          mailing_street: string | null
          mailing_zip: string | null
          other_email: string | null
          other_opportunities: string | null
          partner_email: string | null
          partner_involved: boolean
          partner_name: string | null
          partner_phone: string | null
          phone: string | null
          prospect_id: string | null
          source: string | null
          source_campaign: string | null
          source_name: string | null
          source_notes: string | null
          source_type: string | null
          spouse_email: string | null
          spouse_name: string | null
          state: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          background_check_completed_at?: string | null
          city?: string
          created_at?: string
          credit_check_completed_at?: string | null
          current_stage?: Database["public"]["Enums"]["candidate_stage"]
          email: string
          email_source?: string
          first_name: string
          fit_score?: number
          fit_tag?: string
          id?: string
          import_batch_id?: string | null
          last_name: string
          mailing_city?: string | null
          mailing_state?: string | null
          mailing_street?: string | null
          mailing_zip?: string | null
          other_email?: string | null
          other_opportunities?: string | null
          partner_email?: string | null
          partner_involved?: boolean
          partner_name?: string | null
          partner_phone?: string | null
          phone?: string | null
          prospect_id?: string | null
          source?: string | null
          source_campaign?: string | null
          source_name?: string | null
          source_notes?: string | null
          source_type?: string | null
          spouse_email?: string | null
          spouse_name?: string | null
          state?: string
          status?: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          background_check_completed_at?: string | null
          city?: string
          created_at?: string
          credit_check_completed_at?: string | null
          current_stage?: Database["public"]["Enums"]["candidate_stage"]
          email?: string
          email_source?: string
          first_name?: string
          fit_score?: number
          fit_tag?: string
          id?: string
          import_batch_id?: string | null
          last_name?: string
          mailing_city?: string | null
          mailing_state?: string | null
          mailing_street?: string | null
          mailing_zip?: string | null
          other_email?: string | null
          other_opportunities?: string | null
          partner_email?: string | null
          partner_involved?: boolean
          partner_name?: string | null
          partner_phone?: string | null
          phone?: string | null
          prospect_id?: string | null
          source?: string | null
          source_campaign?: string | null
          source_name?: string | null
          source_notes?: string | null
          source_type?: string | null
          spouse_email?: string | null
          spouse_name?: string | null
          state?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      city_briefs: {
        Row: {
          brief: NonNullable<Json>
          city_id: string
          city_name: string
          metro_area: string | null
          state_abbr: string
          state_name: string
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brief?: NonNullable<Json>
          city_id: string
          city_name: string
          metro_area?: string | null
          state_abbr: string
          state_name: string
          tier: string
          updated_at?: string
        }
        Update: {
          brief?: NonNullable<Json>
          city_id?: string
          city_name?: string
          metro_area?: string | null
          state_abbr?: string
          state_name?: string
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      city_data_gaps: {
        Row: {
          checked_at: string
          city_id: string
          field_name: string
          id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          city_id: string
          field_name: string
          id?: string
          reason: string
        }
        Update: {
          checked_at?: string
          city_id?: string
          field_name?: string
          id?: string
          reason?: string
        }
        Relationships: []
      }
      city_metro_aliases: {
        Row: {
          created_at: string
          id: string
          member_city: string
          member_state: string
          metro_name: string
          metro_state: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          member_city: string
          member_state: string
          metro_name: string
          metro_state: string
        }
        Update: {
          created_at?: string
          id?: string
          member_city?: string
          member_state?: string
          metro_name?: string
          metro_state?: string
        }
        Relationships: []
      }
      city_narratives: {
        Row: {
          city_id: string
          created_at: string
          executive_summary: string
          id: string
          input_payload: NonNullable<Json>
          model_id: string
          prompt_version: string
          report_demand: string
          report_next_move: string
          report_snapshot: string
          report_supply: string
          updated_at: string
          weights_hash: string
        }
        ComputedFields: never
        Insert: {
          city_id: string
          created_at?: string
          executive_summary: string
          id?: string
          input_payload?: NonNullable<Json>
          model_id?: string
          prompt_version?: string
          report_demand: string
          report_next_move: string
          report_snapshot: string
          report_supply: string
          updated_at?: string
          weights_hash?: string
        }
        Update: {
          city_id?: string
          created_at?: string
          executive_summary?: string
          id?: string
          input_payload?: NonNullable<Json>
          model_id?: string
          prompt_version?: string
          report_demand?: string
          report_next_move?: string
          report_snapshot?: string
          report_supply?: string
          updated_at?: string
          weights_hash?: string
        }
        Relationships: []
      }
      city_private_elementary_schools: {
        Row: {
          city_id: string
          created_at: string
          enrollment: number | null
          id: string
          lat: number | null
          level: string | null
          lng: number | null
          matched_by: string
          name: string
          ppin: string
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city_id: string
          created_at?: string
          enrollment?: number | null
          id?: string
          lat?: number | null
          level?: string | null
          lng?: number | null
          matched_by: string
          name: string
          ppin: string
          source?: string
          updated_at?: string
        }
        Update: {
          city_id?: string
          created_at?: string
          enrollment?: number | null
          id?: string
          lat?: number | null
          level?: string | null
          lng?: number | null
          matched_by?: string
          name?: string
          ppin?: string
          source?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "city_private_elementary_schools_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "us_cities_scored"
            referencedColumns: ["id"]
          },
        ]
      }
      city_seed_runs: {
        Row: {
          cities_failed: number
          cities_processed: number
          completed_at: string | null
          error_summary: Json | null
          id: string
          notes: string | null
          phase: string
          started_at: string
        }
        ComputedFields: never
        Insert: {
          cities_failed?: number
          cities_processed?: number
          completed_at?: string | null
          error_summary?: Json | null
          id?: string
          notes?: string | null
          phase: string
          started_at?: string
        }
        Update: {
          cities_failed?: number
          cities_processed?: number
          completed_at?: string | null
          error_summary?: Json | null
          id?: string
          notes?: string | null
          phase?: string
          started_at?: string
        }
        Relationships: []
      }
      company_settings: {
        Row: {
          id: boolean
          mailing_address: string | null
          unsub_sync_last_cron_run: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          mailing_address?: string | null
          unsub_sync_last_cron_run?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: boolean
          mailing_address?: string | null
          unsub_sync_last_cron_run?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      csi_tier_thresholds: {
        Row: {
          city_count: number | null
          computed_at: string | null
          id: boolean
          p60_ratio: number | null
          p85_ratio: number | null
        }
        ComputedFields: never
        Insert: {
          city_count?: number | null
          computed_at?: string | null
          id?: boolean
          p60_ratio?: number | null
          p85_ratio?: number | null
        }
        Update: {
          city_count?: number | null
          computed_at?: string | null
          id?: boolean
          p60_ratio?: number | null
          p85_ratio?: number | null
        }
        Relationships: []
      }
      custom_criteria: {
        Row: {
          category: string
          created_at: string
          data_source: string | null
          id: string
          name: string
          notes: string | null
          weight: number
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          data_source?: string | null
          id?: string
          name: string
          notes?: string | null
          weight?: number
        }
        Update: {
          category?: string
          created_at?: string
          data_source?: string | null
          id?: string
          name?: string
          notes?: string | null
          weight?: number
        }
        Relationships: []
      }
      db_health_history: {
        Row: {
          domain: string
          error: string | null
          id: string
          metric: string
          status: string
          ts: string
          value: Json | null
        }
        ComputedFields: never
        Insert: {
          domain: string
          error?: string | null
          id?: string
          metric: string
          status: string
          ts?: string
          value?: Json | null
        }
        Update: {
          domain?: string
          error?: string | null
          id?: string
          metric?: string
          status?: string
          ts?: string
          value?: Json | null
        }
        Relationships: []
      }
      db_health_incidents: {
        Row: {
          closed_at: string | null
          domain: string
          id: string
          last_status: string
          metric: string
          notes: string | null
          opened_at: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          domain: string
          id?: string
          last_status: string
          metric: string
          notes?: string | null
          opened_at?: string
        }
        Update: {
          closed_at?: string | null
          domain?: string
          id?: string
          last_status?: string
          metric?: string
          notes?: string | null
          opened_at?: string
        }
        Relationships: []
      }
      db_health_rules: {
        Row: {
          created_at: string
          description: string
          expected_zero: boolean
          name: string
          severity: string
          sql: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          expected_zero?: boolean
          name: string
          severity?: string
          sql: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          expected_zero?: boolean
          name?: string
          severity?: string
          sql?: string
          updated_at?: string
        }
        Relationships: []
      }
      db_health_subscriptions: {
        Row: {
          channel: string
          created_at: string
          domain: string | null
          id: string
          rule_name: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          created_at?: string
          domain?: string | null
          id?: string
          rule_name?: string | null
          user_id: string
        }
        Update: {
          channel?: string
          created_at?: string
          domain?: string | null
          id?: string
          rule_name?: string | null
          user_id?: string
        }
        Relationships: []
      }
      email_accounts: {
        Row: {
          created_at: string
          daily_limit: number | null
          daily_sent: number
          email: string
          id: string
          last_synced_at: string | null
          provider: string | null
          smartlead_id: number
          warmup_enabled: boolean
          warmup_reputation: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_limit?: number | null
          daily_sent?: number
          email: string
          id?: string
          last_synced_at?: string | null
          provider?: string | null
          smartlead_id: number
          warmup_enabled?: boolean
          warmup_reputation?: number | null
        }
        Update: {
          created_at?: string
          daily_limit?: number | null
          daily_sent?: number
          email?: string
          id?: string
          last_synced_at?: string | null
          provider?: string | null
          smartlead_id?: number
          warmup_enabled?: boolean
          warmup_reputation?: number | null
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      enrichment_jobs: {
        Row: {
          auto_push: boolean
          city: string | null
          completed_at: string | null
          created_at: string
          error_summary: Json | null
          failed_count: number
          filter_payload: Json | null
          id: string
          notes: string | null
          provider: string
          requested_by: string | null
          requested_count: number
          smartlead_campaign_id: string | null
          started_at: string | null
          state: string | null
          status: string
          succeeded_count: number
          total_cost_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_push?: boolean
          city?: string | null
          completed_at?: string | null
          created_at?: string
          error_summary?: Json | null
          failed_count?: number
          filter_payload?: Json | null
          id?: string
          notes?: string | null
          provider?: string
          requested_by?: string | null
          requested_count?: number
          smartlead_campaign_id?: string | null
          started_at?: string | null
          state?: string | null
          status?: string
          succeeded_count?: number
          total_cost_cents?: number
          updated_at?: string
        }
        Update: {
          auto_push?: boolean
          city?: string | null
          completed_at?: string | null
          created_at?: string
          error_summary?: Json | null
          failed_count?: number
          filter_payload?: Json | null
          id?: string
          notes?: string | null
          provider?: string
          requested_by?: string | null
          requested_count?: number
          smartlead_campaign_id?: string | null
          started_at?: string | null
          state?: string | null
          status?: string
          succeeded_count?: number
          total_cost_cents?: number
          updated_at?: string
        }
        Relationships: []
      }
      fa_deliveries: {
        Row: {
          bucket_path: string
          candidate_id: string
          created_at: string
          error_message: string | null
          fdd_send_id: string | null
          file_name: string
          file_sha256: string
          geographic_area: string
          id: string
          page_count: number
          prepared_by: string | null
          prepared_by_email: string | null
          recipient_email: string | null
          sent_at: string | null
          size_bytes: number | null
          status: string
          template_id: string
          template_sha256: string
        }
        ComputedFields: never
        Insert: {
          bucket_path: string
          candidate_id: string
          created_at?: string
          error_message?: string | null
          fdd_send_id?: string | null
          file_name: string
          file_sha256: string
          geographic_area: string
          id?: string
          page_count: number
          prepared_by?: string | null
          prepared_by_email?: string | null
          recipient_email?: string | null
          sent_at?: string | null
          size_bytes?: number | null
          status?: string
          template_id: string
          template_sha256: string
        }
        Update: {
          bucket_path?: string
          candidate_id?: string
          created_at?: string
          error_message?: string | null
          fdd_send_id?: string | null
          file_name?: string
          file_sha256?: string
          geographic_area?: string
          id?: string
          page_count?: number
          prepared_by?: string | null
          prepared_by_email?: string | null
          recipient_email?: string | null
          sent_at?: string | null
          size_bytes?: number | null
          status?: string
          template_id?: string
          template_sha256?: string
        }
        Relationships: [
          {
            foreignKeyName: "fa_deliveries_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fa_deliveries_fdd_send_id_fkey"
            columns: ["fdd_send_id"]
            isOneToOne: false
            referencedRelation: "fdd_email_sends"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fa_deliveries_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "fa_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      fa_events: {
        Row: {
          actor_email: string | null
          actor_id: string | null
          at: string
          candidate_id: string | null
          event: string
          id: string
          ip: string | null
          meta: NonNullable<Json>
          packet_id: string | null
          signer_id: string | null
          template_id: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          actor_email?: string | null
          actor_id?: string | null
          at?: string
          candidate_id?: string | null
          event: string
          id?: string
          ip?: string | null
          meta?: NonNullable<Json>
          packet_id?: string | null
          signer_id?: string | null
          template_id?: string | null
          user_agent?: string | null
        }
        Update: {
          actor_email?: string | null
          actor_id?: string | null
          at?: string
          candidate_id?: string | null
          event?: string
          id?: string
          ip?: string | null
          meta?: NonNullable<Json>
          packet_id?: string | null
          signer_id?: string | null
          template_id?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fa_events_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fa_events_packet_id_fkey"
            columns: ["packet_id"]
            isOneToOne: false
            referencedRelation: "fa_packets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fa_events_signer_id_fkey"
            columns: ["signer_id"]
            isOneToOne: false
            referencedRelation: "fa_signers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fa_events_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "fa_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      fa_packets: {
        Row: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by_email: string | null
          candidate_id: string
          completed_at: string | null
          countersigned_at: string | null
          created_at: string
          delivery_id: string | null
          entity: NonNullable<Json>
          exhibit_c: NonNullable<Json>
          final_pdf_path: string | null
          final_pdf_sha256: string | null
          geographic_area: string
          id: string
          prepared_by: string | null
          prepared_by_email: string | null
          sent_at: string | null
          sent_by_email: string | null
          status: string
          template_id: string
          template_sha256: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by_email?: string | null
          candidate_id: string
          completed_at?: string | null
          countersigned_at?: string | null
          created_at?: string
          delivery_id?: string | null
          entity?: NonNullable<Json>
          exhibit_c?: NonNullable<Json>
          final_pdf_path?: string | null
          final_pdf_sha256?: string | null
          geographic_area?: string
          id?: string
          prepared_by?: string | null
          prepared_by_email?: string | null
          sent_at?: string | null
          sent_by_email?: string | null
          status?: string
          template_id: string
          template_sha256: string
          updated_at?: string
        }
        Update: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by_email?: string | null
          candidate_id?: string
          completed_at?: string | null
          countersigned_at?: string | null
          created_at?: string
          delivery_id?: string | null
          entity?: NonNullable<Json>
          exhibit_c?: NonNullable<Json>
          final_pdf_path?: string | null
          final_pdf_sha256?: string | null
          geographic_area?: string
          id?: string
          prepared_by?: string | null
          prepared_by_email?: string | null
          sent_at?: string | null
          sent_by_email?: string | null
          status?: string
          template_id?: string
          template_sha256?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fa_packets_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fa_packets_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "fa_deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fa_packets_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "fa_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      fa_signatures: {
        Row: {
          component: string
          document_sha256: string
          email: string
          esign_consent_at: string
          esign_consent_text: string
          esign_consent_version: string
          fields: NonNullable<Json>
          id: string
          ip: string | null
          packet_id: string
          signed_at: string
          signed_text: string
          signer_id: string
          signer_name: string
          signer_title: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          component: string
          document_sha256: string
          email: string
          esign_consent_at: string
          esign_consent_text: string
          esign_consent_version: string
          fields?: NonNullable<Json>
          id?: string
          ip?: string | null
          packet_id: string
          signed_at?: string
          signed_text: string
          signer_id: string
          signer_name: string
          signer_title?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          component?: string
          document_sha256?: string
          email?: string
          esign_consent_at?: string
          esign_consent_text?: string
          esign_consent_version?: string
          fields?: NonNullable<Json>
          id?: string
          ip?: string | null
          packet_id?: string
          signed_at?: string
          signed_text?: string
          signer_id?: string
          signer_name?: string
          signer_title?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fa_signatures_packet_id_fkey"
            columns: ["packet_id"]
            isOneToOne: false
            referencedRelation: "fa_packets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fa_signatures_signer_id_fkey"
            columns: ["signer_id"]
            isOneToOne: false
            referencedRelation: "fa_signers"
            referencedColumns: ["id"]
          },
        ]
      }
      fa_signers: {
        Row: {
          copy_sent_at: string | null
          copy_status: string | null
          copy_token_expires_at: string | null
          copy_token_hash: string | null
          created_at: string
          email: string
          first_viewed_at: string | null
          id: string
          invite_sent_at: string | null
          invite_status: string | null
          name: string
          packet_id: string
          partnered: boolean | null
          role: string
          signed_at: string | null
          spouse_of: string | null
          status: string
          title: string | null
          token_expires_at: string | null
          token_hash: string | null
        }
        ComputedFields: never
        Insert: {
          copy_sent_at?: string | null
          copy_status?: string | null
          copy_token_expires_at?: string | null
          copy_token_hash?: string | null
          created_at?: string
          email: string
          first_viewed_at?: string | null
          id?: string
          invite_sent_at?: string | null
          invite_status?: string | null
          name: string
          packet_id: string
          partnered?: boolean | null
          role: string
          signed_at?: string | null
          spouse_of?: string | null
          status?: string
          title?: string | null
          token_expires_at?: string | null
          token_hash?: string | null
        }
        Update: {
          copy_sent_at?: string | null
          copy_status?: string | null
          copy_token_expires_at?: string | null
          copy_token_hash?: string | null
          created_at?: string
          email?: string
          first_viewed_at?: string | null
          id?: string
          invite_sent_at?: string | null
          invite_status?: string | null
          name?: string
          packet_id?: string
          partnered?: boolean | null
          role?: string
          signed_at?: string | null
          spouse_of?: string | null
          status?: string
          title?: string | null
          token_expires_at?: string | null
          token_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fa_signers_packet_id_fkey"
            columns: ["packet_id"]
            isOneToOne: false
            referencedRelation: "fa_packets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fa_signers_spouse_of_fkey"
            columns: ["spouse_of"]
            isOneToOne: false
            referencedRelation: "fa_signers"
            referencedColumns: ["id"]
          },
        ]
      }
      fa_templates: {
        Row: {
          bucket_path: string
          created_at: string
          file_name: string
          file_sha256: string
          id: string
          is_active: boolean
          page_count: number
          retired_at: string | null
          signature_fields: Json | null
          size_bytes: number | null
          uploaded_by: string | null
          uploaded_by_email: string | null
          version_label: string
        }
        ComputedFields: never
        Insert: {
          bucket_path: string
          created_at?: string
          file_name: string
          file_sha256: string
          id?: string
          is_active?: boolean
          page_count: number
          retired_at?: string | null
          signature_fields?: Json | null
          size_bytes?: number | null
          uploaded_by?: string | null
          uploaded_by_email?: string | null
          version_label: string
        }
        Update: {
          bucket_path?: string
          created_at?: string
          file_name?: string
          file_sha256?: string
          id?: string
          is_active?: boolean
          page_count?: number
          retired_at?: string | null
          signature_fields?: Json | null
          size_bytes?: number | null
          uploaded_by?: string | null
          uploaded_by_email?: string | null
          version_label?: string
        }
        Relationships: []
      }
      fdd_delivery_events: {
        Row: {
          actor_email: string | null
          actor_id: string | null
          at: string
          candidate_id: string
          event: string
          fdd_file_id: string | null
          id: string
          ip: string | null
          meta: NonNullable<Json>
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          actor_email?: string | null
          actor_id?: string | null
          at?: string
          candidate_id: string
          event: string
          fdd_file_id?: string | null
          id?: string
          ip?: string | null
          meta?: NonNullable<Json>
          user_agent?: string | null
        }
        Update: {
          actor_email?: string | null
          actor_id?: string | null
          at?: string
          candidate_id?: string
          event?: string
          fdd_file_id?: string | null
          id?: string
          ip?: string | null
          meta?: NonNullable<Json>
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fdd_delivery_events_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fdd_delivery_events_fdd_file_id_fkey"
            columns: ["fdd_file_id"]
            isOneToOne: false
            referencedRelation: "portal_step_files"
            referencedColumns: ["id"]
          },
        ]
      }
      fdd_email_sends: {
        Row: {
          actor_email: string | null
          actor_id: string
          candidate_id: string
          created_at: string
          error_message: string | null
          fdd_file_id: string
          file_name: string
          file_sha256: string
          id: string
          issuance_date: string
          recipient_email: string
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          actor_email?: string | null
          actor_id: string
          candidate_id: string
          created_at?: string
          error_message?: string | null
          fdd_file_id: string
          file_name: string
          file_sha256: string
          id: string
          issuance_date: string
          recipient_email: string
          sent_at?: string | null
          status?: string
        }
        Update: {
          actor_email?: string | null
          actor_id?: string
          candidate_id?: string
          created_at?: string
          error_message?: string | null
          fdd_file_id?: string
          file_name?: string
          file_sha256?: string
          id?: string
          issuance_date?: string
          recipient_email?: string
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "fdd_email_sends_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fdd_email_sends_fdd_file_id_fkey"
            columns: ["fdd_file_id"]
            isOneToOne: false
            referencedRelation: "portal_step_files"
            referencedColumns: ["id"]
          },
        ]
      }
      imports: {
        Row: {
          batch_label: string | null
          completed_at: string | null
          errored_count: number
          file_checksum: string | null
          id: string
          inserted_count: number
          notes: string | null
          skipped_count: number
          source: string
          started_at: string
          triage_doc_path: string | null
          updated_count: number
        }
        ComputedFields: never
        Insert: {
          batch_label?: string | null
          completed_at?: string | null
          errored_count?: number
          file_checksum?: string | null
          id?: string
          inserted_count?: number
          notes?: string | null
          skipped_count?: number
          source: string
          started_at?: string
          triage_doc_path?: string | null
          updated_count?: number
        }
        Update: {
          batch_label?: string | null
          completed_at?: string | null
          errored_count?: number
          file_checksum?: string | null
          id?: string
          inserted_count?: number
          notes?: string | null
          skipped_count?: number
          source?: string
          started_at?: string
          triage_doc_path?: string | null
          updated_count?: number
        }
        Relationships: []
      }
      market_validation_decisions: {
        Row: {
          city_id: string
          city_label: string
          created_at: string
          decided_at: string | null
          id: string
          notes: string
          updated_at: string
          user_id: string
          verdict: string
        }
        ComputedFields: never
        Insert: {
          city_id: string
          city_label: string
          created_at?: string
          decided_at?: string | null
          id?: string
          notes?: string
          updated_at?: string
          user_id: string
          verdict?: string
        }
        Update: {
          city_id?: string
          city_label?: string
          created_at?: string
          decided_at?: string | null
          id?: string
          notes?: string
          updated_at?: string
          user_id?: string
          verdict?: string
        }
        Relationships: []
      }
      mvs_city_flags: {
        Row: {
          city: string
          created_at: string
          id: string
          last_run_id: string | null
          low_confidence_badge: boolean
          mvs_data_source: string
          notes: string | null
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city: string
          created_at?: string
          id?: string
          last_run_id?: string | null
          low_confidence_badge?: boolean
          mvs_data_source?: string
          notes?: string | null
          state: string
          updated_at?: string
        }
        Update: {
          city?: string
          created_at?: string
          id?: string
          last_run_id?: string | null
          low_confidence_badge?: boolean
          mvs_data_source?: string
          notes?: string | null
          state?: string
          updated_at?: string
        }
        Relationships: []
      }
      mvs_city_overlap_overrides: {
        Row: {
          city: string
          created_at: string
          id: string
          operator_name: string
          overlap_override: Database["public"]["Enums"]["mvs_overlap"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city: string
          created_at?: string
          id?: string
          operator_name: string
          overlap_override: Database["public"]["Enums"]["mvs_overlap"]
          updated_at?: string
        }
        Update: {
          city?: string
          created_at?: string
          id?: string
          operator_name?: string
          overlap_override?: Database["public"]["Enums"]["mvs_overlap"]
          updated_at?: string
        }
        Relationships: []
      }
      mvs_manus_cities: {
        Row: {
          city: string
          created_at: string
          id: string
          imported_at: string
          imported_by: string | null
          manus_csi_score: number | null
          manus_export_version: string | null
          provider_count: number | null
          provider_names: string | null
          rank: number | null
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city: string
          created_at?: string
          id?: string
          imported_at?: string
          imported_by?: string | null
          manus_csi_score?: number | null
          manus_export_version?: string | null
          provider_count?: number | null
          provider_names?: string | null
          rank?: number | null
          state: string
          updated_at?: string
        }
        Update: {
          city?: string
          created_at?: string
          id?: string
          imported_at?: string
          imported_by?: string | null
          manus_csi_score?: number | null
          manus_export_version?: string | null
          provider_count?: number | null
          provider_names?: string | null
          rank?: number | null
          state?: string
          updated_at?: string
        }
        Relationships: []
      }
      mvs_operator_watchlist: {
        Row: {
          aliases: string[]
          created_at: string
          id: string
          is_premium_brand: boolean
          name: string
          notes: string | null
          overlap: Database["public"]["Enums"]["mvs_overlap"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aliases?: string[]
          created_at?: string
          id?: string
          is_premium_brand?: boolean
          name: string
          notes?: string | null
          overlap?: Database["public"]["Enums"]["mvs_overlap"]
          updated_at?: string
        }
        Update: {
          aliases?: string[]
          created_at?: string
          id?: string
          is_premium_brand?: boolean
          name?: string
          notes?: string | null
          overlap?: Database["public"]["Enums"]["mvs_overlap"]
          updated_at?: string
        }
        Relationships: []
      }
      mvs_pipeline_runs: {
        Row: {
          city: string
          created_at: string
          error: string | null
          fallback_data_date: string | null
          fallback_reason: string | null
          finished_at: string | null
          firecrawl_calls: number
          heartbeat_at: string | null
          id: string
          source_counts: Json | null
          stage: string | null
          stage_started_at: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["mvs_run_status"]
          triggering_user_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city: string
          created_at?: string
          error?: string | null
          fallback_data_date?: string | null
          fallback_reason?: string | null
          finished_at?: string | null
          firecrawl_calls?: number
          heartbeat_at?: string | null
          id?: string
          source_counts?: Json | null
          stage?: string | null
          stage_started_at?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["mvs_run_status"]
          triggering_user_id?: string | null
          updated_at?: string
        }
        Update: {
          city?: string
          created_at?: string
          error?: string | null
          fallback_data_date?: string | null
          fallback_reason?: string | null
          finished_at?: string | null
          firecrawl_calls?: number
          heartbeat_at?: string | null
          id?: string
          source_counts?: Json | null
          stage?: string | null
          stage_started_at?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["mvs_run_status"]
          triggering_user_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      mvs_providers: {
        Row: {
          ai_overview_snippet: string | null
          ai_overview_source_url: string | null
          category_classified: string | null
          category_excluded_reason: string | null
          category_raw: string | null
          city: string
          confidence: number | null
          created_at: string
          id: string
          name: string
          platform: string
          price_confidence: string | null
          price_derivation_meta: Json | null
          price_derived_from_brand: boolean
          price_max: number | null
          price_min: number | null
          price_needs_review: boolean
          price_original_max: number | null
          price_original_min: number | null
          price_source: string | null
          price_source_quote: string | null
          price_source_url: string | null
          price_unit_raw: string | null
          screenshot_url: string | null
          source_listing_url: string | null
          source_run_id: string | null
          sources: NonNullable<Json>
          tier: Database["public"]["Enums"]["mvs_tier"] | null
          updated_at: string
          url: string | null
          verification_notes: string | null
          verification_status: string | null
          verified_at: string | null
          verified_by: string | null
          website_url: string | null
        }
        ComputedFields: never
        Insert: {
          ai_overview_snippet?: string | null
          ai_overview_source_url?: string | null
          category_classified?: string | null
          category_excluded_reason?: string | null
          category_raw?: string | null
          city: string
          confidence?: number | null
          created_at?: string
          id?: string
          name: string
          platform: string
          price_confidence?: string | null
          price_derivation_meta?: Json | null
          price_derived_from_brand?: boolean
          price_max?: number | null
          price_min?: number | null
          price_needs_review?: boolean
          price_original_max?: number | null
          price_original_min?: number | null
          price_source?: string | null
          price_source_quote?: string | null
          price_source_url?: string | null
          price_unit_raw?: string | null
          screenshot_url?: string | null
          source_listing_url?: string | null
          source_run_id?: string | null
          sources?: NonNullable<Json>
          tier?: Database["public"]["Enums"]["mvs_tier"] | null
          updated_at?: string
          url?: string | null
          verification_notes?: string | null
          verification_status?: string | null
          verified_at?: string | null
          verified_by?: string | null
          website_url?: string | null
        }
        Update: {
          ai_overview_snippet?: string | null
          ai_overview_source_url?: string | null
          category_classified?: string | null
          category_excluded_reason?: string | null
          category_raw?: string | null
          city?: string
          confidence?: number | null
          created_at?: string
          id?: string
          name?: string
          platform?: string
          price_confidence?: string | null
          price_derivation_meta?: Json | null
          price_derived_from_brand?: boolean
          price_max?: number | null
          price_min?: number | null
          price_needs_review?: boolean
          price_original_max?: number | null
          price_original_min?: number | null
          price_source?: string | null
          price_source_quote?: string | null
          price_source_url?: string | null
          price_unit_raw?: string | null
          screenshot_url?: string | null
          source_listing_url?: string | null
          source_run_id?: string | null
          sources?: NonNullable<Json>
          tier?: Database["public"]["Enums"]["mvs_tier"] | null
          updated_at?: string
          url?: string | null
          verification_notes?: string | null
          verification_status?: string | null
          verified_at?: string | null
          verified_by?: string | null
          website_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mvs_providers_source_run_id_fkey"
            columns: ["source_run_id"]
            isOneToOne: false
            referencedRelation: "mvs_pipeline_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      mvs_qa_queue: {
        Row: {
          confidence: number | null
          created_at: string
          diagnostics: Json | null
          entity_id: string
          entity_type: Database["public"]["Enums"]["mvs_qa_entity"]
          id: string
          reason: string
          resolved_at: string | null
          resolved_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at?: string
          diagnostics?: Json | null
          entity_id: string
          entity_type: Database["public"]["Enums"]["mvs_qa_entity"]
          id?: string
          reason: string
          resolved_at?: string | null
          resolved_by?: string | null
          updated_at?: string
        }
        Update: {
          confidence?: number | null
          created_at?: string
          diagnostics?: Json | null
          entity_id?: string
          entity_type?: Database["public"]["Enums"]["mvs_qa_entity"]
          id?: string
          reason?: string
          resolved_at?: string | null
          resolved_by?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      mvs_shortlist_cities: {
        Row: {
          added_at: string
          added_by: string | null
          city: string
          id: string
          state: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          added_by?: string | null
          city: string
          id?: string
          state: string
        }
        Update: {
          added_at?: string
          added_by?: string | null
          city?: string
          id?: string
          state?: string
        }
        Relationships: []
      }
      mvs_tier_snapshots: {
        Row: {
          budget_count: number
          city: string
          created_at: string
          id: string
          mid_count: number
          premium_count: number
          total_priced: number
          trigger_source: string | null
        }
        ComputedFields: never
        Insert: {
          budget_count?: number
          city: string
          created_at?: string
          id?: string
          mid_count?: number
          premium_count?: number
          total_priced?: number
          trigger_source?: string | null
        }
        Update: {
          budget_count?: number
          city?: string
          created_at?: string
          id?: string
          mid_count?: number
          premium_count?: number
          total_priced?: number
          trigger_source?: string | null
        }
        Relationships: []
      }
      mvs_weeks: {
        Row: {
          confidence: number | null
          created_at: string
          id: string
          provider_id: string
          screenshot_url: string | null
          source_run_id: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["mvs_week_status"]
          status_evidence: string | null
          updated_at: string
          week_end: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          confidence?: number | null
          created_at?: string
          id?: string
          provider_id: string
          screenshot_url?: string | null
          source_run_id?: string | null
          source_url?: string | null
          status?: Database["public"]["Enums"]["mvs_week_status"]
          status_evidence?: string | null
          updated_at?: string
          week_end: string
          week_start: string
        }
        Update: {
          confidence?: number | null
          created_at?: string
          id?: string
          provider_id?: string
          screenshot_url?: string | null
          source_run_id?: string | null
          source_url?: string | null
          status?: Database["public"]["Enums"]["mvs_week_status"]
          status_evidence?: string | null
          updated_at?: string
          week_end?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "mvs_weeks_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "mvs_providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mvs_weeks_source_run_id_fkey"
            columns: ["source_run_id"]
            isOneToOne: false
            referencedRelation: "mvs_pipeline_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          kind: string
          link: string | null
          message: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          link?: string | null
          message?: string | null
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          link?: string | null
          message?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      onboarding_records: {
        Row: {
          candidate_id: string | null
          city: string
          created_at: string
          current_step_index: number
          franchisee_name: string
          id: string
          state: string
          status: string
          total_steps: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          candidate_id?: string | null
          city?: string
          created_at?: string
          current_step_index?: number
          franchisee_name: string
          id?: string
          state?: string
          status?: string
          total_steps?: number
          updated_at?: string
        }
        Update: {
          candidate_id?: string | null
          city?: string
          created_at?: string
          current_step_index?: number
          franchisee_name?: string
          id?: string
          state?: string
          status?: string
          total_steps?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_records_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      onboarding_steps: {
        Row: {
          completed_at: string | null
          created_at: string
          description: string | null
          id: string
          is_completed: boolean
          onboarding_id: string
          step_index: number
          title: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_completed?: boolean
          onboarding_id: string
          step_index: number
          title: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_completed?: boolean
          onboarding_id?: string
          step_index?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_steps_onboarding_id_fkey"
            columns: ["onboarding_id"]
            isOneToOne: false
            referencedRelation: "onboarding_records"
            referencedColumns: ["id"]
          },
        ]
      }
      outreach_queue: {
        Row: {
          added_at: string
          added_by: string | null
          campaign_id: string | null
          id: string
          last_error: string | null
          notes: string | null
          pushed_at: string | null
          smartlead_lead_id: string | null
          snoozed_until: string | null
          state: string
          teacher_prospect_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          added_by?: string | null
          campaign_id?: string | null
          id?: string
          last_error?: string | null
          notes?: string | null
          pushed_at?: string | null
          smartlead_lead_id?: string | null
          snoozed_until?: string | null
          state?: string
          teacher_prospect_id: string
          updated_at?: string
        }
        Update: {
          added_at?: string
          added_by?: string | null
          campaign_id?: string | null
          id?: string
          last_error?: string | null
          notes?: string | null
          pushed_at?: string | null
          smartlead_lead_id?: string | null
          snoozed_until?: string | null
          state?: string
          teacher_prospect_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "outreach_queue_teacher_prospect_id_fkey"
            columns: ["teacher_prospect_id"]
            isOneToOne: false
            referencedRelation: "teacher_prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      portal_notice_dispatches: {
        Row: {
          candidate_id: string
          created_at: string
          delivered_at: string | null
          dispatch_token: string
          id: string
          notice_key: string
          payload: NonNullable<Json>
          request_id: number | null
        }
        ComputedFields: never
        Insert: {
          candidate_id: string
          created_at?: string
          delivered_at?: string | null
          dispatch_token?: string
          id?: string
          notice_key: string
          payload: NonNullable<Json>
          request_id?: number | null
        }
        Update: {
          candidate_id?: string
          created_at?: string
          delivered_at?: string | null
          dispatch_token?: string
          id?: string
          notice_key?: string
          payload?: NonNullable<Json>
          request_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "portal_notice_dispatches_candidate_id_fkey"
            columns: ["candidate_id"]
            isOneToOne: false
            referencedRelation: "candidates"
            referencedColumns: ["id"]
          },
        ]
      }
      portal_step_files: {
        Row: {
          bucket_path: string
          created_at: string
          deleted_at: string | null
          fdd_issuance_date: string | null
          file_name: string
          file_sha256: string | null
          id: string
          is_fdd: boolean
          mime_type: string | null
          size_bytes: number | null
          step_num: number
          title: string
          uploaded_by: string | null
          uploaded_by_email: string | null
        }
        ComputedFields: never
        Insert: {
          bucket_path: string
          created_at?: string
          deleted_at?: string | null
          fdd_issuance_date?: string | null
          file_name: string
          file_sha256?: string | null
          id?: string
          is_fdd?: boolean
          mime_type?: string | null
          size_bytes?: number | null
          step_num: number
          title: string
          uploaded_by?: string | null
          uploaded_by_email?: string | null
        }
        Update: {
          bucket_path?: string
          created_at?: string
          deleted_at?: string | null
          fdd_issuance_date?: string | null
          file_name?: string
          file_sha256?: string | null
          id?: string
          is_fdd?: boolean
          mime_type?: string | null
          size_bytes?: number | null
          step_num?: number
          title?: string
          uploaded_by?: string | null
          uploaded_by_email?: string | null
        }
        Relationships: []
      }
      private_elementary_count_backup: {
        Row: {
          city_id: string
          old_value: number | null
          snapshot_at: string
        }
        ComputedFields: never
        Insert: {
          city_id: string
          old_value?: number | null
          snapshot_at?: string
        }
        Update: {
          city_id?: string
          old_value?: number | null
          snapshot_at?: string
        }
        Relationships: []
      }
      private_elementary_seed_runs: {
        Row: {
          batch_id: string
          city_id: string | null
          city_name: string | null
          count: number | null
          created_at: string
          error: string | null
          id: string
          matched_by: string | null
          state_abbr: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          city_id?: string | null
          city_name?: string | null
          count?: number | null
          created_at?: string
          error?: string | null
          id?: string
          matched_by?: string | null
          state_abbr?: string | null
          status: string
        }
        Update: {
          batch_id?: string
          city_id?: string | null
          city_name?: string | null
          count?: number | null
          created_at?: string
          error?: string | null
          id?: string
          matched_by?: string | null
          state_abbr?: string | null
          status?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string | null
          id: string
          sas_hidden_ids: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          sas_hidden_ids?: string[]
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          sas_hidden_ids?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      prospects_staging: {
        Row: {
          batch_id: string
          city: string | null
          company: string | null
          created_at: string
          email: string | null
          first_name: string | null
          id: string
          last_name: string | null
          qa_status: string
          rejection_reason: string | null
          segment: string | null
          source: string | null
          state: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          city?: string | null
          company?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          qa_status?: string
          rejection_reason?: string | null
          segment?: string | null
          source?: string | null
          state?: string | null
        }
        Update: {
          batch_id?: string
          city?: string | null
          company?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          qa_status?: string
          rejection_reason?: string | null
          segment?: string | null
          source?: string | null
          state?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "prospects_staging_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "teacher_import_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      public_school_aliases: {
        Row: {
          city_name: string
          created_at: string
          district_name: string | null
          id: string
          nces_id: string | null
          notes: string | null
          school_name: string
          source: string
          state_abbr: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city_name: string
          created_at?: string
          district_name?: string | null
          id?: string
          nces_id?: string | null
          notes?: string | null
          school_name: string
          source?: string
          state_abbr: string
          updated_at?: string
        }
        Update: {
          city_name?: string
          created_at?: string
          district_name?: string | null
          id?: string
          nces_id?: string | null
          notes?: string | null
          school_name?: string
          source?: string
          state_abbr?: string
          updated_at?: string
        }
        Relationships: []
      }
      public_schools: {
        Row: {
          city_name: string | null
          created_at: string
          district_name: string | null
          district_nces_id: string | null
          enrollment: number | null
          highest_grade_offered: string | null
          is_charter: boolean | null
          is_elementary_serving: boolean | null
          is_magnet: boolean | null
          latitude: number | null
          longitude: number | null
          lowest_grade_offered: string | null
          nces_id: string
          nces_last_updated: string | null
          nces_year: number | null
          phone: string | null
          raw: Json | null
          school_level: string | null
          school_name: string
          school_status: string | null
          school_type: string | null
          state_abbr: string | null
          street_address: string | null
          teachers_fte: number | null
          updated_at: string
          us_cities_scored_id: string | null
          zip: string | null
        }
        ComputedFields: never
        Insert: {
          city_name?: string | null
          created_at?: string
          district_name?: string | null
          district_nces_id?: string | null
          enrollment?: number | null
          highest_grade_offered?: string | null
          is_charter?: boolean | null
          is_elementary_serving?: never
          is_magnet?: boolean | null
          latitude?: number | null
          longitude?: number | null
          lowest_grade_offered?: string | null
          nces_id: string
          nces_last_updated?: string | null
          nces_year?: number | null
          phone?: string | null
          raw?: Json | null
          school_level?: string | null
          school_name: string
          school_status?: string | null
          school_type?: string | null
          state_abbr?: string | null
          street_address?: string | null
          teachers_fte?: number | null
          updated_at?: string
          us_cities_scored_id?: string | null
          zip?: string | null
        }
        Update: {
          city_name?: string | null
          created_at?: string
          district_name?: string | null
          district_nces_id?: string | null
          enrollment?: number | null
          highest_grade_offered?: string | null
          is_charter?: boolean | null
          is_elementary_serving?: never
          is_magnet?: boolean | null
          latitude?: number | null
          longitude?: number | null
          lowest_grade_offered?: string | null
          nces_id?: string
          nces_last_updated?: string | null
          nces_year?: number | null
          phone?: string | null
          raw?: Json | null
          school_level?: string | null
          school_name?: string
          school_status?: string | null
          school_type?: string | null
          state_abbr?: string | null
          street_address?: string | null
          teachers_fte?: number | null
          updated_at?: string
          us_cities_scored_id?: string | null
          zip?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "public_schools_us_cities_scored_id_fkey"
            columns: ["us_cities_scored_id"]
            isOneToOne: false
            referencedRelation: "us_cities_scored"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_searches: {
        Row: {
          created_at: string
          id: string
          master_weights: NonNullable<Json>
          name: string
          sub_weights: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          master_weights: NonNullable<Json>
          name: string
          sub_weights?: NonNullable<Json>
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          master_weights?: NonNullable<Json>
          name?: string
          sub_weights?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      scoring_config: {
        Row: {
          created_at: string
          id: string
          master_weights: NonNullable<Json>
          preset_name: string
          singleton: boolean | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          master_weights: NonNullable<Json>
          preset_name?: string
          singleton?: boolean | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          master_weights?: NonNullable<Json>
          preset_name?: string
          singleton?: boolean | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      sequence_variants: {
        Row: {
          body: string | null
          campaign_cache_id: string
          created_at: string
          delay_days: number | null
          id: string
          step_number: number
          subject: string | null
          variant_label: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          campaign_cache_id: string
          created_at?: string
          delay_days?: number | null
          id?: string
          step_number: number
          subject?: string | null
          variant_label: string
        }
        Update: {
          body?: string | null
          campaign_cache_id?: string
          created_at?: string
          delay_days?: number | null
          id?: string
          step_number?: number
          subject?: string | null
          variant_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "sequence_variants_campaign_cache_id_fkey"
            columns: ["campaign_cache_id"]
            isOneToOne: false
            referencedRelation: "campaign_cache"
            referencedColumns: ["id"]
          },
        ]
      }
      site_analyses: {
        Row: {
          accessibility_score: number | null
          address: string
          affluence_score: number | null
          created_at: string
          ecosystem_score: number | null
          engine_version: string
          enrollment: number | null
          error: string | null
          family_density_score: number | null
          grade_band: string | null
          id: string
          inputs: NonNullable<Json>
          inputs_hash: string | null
          latitude: number | null
          longitude: number | null
          sas_score: number | null
          school_name: string | null
          school_profile_score: number | null
          school_type: string | null
          signals: NonNullable<Json>
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accessibility_score?: number | null
          address: string
          affluence_score?: number | null
          created_at?: string
          ecosystem_score?: number | null
          engine_version?: string
          enrollment?: number | null
          error?: string | null
          family_density_score?: number | null
          grade_band?: string | null
          id?: string
          inputs?: NonNullable<Json>
          inputs_hash?: string | null
          latitude?: number | null
          longitude?: number | null
          sas_score?: number | null
          school_name?: string | null
          school_profile_score?: number | null
          school_type?: string | null
          signals?: NonNullable<Json>
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          accessibility_score?: number | null
          address?: string
          affluence_score?: number | null
          created_at?: string
          ecosystem_score?: number | null
          engine_version?: string
          enrollment?: number | null
          error?: string | null
          family_density_score?: number | null
          grade_band?: string | null
          id?: string
          inputs?: NonNullable<Json>
          inputs_hash?: string | null
          latitude?: number | null
          longitude?: number | null
          sas_score?: number | null
          school_name?: string | null
          school_profile_score?: number | null
          school_type?: string | null
          signals?: NonNullable<Json>
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      site_analysis_acs_cache: {
        Row: {
          children_5_12: number | null
          created_at: string
          expires_at: string
          families_with_kids_5_12: number | null
          hh_above_200k: number | null
          id: string
          median_hhi: number | null
          minutes: number
          pct_dual_income: number | null
          pct_hh_above_150k: number | null
          pct_hh_above_200k: number | null
          polygon_hash: string
          raw: NonNullable<Json>
          total_population: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          children_5_12?: number | null
          created_at?: string
          expires_at?: string
          families_with_kids_5_12?: number | null
          hh_above_200k?: number | null
          id?: string
          median_hhi?: number | null
          minutes: number
          pct_dual_income?: number | null
          pct_hh_above_150k?: number | null
          pct_hh_above_200k?: number | null
          polygon_hash: string
          raw?: NonNullable<Json>
          total_population?: number | null
          updated_at?: string
        }
        Update: {
          children_5_12?: number | null
          created_at?: string
          expires_at?: string
          families_with_kids_5_12?: number | null
          hh_above_200k?: number | null
          id?: string
          median_hhi?: number | null
          minutes?: number
          pct_dual_income?: number | null
          pct_hh_above_150k?: number | null
          pct_hh_above_200k?: number | null
          polygon_hash?: string
          raw?: NonNullable<Json>
          total_population?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      site_analysis_decisions: {
        Row: {
          address: string
          created_at: string
          decided_at: string | null
          id: string
          is_winner: boolean
          notes: string
          school_name: string
          updated_at: string
          user_id: string
          verdict: string
        }
        ComputedFields: never
        Insert: {
          address: string
          created_at?: string
          decided_at?: string | null
          id?: string
          is_winner?: boolean
          notes?: string
          school_name?: string
          updated_at?: string
          user_id: string
          verdict?: string
        }
        Update: {
          address?: string
          created_at?: string
          decided_at?: string | null
          id?: string
          is_winner?: boolean
          notes?: string
          school_name?: string
          updated_at?: string
          user_id?: string
          verdict?: string
        }
        Relationships: []
      }
      site_analysis_ecosystem_cache: {
        Row: {
          cache_key: string
          created_at: string
          elementary_count: number | null
          highway_distance_mi: number | null
          id: string
          latitude: number
          longitude: number
          nearby_student_pop: number | null
          pop_reachable_15min: number | null
          private_count: number | null
          radius_minutes: number
          raw: NonNullable<Json>
          road_distance_mi: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          created_at?: string
          elementary_count?: number | null
          highway_distance_mi?: number | null
          id?: string
          latitude: number
          longitude: number
          nearby_student_pop?: number | null
          pop_reachable_15min?: number | null
          private_count?: number | null
          radius_minutes: number
          raw?: NonNullable<Json>
          road_distance_mi?: number | null
          updated_at?: string
        }
        Update: {
          cache_key?: string
          created_at?: string
          elementary_count?: number | null
          highway_distance_mi?: number | null
          id?: string
          latitude?: number
          longitude?: number
          nearby_student_pop?: number | null
          pop_reachable_15min?: number | null
          private_count?: number | null
          radius_minutes?: number
          raw?: NonNullable<Json>
          road_distance_mi?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      site_analysis_isochrones: {
        Row: {
          analysis_id: string
          created_at: string
          geojson: NonNullable<Json>
          id: string
          minutes: number
          provider: string
        }
        ComputedFields: never
        Insert: {
          analysis_id: string
          created_at?: string
          geojson: NonNullable<Json>
          id?: string
          minutes: number
          provider?: string
        }
        Update: {
          analysis_id?: string
          created_at?: string
          geojson?: NonNullable<Json>
          id?: string
          minutes?: number
          provider?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_analysis_isochrones_analysis_id_fkey"
            columns: ["analysis_id"]
            isOneToOne: false
            referencedRelation: "site_analyses"
            referencedColumns: ["id"]
          },
        ]
      }
      site_saved_sites: {
        Row: {
          address: string | null
          created_at: string
          enrollment: number | null
          grade_band: string | null
          id: string
          inputs_json: NonNullable<Json>
          lat: number | null
          lng: number | null
          site_name: string
          site_type: string | null
          snapshot_json: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          enrollment?: number | null
          grade_band?: string | null
          id?: string
          inputs_json?: NonNullable<Json>
          lat?: number | null
          lng?: number | null
          site_name: string
          site_type?: string | null
          snapshot_json?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          created_at?: string
          enrollment?: number | null
          grade_band?: string | null
          id?: string
          inputs_json?: NonNullable<Json>
          lat?: number | null
          lng?: number | null
          site_name?: string
          site_type?: string | null
          snapshot_json?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      smartlead_events: {
        Row: {
          campaign_id: string | null
          event_type: string
          id: string
          lead_email: string | null
          lead_id: string | null
          payload: Json | null
          received_at: string
          referral_contact: string | null
          reply_intent: string | null
          reply_intent_confidence: number | null
          reply_intent_overridden_at: string | null
          reply_intent_overridden_by: string | null
          reply_intent_reason: string | null
          reply_message: string | null
          reply_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          event_type: string
          id?: string
          lead_email?: string | null
          lead_id?: string | null
          payload?: Json | null
          received_at?: string
          referral_contact?: string | null
          reply_intent?: string | null
          reply_intent_confidence?: number | null
          reply_intent_overridden_at?: string | null
          reply_intent_overridden_by?: string | null
          reply_intent_reason?: string | null
          reply_message?: string | null
          reply_message_id?: string | null
        }
        Update: {
          campaign_id?: string | null
          event_type?: string
          id?: string
          lead_email?: string | null
          lead_id?: string | null
          payload?: Json | null
          received_at?: string
          referral_contact?: string | null
          reply_intent?: string | null
          reply_intent_confidence?: number | null
          reply_intent_overridden_at?: string | null
          reply_intent_overridden_by?: string | null
          reply_intent_reason?: string | null
          reply_message?: string | null
          reply_message_id?: string | null
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      teacher_evidence: {
        Row: {
          confidence: string | null
          created_at: string
          evidence_class: string
          id: string
          import_batch_id: string | null
          match_basis: string | null
          signal_type: string | null
          source_label: string | null
          source_url: string | null
          summary: string | null
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          confidence?: string | null
          created_at?: string
          evidence_class: string
          id?: string
          import_batch_id?: string | null
          match_basis?: string | null
          signal_type?: string | null
          source_label?: string | null
          source_url?: string | null
          summary?: string | null
          teacher_id: string
        }
        Update: {
          confidence?: string | null
          created_at?: string
          evidence_class?: string
          id?: string
          import_batch_id?: string | null
          match_basis?: string | null
          signal_type?: string | null
          source_label?: string | null
          source_url?: string | null
          summary?: string | null
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_evidence_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "teacher_prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_import_batches: {
        Row: {
          approved_count: number
          batch_name: string
          campaign_id: string | null
          city: string | null
          column_mapping: Json | null
          created_at: string
          dedupe_stats: Json | null
          destination: string
          id: string
          record_count: number
          segment: string | null
          source: string | null
          state: string | null
          status: string
          unmapped_columns: string[] | null
        }
        ComputedFields: never
        Insert: {
          approved_count?: number
          batch_name: string
          campaign_id?: string | null
          city?: string | null
          column_mapping?: Json | null
          created_at?: string
          dedupe_stats?: Json | null
          destination?: string
          id?: string
          record_count?: number
          segment?: string | null
          source?: string | null
          state?: string | null
          status?: string
          unmapped_columns?: string[] | null
        }
        Update: {
          approved_count?: number
          batch_name?: string
          campaign_id?: string | null
          city?: string | null
          column_mapping?: Json | null
          created_at?: string
          dedupe_stats?: Json | null
          destination?: string
          id?: string
          record_count?: number
          segment?: string | null
          source?: string | null
          state?: string | null
          status?: string
          unmapped_columns?: string[] | null
        }
        Relationships: []
      }
      teacher_prospects: {
        Row: {
          apify_run_id: string | null
          city: string
          created_at: string
          dedupe_key: string | null
          district: string | null
          donorschoose_id: string | null
          email: string | null
          enrichment_cost_cents: number | null
          enrichment_provider: string | null
          enrichment_source: string | null
          experience_years: number | null
          first_name: string | null
          fit_score: number | null
          grade: string | null
          id: string
          import_batch_id: string | null
          last_enriched_at: string | null
          last_name: string | null
          last_pushed_at: string | null
          linkedin_url: string | null
          mailing_city: string | null
          mailing_state: string | null
          mailing_street: string | null
          mailing_zip: string | null
          manus_dedupe_key: string | null
          name: string | null
          needs_email_enrichment: boolean
          notes: string | null
          other_email: string | null
          outreach_status_source: string | null
          phone: string | null
          raw: Json | null
          record_added_at: string | null
          school: string | null
          school_nces_id: string | null
          secondary_signal_confidence: string | null
          secondary_signal_count: number
          secondary_signal_match_basis: string | null
          segment: string | null
          state: string
          status: string
          subject: string | null
          tags: string[]
          teacher_type: string | null
          updated_at: string
          us_cities_scored_id: string | null
          verification_status: string | null
          verified_creator_signal_count: number
          verified_enrichment_fact_count: number
          verified_enrichment_signal_types: string[] | null
        }
        ComputedFields: never
        Insert: {
          apify_run_id?: string | null
          city: string
          created_at?: string
          dedupe_key?: never
          district?: string | null
          donorschoose_id?: string | null
          email?: string | null
          enrichment_cost_cents?: number | null
          enrichment_provider?: string | null
          enrichment_source?: string | null
          experience_years?: number | null
          first_name?: string | null
          fit_score?: number | null
          grade?: string | null
          id?: string
          import_batch_id?: string | null
          last_enriched_at?: string | null
          last_name?: string | null
          last_pushed_at?: string | null
          linkedin_url?: string | null
          mailing_city?: string | null
          mailing_state?: string | null
          mailing_street?: string | null
          mailing_zip?: string | null
          manus_dedupe_key?: string | null
          name?: string | null
          needs_email_enrichment?: boolean
          notes?: string | null
          other_email?: string | null
          outreach_status_source?: string | null
          phone?: string | null
          raw?: Json | null
          record_added_at?: string | null
          school?: string | null
          school_nces_id?: string | null
          secondary_signal_confidence?: string | null
          secondary_signal_count?: number
          secondary_signal_match_basis?: string | null
          segment?: string | null
          state: string
          status?: string
          subject?: string | null
          tags?: string[]
          teacher_type?: string | null
          updated_at?: string
          us_cities_scored_id?: string | null
          verification_status?: string | null
          verified_creator_signal_count?: number
          verified_enrichment_fact_count?: number
          verified_enrichment_signal_types?: string[] | null
        }
        Update: {
          apify_run_id?: string | null
          city?: string
          created_at?: string
          dedupe_key?: never
          district?: string | null
          donorschoose_id?: string | null
          email?: string | null
          enrichment_cost_cents?: number | null
          enrichment_provider?: string | null
          enrichment_source?: string | null
          experience_years?: number | null
          first_name?: string | null
          fit_score?: number | null
          grade?: string | null
          id?: string
          import_batch_id?: string | null
          last_enriched_at?: string | null
          last_name?: string | null
          last_pushed_at?: string | null
          linkedin_url?: string | null
          mailing_city?: string | null
          mailing_state?: string | null
          mailing_street?: string | null
          mailing_zip?: string | null
          manus_dedupe_key?: string | null
          name?: string | null
          needs_email_enrichment?: boolean
          notes?: string | null
          other_email?: string | null
          outreach_status_source?: string | null
          phone?: string | null
          raw?: Json | null
          record_added_at?: string | null
          school?: string | null
          school_nces_id?: string | null
          secondary_signal_confidence?: string | null
          secondary_signal_count?: number
          secondary_signal_match_basis?: string | null
          segment?: string | null
          state?: string
          status?: string
          subject?: string | null
          tags?: string[]
          teacher_type?: string | null
          updated_at?: string
          us_cities_scored_id?: string | null
          verification_status?: string | null
          verified_creator_signal_count?: number
          verified_enrichment_fact_count?: number
          verified_enrichment_signal_types?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "teacher_prospects_import_batch_id_fkey"
            columns: ["import_batch_id"]
            isOneToOne: false
            referencedRelation: "teacher_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_prospects_school_nces_id_fkey"
            columns: ["school_nces_id"]
            isOneToOne: false
            referencedRelation: "public_schools"
            referencedColumns: ["nces_id"]
          },
          {
            foreignKeyName: "teacher_prospects_us_cities_scored_id_fkey"
            columns: ["us_cities_scored_id"]
            isOneToOne: false
            referencedRelation: "us_cities_scored"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_saved_lists: {
        Row: {
          created_at: string
          filters: NonNullable<Json>
          id: string
          name: string
          notes: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filters?: NonNullable<Json>
          id?: string
          name: string
          notes?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          filters?: NonNullable<Json>
          id?: string
          name?: string
          notes?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      urban_institute_seed_runs: {
        Row: {
          batch_id: string
          ccd_count: number | null
          created_at: string
          error: string | null
          finished_at: string | null
          id: string
          pss_count: number | null
          started_at: string | null
          state_abbr: string
          state_fips: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          ccd_count?: number | null
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          pss_count?: number | null
          started_at?: string | null
          state_abbr: string
          state_fips: string
          status?: string
          updated_at?: string
        }
        Update: {
          batch_id?: string
          ccd_count?: number | null
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          pss_count?: number | null
          started_at?: string | null
          state_abbr?: string
          state_fips?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      urban_institute_state_cache: {
        Row: {
          created_at: string
          expires_at: string
          fetched_at: string
          id: string
          school_count: number
          schools: NonNullable<Json>
          source: string
          state_fips: string
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          fetched_at?: string
          id?: string
          school_count?: number
          schools?: NonNullable<Json>
          source: string
          state_fips: string
          updated_at?: string
          year: number
        }
        Update: {
          created_at?: string
          expires_at?: string
          fetched_at?: string
          id?: string
          school_count?: number
          schools?: NonNullable<Json>
          source?: string
          state_fips?: string
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      us_cities_geo: {
        Row: {
          city: string
          city_ascii: string
          county_name: string | null
          density: number | null
          id: number
          lat: number
          lng: number
          population: number | null
          state_id: string
          state_name: string
        }
        ComputedFields: never
        Insert: {
          city: string
          city_ascii: string
          county_name?: string | null
          density?: number | null
          id?: number
          lat: number
          lng: number
          population?: number | null
          state_id: string
          state_name: string
        }
        Update: {
          city?: string
          city_ascii?: string
          county_name?: string | null
          density?: number | null
          id?: number
          lat?: number
          lng?: number
          population?: number | null
          state_id?: string
          state_name?: string
        }
        Relationships: []
      }
      us_cities_scored: {
        Row: {
          affluent_families_count: number | null
          affluent_families_effective_threshold: number | null
          affluent_families_share: number | null
          affluent_families_snapped_bracket: number | null
          apify_last_updated: string | null
          avg_elementary_teacher_salary_usd: number | null
          avg_peak_summer_temperature: number | null
          bea_last_updated: string | null
          bls_last_updated: string | null
          census_last_updated: string | null
          census_population_2020: number | null
          charter_elementary_count: number | null
          children_5_12: number | null
          city_name: string
          col_salary_index: number | null
          college_degree_pct: number | null
          composite_score_default: number | null
          cost_of_living_index: number | null
          county_name: string | null
          created_at: string
          csi_brand_detail: Json | null
          csi_confidence: number | null
          csi_demand_adjusted_market: number | null
          csi_last_updated: string | null
          csi_local_provider_estimate: number | null
          csi_national_brand_count_weighted: number | null
          csi_raw_supply: number | null
          csi_saturation_category: string | null
          csi_score: number | null
          days_above_90f: number | null
          dual_working_families_pct: number | null
          firecrawl_last_updated: string | null
          fred_last_updated: string | null
          general_brand_locations: number | null
          greatschools_last_updated: string | null
          id: string
          is_registration_state: boolean
          labor_force_participation: number | null
          latitude: number | null
          longitude: number | null
          median_household_income: number | null
          metro_area: string | null
          metro_counties: string[] | null
          mvs_grade: string | null
          mvs_score: number | null
          nces_last_updated: string | null
          notes: string | null
          pct_rank_private_elem: number | null
          pct_rank_teacher_fte: number | null
          place_type: string | null
          population: number | null
          population_density: number | null
          private_charter_share_pct: number | null
          private_elementary_count: number | null
          provider_count: number | null
          public_elementary_count: number | null
          public_elementary_enrollment: number | null
          public_elementary_teacher_count: number | null
          public_school_count: number | null
          public_school_enrollment: number | null
          refresh_count: number
          regional_median_income: number | null
          school_district_count: number | null
          score_csi: number | null
          score_demand: number | null
          score_tam_teachers: number | null
          scored_at: string | null
          seed_run_id: string | null
          state_abbr: string
          state_name: string
          stem_brand_locations: number | null
          stem_job_concentration: number | null
          summer_precip_days: number | null
          summer_weather_index: number | null
          updated_at: string
          weather_last_updated: string | null
        }
        ComputedFields: never
        Insert: {
          affluent_families_count?: number | null
          affluent_families_effective_threshold?: number | null
          affluent_families_share?: number | null
          affluent_families_snapped_bracket?: number | null
          apify_last_updated?: string | null
          avg_elementary_teacher_salary_usd?: number | null
          avg_peak_summer_temperature?: number | null
          bea_last_updated?: string | null
          bls_last_updated?: string | null
          census_last_updated?: string | null
          census_population_2020?: number | null
          charter_elementary_count?: number | null
          children_5_12?: number | null
          city_name: string
          col_salary_index?: number | null
          college_degree_pct?: number | null
          composite_score_default?: number | null
          cost_of_living_index?: number | null
          county_name?: string | null
          created_at?: string
          csi_brand_detail?: Json | null
          csi_confidence?: number | null
          csi_demand_adjusted_market?: number | null
          csi_last_updated?: string | null
          csi_local_provider_estimate?: number | null
          csi_national_brand_count_weighted?: number | null
          csi_raw_supply?: number | null
          csi_saturation_category?: string | null
          csi_score?: number | null
          days_above_90f?: number | null
          dual_working_families_pct?: number | null
          firecrawl_last_updated?: string | null
          fred_last_updated?: string | null
          general_brand_locations?: number | null
          greatschools_last_updated?: string | null
          id?: string
          is_registration_state?: boolean
          labor_force_participation?: number | null
          latitude?: number | null
          longitude?: number | null
          median_household_income?: number | null
          metro_area?: string | null
          metro_counties?: string[] | null
          mvs_grade?: string | null
          mvs_score?: number | null
          nces_last_updated?: string | null
          notes?: string | null
          pct_rank_private_elem?: number | null
          pct_rank_teacher_fte?: number | null
          place_type?: string | null
          population?: number | null
          population_density?: number | null
          private_charter_share_pct?: number | null
          private_elementary_count?: number | null
          provider_count?: number | null
          public_elementary_count?: number | null
          public_elementary_enrollment?: number | null
          public_elementary_teacher_count?: number | null
          public_school_count?: number | null
          public_school_enrollment?: number | null
          refresh_count?: number
          regional_median_income?: number | null
          school_district_count?: number | null
          score_csi?: number | null
          score_demand?: number | null
          score_tam_teachers?: number | null
          scored_at?: string | null
          seed_run_id?: string | null
          state_abbr: string
          state_name: string
          stem_brand_locations?: number | null
          stem_job_concentration?: number | null
          summer_precip_days?: number | null
          summer_weather_index?: number | null
          updated_at?: string
          weather_last_updated?: string | null
        }
        Update: {
          affluent_families_count?: number | null
          affluent_families_effective_threshold?: number | null
          affluent_families_share?: number | null
          affluent_families_snapped_bracket?: number | null
          apify_last_updated?: string | null
          avg_elementary_teacher_salary_usd?: number | null
          avg_peak_summer_temperature?: number | null
          bea_last_updated?: string | null
          bls_last_updated?: string | null
          census_last_updated?: string | null
          census_population_2020?: number | null
          charter_elementary_count?: number | null
          children_5_12?: number | null
          city_name?: string
          col_salary_index?: number | null
          college_degree_pct?: number | null
          composite_score_default?: number | null
          cost_of_living_index?: number | null
          county_name?: string | null
          created_at?: string
          csi_brand_detail?: Json | null
          csi_confidence?: number | null
          csi_demand_adjusted_market?: number | null
          csi_last_updated?: string | null
          csi_local_provider_estimate?: number | null
          csi_national_brand_count_weighted?: number | null
          csi_raw_supply?: number | null
          csi_saturation_category?: string | null
          csi_score?: number | null
          days_above_90f?: number | null
          dual_working_families_pct?: number | null
          firecrawl_last_updated?: string | null
          fred_last_updated?: string | null
          general_brand_locations?: number | null
          greatschools_last_updated?: string | null
          id?: string
          is_registration_state?: boolean
          labor_force_participation?: number | null
          latitude?: number | null
          longitude?: number | null
          median_household_income?: number | null
          metro_area?: string | null
          metro_counties?: string[] | null
          mvs_grade?: string | null
          mvs_score?: number | null
          nces_last_updated?: string | null
          notes?: string | null
          pct_rank_private_elem?: number | null
          pct_rank_teacher_fte?: number | null
          place_type?: string | null
          population?: number | null
          population_density?: number | null
          private_charter_share_pct?: number | null
          private_elementary_count?: number | null
          provider_count?: number | null
          public_elementary_count?: number | null
          public_elementary_enrollment?: number | null
          public_elementary_teacher_count?: number | null
          public_school_count?: number | null
          public_school_enrollment?: number | null
          refresh_count?: number
          regional_median_income?: number | null
          school_district_count?: number | null
          score_csi?: number | null
          score_demand?: number | null
          score_tam_teachers?: number | null
          scored_at?: string | null
          seed_run_id?: string | null
          state_abbr?: string
          state_name?: string
          stem_brand_locations?: number | null
          stem_job_concentration?: number | null
          summer_precip_days?: number | null
          summer_weather_index?: number | null
          updated_at?: string
          weather_last_updated?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "us_cities_scored_seed_run_id_fkey"
            columns: ["seed_run_id"]
            isOneToOne: false
            referencedRelation: "city_seed_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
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
      watchlist_items: {
        Row: {
          city_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          city_id: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Update: {
          city_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apify_breaker_force_close: {
        Args: Record<PropertyKey, never>
        Returns: {
          consecutive_failures: number
          id: boolean
          last_actor: string | null
          last_error: string | null
          next_retry_at: string | null
          opened_at: string | null
          paused_at: string | null
          paused_by: string | null
          paused_by_user: boolean
          state: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "apify_breaker_state"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      apify_breaker_set_paused: {
        Args: { _paused: boolean }
        Returns: {
          consecutive_failures: number
          id: boolean
          last_actor: string | null
          last_error: string | null
          next_retry_at: string | null
          opened_at: string | null
          paused_at: string | null
          paused_by: string | null
          paused_by_user: boolean
          state: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "apify_breaker_state"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      claim_unsub_cron_run: { Args: { _token: string }; Returns: string }
      compute_csi_tiers: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      db_health_history_for: {
        Args: { _days?: number; _domain: string }
        Returns: {
          domain: string
          error: string | null
          id: string
          metric: string
          status: string
          ts: string
          value: Json | null
        }[]
        SetofOptions: {
          from: "*"
          to: "db_health_history"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      db_health_outliers: {
        Args: { _column: string; _n?: number }
        Returns: Json
      }
      db_health_random_city: { Args: Record<PropertyKey, never>; Returns: Json }
      db_health_run_rule: { Args: { _name: string }; Returns: Json }
      db_health_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      enqueue_fdd_email: {
        Args: { _payload: Json; _send_id: string }
        Returns: undefined
      }
      fa_earliest_signing_date: { Args: { _sent: string }; Returns: string }
      fa_finished_copy_status: {
        Args: { _candidate_id: string }
        Returns: {
          delivery_id: string
          earliest_signing_date: string
          file_name: string
          file_sha256: string
          geographic_area: string
          page_count: number
          sent_at: string
          template_id: string
          template_sha256: string
          wait_over: boolean
        }[]
      }
      fa_wait_overridden: { Args: { _candidate_id: string }; Returns: boolean }
      fdd_effective_date: {
        Args: { _received: string; _sent: string }
        Returns: string
      }
      fdd_has_been_sent: { Args: { _candidate_id: string }; Returns: boolean }
      get_top_teacher_cities: {
        Args: { _limit?: number }
        Returns: {
          city: string
          n: number
          state: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      log_fdd_emailed: {
        Args: { _candidate_id: string; _fdd_file_id: string; _sent_at: string }
        Returns: undefined
      }
      match_teachers_to_schools: {
        Args: {
          p_city: string
          p_dry_run?: boolean
          p_state: string
          p_threshold?: number
        }
        Returns: {
          action: string
          best_match_name: string
          best_match_nces_id: string
          similarity: number
          source: string
          teacher_id: string
          teacher_school: string
        }[]
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      mvs_check_tier_regression: {
        Args: { _city: string; _trigger?: string }
        Returns: Json
      }
      mvs_qa_resolve: {
        Args: {
          _new_status: Database["public"]["Enums"]["mvs_week_status"]
          _queue_id: string
        }
        Returns: undefined
      }
      mvs_qa_unresolve: { Args: { _queue_id: string }; Returns: undefined }
      mvs_resume_stuck_b3_runs: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      mvs_sweep_stale_runs: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      portal_candidate_id: { Args: { _user_id: string }; Returns: string }
      portal_current_step: { Args: { _user_id: string }; Returns: number }
      portal_fdd_access: { Args: Record<PropertyKey, never>; Returns: boolean }
      portal_finish_submission: {
        Args: {
          _details: Json
          _expected_answers: Json
          _form_id: string
          _signature: Json
        }
        Returns: string
      }
      portal_form_fdd_version: {
        Args: { _form_key: string }
        Returns: {
          fdd_file_id: string
          issuance_date: string
          source: string
        }[]
      }
      portal_latest_fdd_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      portal_log_fdd_available: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      portal_mark_activated: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      portal_my_agreement_signing: {
        Args: Record<PropertyKey, never>
        Returns: {
          my_status: string
          packet_status: string
        }[]
      }
      portal_my_fdd_version: {
        Args: Record<PropertyKey, never>
        Returns: {
          fdd_file_id: string
          file_name: string
          file_sha256: string
          issuance_date: string
          source: string
        }[]
      }
      portal_my_path: { Args: Record<PropertyKey, never>; Returns: Json }
      portal_my_profile: {
        Args: Record<PropertyKey, never>
        Returns: {
          city: string
          email: string
          first_name: string
          last_name: string
          phone: string
          state: string
          street: string
          zip: string
        }[]
      }
      portal_request_correction: {
        Args: { _form_id: string; _reason: string }
        Returns: string
      }
      queue_portal_call_reminders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      seed_confirmation_checklist: {
        Args: { _candidate_id: string }
        Returns: undefined
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      suppress_portal_step_notice: {
        Args: { _candidate_id: string; _step: number }
        Returns: undefined
      }
      teacher_prospects_cities: {
        Args: Record<PropertyKey, never>
        Returns: {
          city: string
        }[]
      }
      teacher_prospects_search: {
        Args: {
          p_cities?: string[]
          p_exclude_ids?: string[]
          p_limit?: number
          p_offset?: number
          p_search?: string
          p_signal_filter?: string
          p_sort?: string
          p_source_filter?: string
        }
        Returns: Json
      }
      teacher_prospects_stats: {
        Args: {
          p_cities?: string[]
          p_city?: string
          p_search?: string
          p_source_filter?: string
        }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "manager"
      candidate_stage:
        | "new_lead"
        | "initial_qualification"
        | "business_overview"
        | "fdd_review"
        | "immersion"
        | "confirmation"
        | "signing"
        | "disqualified"
      candidate_vote_value: "approve" | "needs_info" | "reject"
      mvs_overlap: "direct" | "adjacent" | "distant"
      mvs_qa_entity: "provider" | "week"
      mvs_run_status:
        | "queued"
        | "running"
        | "done"
        | "failed"
        | "done_stale"
        | "failed_no_data"
      mvs_tier: "premium" | "mid" | "budget" | "community"
      mvs_week_status: "open" | "limited" | "waitlist" | "sold_out" | "unknown"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_role: ["admin", "manager"],
      candidate_stage: [
        "new_lead",
        "initial_qualification",
        "business_overview",
        "fdd_review",
        "immersion",
        "confirmation",
        "signing",
        "disqualified",
      ],
      candidate_vote_value: ["approve", "needs_info", "reject"],
      mvs_overlap: ["direct", "adjacent", "distant"],
      mvs_qa_entity: ["provider", "week"],
      mvs_run_status: [
        "queued",
        "running",
        "done",
        "failed",
        "done_stale",
        "failed_no_data",
      ],
      mvs_tier: ["premium", "mid", "budget", "community"],
      mvs_week_status: ["open", "limited", "waitlist", "sold_out", "unknown"],
    },
  },
} as const

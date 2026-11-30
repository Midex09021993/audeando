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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      chat_messages: {
        Row: {
          avatar_url: string | null
          content: string
          created_at: string
          display_name: string
          id: string
          room_id: string
          user_id: string | null
        }
        Insert: {
          avatar_url?: string | null
          content: string
          created_at?: string
          display_name: string
          id?: string
          room_id: string
          user_id?: string | null
        }
        Update: {
          avatar_url?: string | null
          content?: string
          created_at?: string
          display_name?: string
          id?: string
          room_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      discover_playlist_tracks: {
        Row: {
          added_at: string
          album: string | null
          artist: string
          channel_title: string | null
          duration: number
          genre: string | null
          id: string
          is_official: boolean | null
          liner_notes: string | null
          mood: string | null
          playlist_id: string
          position: number
          thumbnail_url: string | null
          title: string
          year: number | null
          youtube_id: string | null
        }
        Insert: {
          added_at?: string
          album?: string | null
          artist: string
          channel_title?: string | null
          duration?: number
          genre?: string | null
          id?: string
          is_official?: boolean | null
          liner_notes?: string | null
          mood?: string | null
          playlist_id: string
          position?: number
          thumbnail_url?: string | null
          title: string
          year?: number | null
          youtube_id?: string | null
        }
        Update: {
          added_at?: string
          album?: string | null
          artist?: string
          channel_title?: string | null
          duration?: number
          genre?: string | null
          id?: string
          is_official?: boolean | null
          liner_notes?: string | null
          mood?: string | null
          playlist_id?: string
          position?: number
          thumbnail_url?: string | null
          title?: string
          year?: number | null
          youtube_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "discover_playlist_tracks_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "discover_playlists"
            referencedColumns: ["id"]
          },
        ]
      }
      discover_playlists: {
        Row: {
          category: string
          cover_url: string | null
          created_at: string
          description: string | null
          id: string
          last_refreshed_at: string | null
          name: string
          room_id: string | null
          tag: string
          track_count: number | null
        }
        Insert: {
          category: string
          cover_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          last_refreshed_at?: string | null
          name: string
          room_id?: string | null
          tag: string
          track_count?: number | null
        }
        Update: {
          category?: string
          cover_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          last_refreshed_at?: string | null
          name?: string
          room_id?: string | null
          tag?: string
          track_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "discover_playlists_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      playlist_reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          playlist_id: string
          reason: Database["public"]["Enums"]["report_reason"]
          reporter_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["report_status"]
        }
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          playlist_id: string
          reason: Database["public"]["Enums"]["report_reason"]
          reporter_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          playlist_id?: string
          reason?: Database["public"]["Enums"]["report_reason"]
          reporter_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["report_status"]
        }
        Relationships: [
          {
            foreignKeyName: "playlist_reports_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "user_playlists"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string | null
          id: string
          instagram: string | null
          spotify: string | null
          twitter: string | null
          updated_at: string
          user_id: string
          website: string | null
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          instagram?: string | null
          spotify?: string | null
          twitter?: string | null
          updated_at?: string
          user_id: string
          website?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          instagram?: string | null
          spotify?: string | null
          twitter?: string | null
          updated_at?: string
          user_id?: string
          website?: string | null
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          count: number
          created_at: string
          expires_at: string
          id: string
          key: string
          window_start: string
        }
        Insert: {
          count?: number
          created_at?: string
          expires_at: string
          id?: string
          key: string
          window_start?: string
        }
        Update: {
          count?: number
          created_at?: string
          expires_at?: string
          id?: string
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      room_tracks: {
        Row: {
          added_at: string
          added_by: string | null
          album: string | null
          artist: string
          channel_title: string | null
          credits: Json | null
          duration: number
          genre: string | null
          id: string
          is_current: boolean | null
          is_official: boolean | null
          liner_notes: string | null
          mood: string | null
          position: number
          room_id: string
          thumbnail_url: string | null
          title: string
          year: number | null
          youtube_id: string | null
        }
        Insert: {
          added_at?: string
          added_by?: string | null
          album?: string | null
          artist: string
          channel_title?: string | null
          credits?: Json | null
          duration?: number
          genre?: string | null
          id?: string
          is_current?: boolean | null
          is_official?: boolean | null
          liner_notes?: string | null
          mood?: string | null
          position?: number
          room_id: string
          thumbnail_url?: string | null
          title: string
          year?: number | null
          youtube_id?: string | null
        }
        Update: {
          added_at?: string
          added_by?: string | null
          album?: string | null
          artist?: string
          channel_title?: string | null
          credits?: Json | null
          duration?: number
          genre?: string | null
          id?: string
          is_current?: boolean | null
          is_official?: boolean | null
          liner_notes?: string | null
          mood?: string | null
          position?: number
          room_id?: string
          thumbnail_url?: string | null
          title?: string
          year?: number | null
          youtube_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "room_tracks_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      rooms: {
        Row: {
          allows_collaboration: boolean
          allows_explicit: boolean
          auto_dj_enabled: boolean | null
          created_at: string
          created_by: string | null
          description: string | null
          gradient_from: string | null
          gradient_to: string | null
          id: string
          is_abandoned: boolean | null
          is_curated: boolean
          is_public: boolean | null
          last_active_at: string | null
          mood: string
          name: string
          share_code: string
          voice_chat_enabled: boolean
        }
        Insert: {
          allows_collaboration?: boolean
          allows_explicit?: boolean
          auto_dj_enabled?: boolean | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          gradient_from?: string | null
          gradient_to?: string | null
          id?: string
          is_abandoned?: boolean | null
          is_curated?: boolean
          is_public?: boolean | null
          last_active_at?: string | null
          mood: string
          name: string
          share_code?: string
          voice_chat_enabled?: boolean
        }
        Update: {
          allows_collaboration?: boolean
          allows_explicit?: boolean
          auto_dj_enabled?: boolean | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          gradient_from?: string | null
          gradient_to?: string | null
          id?: string
          is_abandoned?: boolean | null
          is_curated?: boolean
          is_public?: boolean | null
          last_active_at?: string | null
          mood?: string
          name?: string
          share_code?: string
          voice_chat_enabled?: boolean
        }
        Relationships: []
      }
      user_playlist_tracks: {
        Row: {
          added_at: string | null
          album: string | null
          artist: string
          channel_title: string | null
          duration: number
          id: string
          playlist_id: string
          position: number
          thumbnail_url: string | null
          title: string
          youtube_id: string | null
        }
        Insert: {
          added_at?: string | null
          album?: string | null
          artist: string
          channel_title?: string | null
          duration?: number
          id?: string
          playlist_id: string
          position?: number
          thumbnail_url?: string | null
          title: string
          youtube_id?: string | null
        }
        Update: {
          added_at?: string | null
          album?: string | null
          artist?: string
          channel_title?: string | null
          duration?: number
          id?: string
          playlist_id?: string
          position?: number
          thumbnail_url?: string | null
          title?: string
          youtube_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_playlist_tracks_playlist_id_fkey"
            columns: ["playlist_id"]
            isOneToOne: false
            referencedRelation: "user_playlists"
            referencedColumns: ["id"]
          },
        ]
      }
      user_playlists: {
        Row: {
          community_submitted: boolean | null
          community_submitted_at: string | null
          cover_url: string | null
          created_at: string | null
          description: string | null
          id: string
          is_public: boolean | null
          name: string
          short_code: string | null
          track_count: number | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          community_submitted?: boolean | null
          community_submitted_at?: string | null
          cover_url?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_public?: boolean | null
          name: string
          short_code?: string | null
          track_count?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          community_submitted?: boolean | null
          community_submitted_at?: string | null
          cover_url?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_public?: boolean | null
          name?: string
          short_code?: string | null
          track_count?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      voice_signals: {
        Row: {
          created_at: string
          from_user_id: string
          id: string
          room_id: string
          signal_data: Json
          signal_type: string
          to_user_id: string
        }
        Insert: {
          created_at?: string
          from_user_id: string
          id?: string
          room_id: string
          signal_data: Json
          signal_type: string
          to_user_id: string
        }
        Update: {
          created_at?: string
          from_user_id?: string
          id?: string
          room_id?: string
          signal_data?: Json
          signal_type?: string
          to_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "voice_signals_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_rate_limit: {
        Args: { p_key: string; p_limit: number; p_window_seconds: number }
        Returns: {
          allowed: boolean
          remaining: number
          reset_at: string
        }[]
      }
      claim_abandoned_room: { Args: { room_uuid: string }; Returns: boolean }
      cleanup_expired_rate_limits: { Args: never; Returns: number }
      generate_playlist_short_code: { Args: never; Returns: string }
      generate_share_code: { Args: never; Returns: string }
      get_public_profile: {
        Args: { p_user_id: string }
        Returns: {
          avatar_url: string
          display_name: string
          user_id: string
        }[]
      }
      get_public_profiles: {
        Args: { p_user_ids: string[] }
        Returns: {
          avatar_url: string
          display_name: string
          user_id: string
        }[]
      }
      update_room_activity: { Args: { room_uuid: string }; Returns: undefined }
    }
    Enums: {
      report_reason:
        | "inappropriate_content"
        | "spam"
        | "misleading"
        | "copyright"
        | "harassment"
        | "other"
      report_status: "pending" | "reviewed" | "dismissed" | "actioned"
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
      report_reason: [
        "inappropriate_content",
        "spam",
        "misleading",
        "copyright",
        "harassment",
        "other",
      ],
      report_status: ["pending", "reviewed", "dismissed", "actioned"],
    },
  },
} as const

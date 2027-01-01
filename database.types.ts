export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      feedback: {
        Row: {
          bug_type: string | null
          created_at: string
          description: string | null
          dev_notes: string | null
          email: string | null
          feature_name: string
          id: number
          is_fixed: boolean | null
          user_id: string
        }
        Insert: {
          bug_type?: string | null
          created_at?: string
          description?: string | null
          dev_notes?: string | null
          email?: string | null
          feature_name: string
          id?: number
          is_fixed?: boolean | null
          user_id?: string
        }
        Update: {
          bug_type?: string | null
          created_at?: string
          description?: string | null
          dev_notes?: string | null
          email?: string | null
          feature_name?: string
          id?: number
          is_fixed?: boolean | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedback_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "top_5_users_battle_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      "friend requests": {
        Row: {
          created_at: string
          id: string
          user_sending: string
          uses_remaining: number
        }
        Insert: {
          created_at?: string
          id?: string
          user_sending?: string
          uses_remaining?: number
        }
        Update: {
          created_at?: string
          id?: string
          user_sending?: string
          uses_remaining?: number
        }
        Relationships: [
          {
            foreignKeyName: "friend requests_user_sending_fkey"
            columns: ["user_sending"]
            isOneToOne: false
            referencedRelation: "top_5_users_battle_logs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friend requests_user_sending_fkey1"
            columns: ["user_sending"]
            isOneToOne: false
            referencedRelation: "user data"
            referencedColumns: ["id"]
          },
        ]
      }
      friends: {
        Row: {
          created_at: string
          friend: string
          id: number
          user: string
        }
        Insert: {
          created_at?: string
          friend: string
          id?: number
          user: string
        }
        Update: {
          created_at?: string
          friend?: string
          id?: number
          user?: string
        }
        Relationships: [
          {
            foreignKeyName: "friends_friend_fkey"
            columns: ["friend"]
            isOneToOne: false
            referencedRelation: "top_5_users_battle_logs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friends_friend_fkey1"
            columns: ["friend"]
            isOneToOne: false
            referencedRelation: "user data"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friends_user_fkey"
            columns: ["user"]
            isOneToOne: false
            referencedRelation: "top_5_users_battle_logs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friends_user_fkey1"
            columns: ["user"]
            isOneToOne: false
            referencedRelation: "user data"
            referencedColumns: ["id"]
          },
        ]
      }
      logs: {
        Row: {
          archetype: string | null
          created_at: string
          decklist_id: string | null
          id: string
          log: string
          notes: string | null
          opp_archetype: string | null
          result: string | null
          turn_order: string | null
          user: string
          format: string
        }
        Insert: {
          archetype?: string | null
          created_at?: string
          decklist_id?: string | null
          id?: string
          log: string
          notes?: string | null
          opp_archetype?: string | null
          result?: string | null
          turn_order?: string | null
          user: string
          format: string
        }
        Update: {
          archetype?: string | null
          created_at?: string
          decklist_id?: string | null
          id?: string
          log?: string
          notes?: string | null
          opp_archetype?: string | null
          result?: string | null
          turn_order?: string | null
          user?: string
          format: string
        }
        Relationships: [
          {
            foreignKeyName: "logs_user_fkey"
            columns: ["user"]
            isOneToOne: false
            referencedRelation: "top_5_users_battle_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      player_names: {
        Row: {
          id: string
          name: string
        }
        Insert: {
          id: string
          name: string
        }
        Update: {
          id?: string
          name?: string
        }
        Relationships: []
      }
      pocket_games: {
        Row: {
          created_at: string
          deck: string
          id: number
          opp_deck: string
          result: string
          user: string
        }
        Insert: {
          created_at?: string
          deck: string
          id?: number
          opp_deck: string
          result: string
          user: string
        }
        Update: {
          created_at?: string
          deck?: string
          id?: number
          opp_deck?: string
          result?: string
          user?: string
        }
        Relationships: [
          {
            foreignKeyName: "pocket_games_user_fkey"
            columns: ["user"]
            isOneToOne: false
            referencedRelation: "top_5_users_battle_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      "tournament rounds": {
        Row: {
          created_at: string
          deck: string | null
          id: string
          match_end_reason: string | null
          result: string[]
          round_num: number
          tournament: string
          turn_orders: string[] | null
          user: string
        }
        Insert: {
          created_at?: string
          deck?: string | null
          id?: string
          match_end_reason?: string | null
          result: string[]
          round_num: number
          tournament: string
          turn_orders?: string[] | null
          user: string
        }
        Update: {
          created_at?: string
          deck?: string | null
          id?: string
          match_end_reason?: string | null
          result?: string[]
          round_num?: number
          tournament?: string
          turn_orders?: string[] | null
          user?: string
        }
        Relationships: [
          {
            foreignKeyName: "tournament rounds_tournament_fkey"
            columns: ["tournament"]
            isOneToOne: false
            referencedRelation: "tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      deck_folders: {
        Row: { id: string; user_id: string; parent_id: string | null; name: string; sort_order: number }
        Insert: { id?: string; user_id: string; parent_id?: string | null; name: string; sort_order: number }
        Update: { id?: string; user_id?: string; parent_id?: string | null; name?: string; sort_order?: number }
        Relationships: []
      }
      decklists: {
        Row: {
          folder_id: string | null
          sort_order: number | null
          archetype: string | null
          cards: Json
          content_hash: string | null
          created_at: string
          format: string | null
          game: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          folder_id?: string | null
          sort_order?: number | null
          archetype?: string | null
          cards: Json
          content_hash?: string | null
          created_at?: string
          format?: string | null
          game?: string
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          folder_id?: string | null
          sort_order?: number | null
          archetype?: string | null
          cards?: Json
          content_hash?: string | null
          created_at?: string
          format?: string | null
          game?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profile_cards: {
        Row: { user_id: string; game: string; settings: Json; revision: number }
        Insert: { user_id?: string; game: string; settings?: Json; revision?: number }
        Update: { settings?: Json; revision?: number }
        Relationships: []
      }
      tournaments: {
        Row: {
          money_earned?: number | null
          championship_points?: number | null
          category: string | null
          created_at: string
          date_from: string
          date_to: string
          deck: string | null
          decklist_id: string | null
          format: string | null
          id: string
          name: string
          hat_type: string | null
          placement: string | null
          user: string,
          notes: string | null
          sprites_public?: boolean
          statler_code?: string | null
          statler_tournament_id?: number | null
        }
        Insert: {
          money_earned?: number | null
          championship_points?: number | null
          category?: string | null
          created_at?: string
          date_from: string
          date_to: string
          deck?: string | null
          decklist_id?: string | null
          format?: string | null
          id?: string
          name: string
          hat_type?: string | null
          placement?: string | null
          user: string,
          notes: string | null
          sprites_public?: boolean
          statler_code?: string | null
          statler_tournament_id?: number | null
        }
        Update: {
          money_earned?: number | null
          championship_points?: number | null
          category?: string | null
          created_at?: string
          date_from?: string
          date_to?: string
          deck?: string | null
          decklist_id?: string | null
          format?: string | null
          id?: string
          name?: string
          hat_type?: string | null
          placement?: string | null
          user?: string,
          notes: string | null
          sprites_public?: boolean
          statler_code?: string | null
          statler_tournament_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "tournaments_user_fkey"
            columns: ["user"]
            isOneToOne: false
            referencedRelation: "top_5_users_battle_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      pocket_tournaments: {
        Row: {
          money_earned?: number | null
          category: string | null
          created_at: string
          date_from: string
          date_to: string
          deck: string | null
          format: string | null
          id: string
          name: string
          hat_type: string | null
          placement: string | null
          user: string
          notes: string | null
        }
        Insert: {
          money_earned?: number | null
          category?: string | null
          created_at?: string
          date_from: string
          date_to: string
          deck?: string | null
          format?: string | null
          id?: string
          name: string
          hat_type?: string | null
          placement?: string | null
          user: string
          notes: string | null
        }
        Update: {
          money_earned?: number | null
          category?: string | null
          created_at?: string
          date_from?: string
          date_to?: string
          deck?: string | null
          format?: string | null
          id?: string
          name?: string
          hat_type?: string | null
          placement?: string | null
          user?: string
          notes: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pocket_tournaments_user_fkey"
            columns: ["user"]
            isOneToOne: false
            referencedRelation: "top_5_users_battle_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      pocket_tournament_rounds: {
        Row: {
          created_at: string
          deck: string | null
          id: string
          match_end_reason: string | null
          result: string[]
          round_num: number
          tournament: string
          turn_orders: string[] | null
          user: string
        }
        Insert: {
          created_at?: string
          deck?: string | null
          id?: string
          match_end_reason?: string | null
          result: string[]
          round_num: number
          tournament: string
          turn_orders?: string[] | null
          user: string
        }
        Update: {
          created_at?: string
          deck?: string | null
          id?: string
          match_end_reason?: string | null
          result?: string[]
          round_num?: number
          tournament?: string
          turn_orders?: string[] | null
          user?: string
        }
        Relationships: [
          {
            foreignKeyName: "pocket_tournament_rounds_tournament_fkey"
            columns: ["tournament"]
            isOneToOne: false
            referencedRelation: "pocket_tournaments"
            referencedColumns: ["id"]
          },
        ]
      }
      "user data": {
        Row: {
          avatar: string | null
          created_at: string
          id: string
          live_screen_name: string | null
          app_language: string | null
          card_language: string | null
          preferred_games: string[] | null
        }
        Insert: {
          avatar?: string | null
          created_at?: string
          id: string
          live_screen_name?: string | null
          app_language?: string | null
          card_language?: string | null
          preferred_games?: string[] | null
        }
        Update: {
          avatar?: string | null
          created_at?: string
          id?: string
          live_screen_name?: string | null
          app_language?: string | null
          card_language?: string | null
          preferred_games?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "user data_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "top_5_users_battle_logs"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      pilot_users: {
        Row: {
          user: string | null
        }
        Relationships: []
      }
      top_5_users_battle_logs: {
        Row: {
          battle_count: number | null
          id: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      profile_card_summary: {
        Args: {
          p_game: string
          p_start: string
          p_through: string
          p_log_start: string
          p_log_end: string
          p_rounds: boolean
          p_logs: boolean
        }
        Returns: Json
      }
      ptcg_deck_layout: { Args: { p_user: string }; Returns: Json }
      save_ptcg_deck_layout: { Args: { p_user: string; p_expected: Json; p_layout: Json }; Returns: Json }
      avatar_count: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar: string
          avatar_count: number
        }[]
      }
      get_authenticated_user_matchup_aggregates_v1: {
        Args: Record<PropertyKey, never>
        Returns: {
          source: string
          deck: string
          decklist_id: string | null
          opp_deck: string
          format: string
          wins: number
          losses: number
          ties: number
          going_first_wins: number
          going_first_losses: number
          going_first_ties: number
          going_second_wins: number
          going_second_losses: number
          going_second_ties: number
          last_played: string
        }[]
      }
      get_tournament_page_deck: {
        Args: { tournament_id: string }
        Returns: {
          deck: string | null
          statler_code: string | null
          sprites_public: boolean
        }[]
      }
      get_tournament_rounds_by_user: {
        Args: {
          user_id: string
        }
        Returns: {
          tournament_round_id: string
          round_created_at: string
          round_num: number
          tournament_id: string
          tournament_name: string
          tournament_created_at: string
          tournament_user: string
          tournament_date_from: string
          tournament_date_to: string
          tournament_deck: string
          tournament_category: string
          tournament_placement: string
          tournament_format: string
        }[]
      }
      get_user_tournament_and_battle_logs: {
        Args: {
          user_id: string
        }
        Returns: {
          source: string
          deck: string
          opp_deck: string
          result: string
          match_end_reason: string
          turn_order: string
          date: string
        }[]
      },
      get_user_tournament_and_battle_logs_v2: {
        Args: {
          user_id: string
        }
        Returns: {
          source: string
          deck: string
          opp_deck: string
          result: string
          match_end_reason: string
          turn_order: string
          date: string,
          format: string
        }[]
      }
      get_user_tournament_and_battle_logs_v3: {
        Args: {
          user_id: string
        }
        Returns: {
          source: string
          deck: string
          opp_deck: string
          result: string
          match_end_reason: string
          turn_order: string
          date: string,
          format: string
        }[]
      }
      get_user_tournament_and_battle_logs_v5: {
        Args: {
          user_id: string
        }
        Returns: {
          source: string
          deck: string
          decklist_id: string | null
          opp_deck: string
          result: string
          match_end_reason: string
          turn_order: string
          date: string,
          format: string
        }[]
      }
      getusertournamentresults: {
        Args: {
          userid: string
        }
        Returns: {
          tournament_deck: string
          round_deck: string
          total_wins: number
          total_losses: number
          total_ties: number
          total_matches: number
          win_rate: number
          tie_rate: number
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type PublicSchema = Database[Extract<keyof Database, "public">]

export type Tables<
  PublicTableNameOrOptions extends
    | keyof (PublicSchema["Tables"] & PublicSchema["Views"])
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof (Database[PublicTableNameOrOptions["schema"]]["Tables"] &
        Database[PublicTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? (Database[PublicTableNameOrOptions["schema"]]["Tables"] &
      Database[PublicTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : PublicTableNameOrOptions extends keyof (PublicSchema["Tables"] &
        PublicSchema["Views"])
    ? (PublicSchema["Tables"] &
        PublicSchema["Views"])[PublicTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  PublicTableNameOrOptions extends
    | keyof PublicSchema["Tables"]
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : PublicTableNameOrOptions extends keyof PublicSchema["Tables"]
    ? PublicSchema["Tables"][PublicTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  PublicTableNameOrOptions extends
    | keyof PublicSchema["Tables"]
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : PublicTableNameOrOptions extends keyof PublicSchema["Tables"]
    ? PublicSchema["Tables"][PublicTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  PublicEnumNameOrOptions extends
    | keyof PublicSchema["Enums"]
    | { schema: keyof Database },
  EnumName extends PublicEnumNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = PublicEnumNameOrOptions extends { schema: keyof Database }
  ? Database[PublicEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : PublicEnumNameOrOptions extends keyof PublicSchema["Enums"]
    ? PublicSchema["Enums"][PublicEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof PublicSchema["CompositeTypes"]
    | { schema: keyof Database },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof Database
  }
    ? keyof Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof Database }
  ? Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof PublicSchema["CompositeTypes"]
    ? PublicSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

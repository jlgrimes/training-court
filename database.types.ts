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
      riftbound_archetypes: {
        Row: {
          id: string
          legend_card_id: string
          legend_type: "legend"
        }
        Insert: {
          id?: string
          legend_card_id: string
          legend_type?: never
        }
        Update: {
          id?: string
          legend_card_id?: string
          legend_type?: never
        }
        Relationships: [
          {
            foreignKeyName: "riftbound_archetype_legend_fk"
            columns: ["legend_card_id", "legend_type"]
            isOneToOne: true
            referencedRelation: "riftbound_cards"
            referencedColumns: ["id", "card_type"]
          },
        ]
      }
      riftbound_card_localizations: {
        Row: {
          printing_id: string
          locale: string
          name: string
          rules_text: string | null
          image_url: string | null
          thumbnail_url: string | null
        }
        Insert: {
          printing_id: string
          locale: string
          name: string
          rules_text?: string | null
          image_url?: string | null
          thumbnail_url?: string | null
        }
        Update: {
          printing_id?: string
          locale?: string
          name?: string
          rules_text?: string | null
          image_url?: string | null
          thumbnail_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "riftbound_card_localizations_printing_id_fkey"
            columns: ["printing_id"]
            isOneToOne: false
            referencedRelation: "riftbound_card_printings"
            referencedColumns: ["id"]
          },
        ]
      }
      riftbound_card_printings: {
        Row: {
          id: string
          card_id: string
          set_code: string
          collector_number: string
          variant: string | null
          rarity: string | null
          image_url: string | null
          thumbnail_url: string | null
        }
        Insert: {
          id: string
          card_id: string
          set_code: string
          collector_number: string
          variant?: string | null
          rarity?: string | null
          image_url?: string | null
          thumbnail_url?: string | null
        }
        Update: {
          id?: string
          card_id?: string
          set_code?: string
          collector_number?: string
          variant?: string | null
          rarity?: string | null
          image_url?: string | null
          thumbnail_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "riftbound_card_printings_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "riftbound_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      riftbound_cards: {
        Row: {
          id: string
          card_type: string
          name: string
          domains: string[]
          rules_text: string | null
          attributes: Json
          is_active: boolean
        }
        Insert: {
          id: string
          card_type: string
          name: string
          domains?: string[]
          rules_text?: string | null
          attributes?: Json
          is_active?: boolean
        }
        Update: {
          id?: string
          card_type?: string
          name?: string
          domains?: string[]
          rules_text?: string | null
          attributes?: Json
          is_active?: boolean
        }
        Relationships: []
      }
      riftbound_tournament_games: {
        Row: {
          id: string
          user_id: string
          round_id: string
          game_num: number
          result: "W" | "L" | "T"
          turn_order: 1 | 2 | null
          battlefield_id: string | null
          opponent_battlefield_id: string | null
          battlefield_type: "battlefield"
          points: number | null
          opponent_points: number | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id?: string
          round_id: string
          game_num: number
          result: "W" | "L" | "T"
          turn_order?: 1 | 2 | null
          battlefield_id?: string | null
          opponent_battlefield_id?: string | null
          battlefield_type?: never
          points?: number | null
          opponent_points?: number | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          round_id?: string
          game_num?: number
          result?: "W" | "L" | "T"
          turn_order?: 1 | 2 | null
          battlefield_id?: string | null
          opponent_battlefield_id?: string | null
          battlefield_type?: never
          points?: number | null
          opponent_points?: number | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "riftbound_game_field_fk"
            columns: ["battlefield_id", "battlefield_type"]
            isOneToOne: false
            referencedRelation: "riftbound_cards"
            referencedColumns: ["id", "card_type"]
          },
          {
            foreignKeyName: "riftbound_game_opponent_field_fk"
            columns: ["opponent_battlefield_id", "battlefield_type"]
            isOneToOne: false
            referencedRelation: "riftbound_cards"
            referencedColumns: ["id", "card_type"]
          },
          {
            foreignKeyName: "riftbound_game_parent_fk"
            columns: ["round_id", "user_id"]
            isOneToOne: false
            referencedRelation: "riftbound_tournament_rounds"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      riftbound_tournament_rounds: {
        Row: {
          id: string
          user_id: string
          tournament_id: string
          round_num: number
          opponent_name: string | null
          opponent_archetype_id: string | null
          match_result: "W" | "L" | "T"
          match_end_reason: string | null
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id?: string
          tournament_id: string
          round_num: number
          opponent_name?: string | null
          opponent_archetype_id?: string | null
          match_result: "W" | "L" | "T"
          match_end_reason?: string | null
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          tournament_id?: string
          round_num?: number
          opponent_name?: string | null
          opponent_archetype_id?: string | null
          match_result?: "W" | "L" | "T"
          match_end_reason?: string | null
          notes?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "riftbound_round_parent_fk"
            columns: ["tournament_id", "user_id"]
            isOneToOne: false
            referencedRelation: "riftbound_tournaments"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "riftbound_tournament_rounds_opponent_archetype_id_fkey"
            columns: ["opponent_archetype_id"]
            isOneToOne: false
            referencedRelation: "riftbound_archetypes"
            referencedColumns: ["id"]
          },
        ]
      }
      riftbound_tournaments: {
        Row: {
          id: string
          user_id: string
          created_at: string
          name: string
          date_from: string
          date_to: string
          category: string | null
          format: string | null
          set_environment: string | null
          match_structure: string | null
          placement: string | null
          notes: string | null
          archetype_id: string
          battlefield_1_id: string | null
          battlefield_2_id: string | null
          battlefield_3_id: string | null
          battlefield_type: "battlefield"
        }
        Insert: {
          id?: string
          user_id?: string
          created_at?: string
          name: string
          date_from: string
          date_to: string
          category?: string | null
          format?: string | null
          set_environment?: string | null
          match_structure?: string | null
          placement?: string | null
          notes?: string | null
          archetype_id: string
          battlefield_1_id?: string | null
          battlefield_2_id?: string | null
          battlefield_3_id?: string | null
          battlefield_type?: never
        }
        Update: {
          id?: string
          user_id?: string
          created_at?: string
          name?: string
          date_from?: string
          date_to?: string
          category?: string | null
          format?: string | null
          set_environment?: string | null
          match_structure?: string | null
          placement?: string | null
          notes?: string | null
          archetype_id?: string
          battlefield_1_id?: string | null
          battlefield_2_id?: string | null
          battlefield_3_id?: string | null
          battlefield_type?: never
        }
        Relationships: [
          {
            foreignKeyName: "riftbound_registered_1_fk"
            columns: ["battlefield_1_id", "battlefield_type"]
            isOneToOne: false
            referencedRelation: "riftbound_cards"
            referencedColumns: ["id", "card_type"]
          },
          {
            foreignKeyName: "riftbound_registered_2_fk"
            columns: ["battlefield_2_id", "battlefield_type"]
            isOneToOne: false
            referencedRelation: "riftbound_cards"
            referencedColumns: ["id", "card_type"]
          },
          {
            foreignKeyName: "riftbound_registered_3_fk"
            columns: ["battlefield_3_id", "battlefield_type"]
            isOneToOne: false
            referencedRelation: "riftbound_cards"
            referencedColumns: ["id", "card_type"]
          },
          {
            foreignKeyName: "riftbound_tournaments_archetype_id_fkey"
            columns: ["archetype_id"]
            isOneToOne: false
            referencedRelation: "riftbound_archetypes"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_releases: {
        Row: { feature: string; mode: string }
        Insert: { feature: string; mode?: string }
        Update: { feature?: string; mode?: string }
        Relationships: []
      }
      feature_access: {
        Row: { feature: string; user_id: string; granted_at: string }
        Insert: { feature: string; user_id: string; granted_at?: string }
        Update: { feature?: string; user_id?: string; granted_at?: string }
        Relationships: [
          {
            foreignKeyName: "feature_access_feature_fkey"
            columns: ["feature"]
            isOneToOne: false
            referencedRelation: "feature_releases"
            referencedColumns: ["feature"]
          },
        ]
      }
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
      decklists: {
        Row: {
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
      tournaments: {
        Row: {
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
      has_feature_access: {
        Args: { feature_key: string }
        Returns: boolean
      }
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

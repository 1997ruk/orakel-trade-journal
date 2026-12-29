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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      admin_log: {
        Row: {
          action: string
          created_at: string
          detail: string
          id: number
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          detail?: string
          id?: number
        }
        Update: {
          action?: string
          created_at?: string
          detail?: string
          id?: number
        }
        Relationships: []
      }
      admins: {
        Row: {
          user_id: string
        }
        ComputedFields: never
        Insert: {
          user_id: string
        }
        Update: {
          user_id?: string
        }
        Relationships: []
      }
      announcements: {
        Row: {
          active: boolean
          body: string
          created_at: string
          id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          body?: string
          created_at?: string
          id?: string
          title: string
        }
        Update: {
          active?: boolean
          body?: string
          created_at?: string
          id?: string
          title?: string
        }
        Relationships: []
      }
      billing_settings: {
        Row: {
          currency: string
          days: number
          id: boolean
          price: number
          tools: string[]
        }
        ComputedFields: never
        Insert: {
          currency?: string
          days?: number
          id?: boolean
          price?: number
          tools?: string[]
        }
        Update: {
          currency?: string
          days?: number
          id?: boolean
          price?: number
          tools?: string[]
        }
        Relationships: []
      }
      online_payments: {
        Row: {
          amount: number
          checked_at: string | null
          created_at: string
          currency: string
          days: number
          id: string
          method: string
          phone: string
          status: string
          test: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          checked_at?: string | null
          created_at?: string
          currency: string
          days: number
          id?: string
          method: string
          phone?: string
          status?: string
          test: boolean
          user_id: string
        }
        Update: {
          amount?: number
          checked_at?: string | null
          created_at?: string
          currency?: string
          days?: number
          id?: string
          method?: string
          phone?: string
          status?: string
          test?: boolean
          user_id?: string
        }
        Relationships: []
      }
      payment_accounts: {
        Row: {
          active: boolean
          holder: string
          operator: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          holder: string
          operator: string
          phone: string
        }
        Update: {
          active?: boolean
          holder?: string
          operator?: string
          phone?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          days: number
          id: string
          note: string | null
          notified_at: string | null
          operator: string
          phone: string
          reference: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency: string
          days: number
          id?: string
          note?: string | null
          notified_at?: string | null
          operator: string
          phone: string
          reference: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          days?: number
          id?: string
          note?: string | null
          notified_at?: string | null
          operator?: string
          phone?: string
          reference?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          id: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id: string
          username?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          username?: string | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          expires_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          user_id: string
        }
        Update: {
          expires_at?: string
          user_id?: string
        }
        Relationships: []
      }
      trades: {
        Row: {
          actif: string
          created_at: string
          date: string
          direction: string
          emotion: string
          heure: string | null
          id: string
          image_url: string | null
          note_apres: string | null
          note_avant: string | null
          prix_entree: number
          r_multiple: number
          resultat: string
          risque_pourcentage: number
          setup: string
          stop_loss: number
          tags: string[] | null
          taille_position: number
          take_profit: number
          trade_respecte: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actif: string
          created_at?: string
          date: string
          direction: string
          emotion?: string
          heure?: string | null
          id?: string
          image_url?: string | null
          note_apres?: string | null
          note_avant?: string | null
          prix_entree: number
          r_multiple?: number
          resultat: string
          risque_pourcentage?: number
          setup: string
          stop_loss: number
          tags?: string[] | null
          taille_position?: number
          take_profit: number
          trade_respecte?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          actif?: string
          created_at?: string
          date?: string
          direction?: string
          emotion?: string
          heure?: string | null
          id?: string
          image_url?: string | null
          note_apres?: string | null
          note_avant?: string | null
          prix_entree?: number
          r_multiple?: number
          resultat?: string
          risque_pourcentage?: number
          setup?: string
          stop_loss?: number
          tags?: string[] | null
          taille_position?: number
          take_profit?: number
          trade_respecte?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      promo_codes: {
        Row: {
          active: boolean
          code: string
          created_at: string
          days: number
          expires_at: string | null
          max_uses: number
          uses: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          days: number
          expires_at?: string | null
          max_uses: number
          uses?: number
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          days?: number
          expires_at?: string | null
          max_uses?: number
          uses?: number
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          answered_at: string | null
          created_at: string
          id: string
          message: string
          reply: string | null
          seen: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answered_at?: string | null
          created_at?: string
          id?: string
          message: string
          reply?: string | null
          seen?: boolean
          user_id: string
        }
        Update: {
          answered_at?: string | null
          created_at?: string
          id?: string
          message?: string
          reply?: string | null
          seen?: boolean
          user_id?: string
        }
        Relationships: []
      }
      weekly_goals: {
        Row: {
          created_at: string
          id: string
          r_target: number
          trades_target: number
          updated_at: string
          user_id: string
          winrate_target: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          r_target?: number
          trades_target?: number
          updated_at?: string
          user_id: string
          winrate_target?: number
        }
        Update: {
          created_at?: string
          id?: string
          r_target?: number
          trades_target?: number
          updated_at?: string
          user_id?: string
          winrate_target?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      answer_support_message: {
        Args: { p_id: string; p_reply?: string }
        Returns: undefined
      }
      billing_overview: { Args: { p_timezone?: string }; Returns: Json }
      complete_online_payment: { Args: { p_id: string }; Returns: undefined }
      delete_my_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      end_subscription: { Args: { p_user_id: string }; Returns: undefined }
      extend_subscription: {
        Args: { p_days: number; p_user_id: string }
        Returns: string
      }
      get_my_access: { Args: Record<PropertyKey, never>; Returns: Json }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      list_payments: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          created_at: string
          currency: string
          days: number
          email: string
          id: string
          note: string
          operator: string
          phone: string
          reference: string
          reviewed_at: string
          status: string
        }[]
      }
      list_subscribers: {
        Args: Record<PropertyKey, never>
        Returns: {
          confirmed: boolean
          email: string
          expires_at: string
          is_admin: boolean
          joined_at: string
          last_seen_at: string
          payments: number
          total: number
          trades: number
          user_id: string
        }[]
      }
      list_support_messages: {
        Args: Record<PropertyKey, never>
        Returns: {
          answered_at: string
          created_at: string
          email: string
          id: string
          message: string
          reply: string
        }[]
      }
      mark_replies_seen: { Args: Record<PropertyKey, never>; Returns: undefined }
      record_play_purchase: {
        Args: { p_reference: string; p_user_id: string }
        Returns: string
      }
      redeem_promo_code: { Args: { p_code: string }; Returns: Json }
      review_payment: {
        Args: { p_approve: boolean; p_id: string; p_note?: string }
        Returns: undefined
      }
      send_support_message: { Args: { p_message: string }; Returns: undefined }
      submit_payment: {
        Args: { p_operator: string; p_phone: string; p_reference: string }
        Returns: string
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
    Enums: {},
  },
} as const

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
      activity_logs: {
        Row: {
          action: string
          created_at: string
          details: string
          id: string
          reference_id: string | null
          screen: string
          user_email: string
          user_id: string
          user_name: string
        }
        Insert: {
          action: string
          created_at?: string
          details?: string
          id?: string
          reference_id?: string | null
          screen: string
          user_email?: string
          user_id: string
          user_name?: string
        }
        Update: {
          action?: string
          created_at?: string
          details?: string
          id?: string
          reference_id?: string | null
          screen?: string
          user_email?: string
          user_id?: string
          user_name?: string
        }
        Relationships: []
      }
      conference_items: {
        Row: {
          catalog_item_id: string | null
          color: string
          created_at: string
          id: string
          item_name: string
          packages_data: Json
          pallet_id: string
          size_meters: number
          total_bars: number
        }
        Insert: {
          catalog_item_id?: string | null
          color: string
          created_at?: string
          id?: string
          item_name: string
          packages_data?: Json
          pallet_id: string
          size_meters: number
          total_bars?: number
        }
        Update: {
          catalog_item_id?: string | null
          color?: string
          created_at?: string
          id?: string
          item_name?: string
          packages_data?: Json
          pallet_id?: string
          size_meters?: number
          total_bars?: number
        }
        Relationships: [
          {
            foreignKeyName: "conference_items_pallet_id_fkey"
            columns: ["pallet_id"]
            isOneToOne: false
            referencedRelation: "conference_pallets"
            referencedColumns: ["id"]
          },
        ]
      }
      conference_pallets: {
        Row: {
          conference_id: string
          created_at: string
          id: string
          name: string
          position: number
        }
        Insert: {
          conference_id: string
          created_at?: string
          id?: string
          name: string
          position?: number
        }
        Update: {
          conference_id?: string
          created_at?: string
          id?: string
          name?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "conference_pallets_conference_id_fkey"
            columns: ["conference_id"]
            isOneToOne: false
            referencedRelation: "conferences"
            referencedColumns: ["id"]
          },
        ]
      }
      conferences: {
        Row: {
          color_count: number
          conference_date: string
          conferente: string
          created_at: string
          created_by: string
          id: string
          painting_company: string
          pallet_count: number
          status: string
          updated_at: string
        }
        Insert: {
          color_count?: number
          conference_date?: string
          conferente: string
          created_at?: string
          created_by: string
          id?: string
          painting_company: string
          pallet_count?: number
          status?: string
          updated_at?: string
        }
        Update: {
          color_count?: number
          conference_date?: string
          conferente?: string
          created_at?: string
          created_by?: string
          id?: string
          painting_company?: string
          pallet_count?: number
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      invoice_items: {
        Row: {
          bar_quantity: number
          catalog_item_id: string
          color: Database["public"]["Enums"]["paint_color"]
          created_at: string
          divergence_index: number
          id: string
          invoice_id: string
          item_name: string
          pending_quantity: number
          received_quantity: number
          size_meters: number
          theoretical_total_weight: number
          theoretical_weight: number
          updated_at: string
          weight: number
        }
        Insert: {
          bar_quantity?: number
          catalog_item_id: string
          color: Database["public"]["Enums"]["paint_color"]
          created_at?: string
          divergence_index?: number
          id?: string
          invoice_id: string
          item_name: string
          pending_quantity?: number
          received_quantity?: number
          size_meters: number
          theoretical_total_weight?: number
          theoretical_weight?: number
          updated_at?: string
          weight?: number
        }
        Update: {
          bar_quantity?: number
          catalog_item_id?: string
          color?: Database["public"]["Enums"]["paint_color"]
          created_at?: string
          divergence_index?: number
          id?: string
          invoice_id?: string
          item_name?: string
          pending_quantity?: number
          received_quantity?: number
          size_meters?: number
          theoretical_total_weight?: number
          theoretical_weight?: number
          updated_at?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "items_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          company: string
          created_at: string
          created_by: string
          id: string
          invoice_date: string
          invoice_number: string
          painting_company: string
          shipment_date: string
          shipment_invoice_number: string
          status: Database["public"]["Enums"]["invoice_status"]
          total_divergence_index: number
          total_weight: number
          updated_at: string
        }
        Insert: {
          company: string
          created_at?: string
          created_by: string
          id?: string
          invoice_date?: string
          invoice_number: string
          painting_company: string
          shipment_date?: string
          shipment_invoice_number?: string
          status?: Database["public"]["Enums"]["invoice_status"]
          total_divergence_index?: number
          total_weight?: number
          updated_at?: string
        }
        Update: {
          company?: string
          created_at?: string
          created_by?: string
          id?: string
          invoice_date?: string
          invoice_number?: string
          painting_company?: string
          shipment_date?: string
          shipment_invoice_number?: string
          status?: Database["public"]["Enums"]["invoice_status"]
          total_divergence_index?: number
          total_weight?: number
          updated_at?: string
        }
        Relationships: []
      }
      item_sizes: {
        Row: {
          created_at: string
          id: string
          item_id: string
          size_meters: number
        }
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          size_meters: number
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          size_meters?: number
        }
        Relationships: [
          {
            foreignKeyName: "item_sizes_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      items_catalog: {
        Row: {
          created_at: string
          extrusora: string
          id: string
          name: string
          technical_drawing_path: string | null
          theoretical_weight: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          extrusora?: string
          id?: string
          name: string
          technical_drawing_path?: string | null
          theoretical_weight?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          extrusora?: string
          id?: string
          name?: string
          technical_drawing_path?: string | null
          theoretical_weight?: number
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          approved: boolean
          created_at: string
          email: string
          full_name: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          approved?: boolean
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          approved?: boolean
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      receiving_entries: {
        Row: {
          bars_per_package: number
          created_at: string
          created_by: string
          id: string
          invoice_id: string
          invoice_item_id: string
          is_scrap: boolean
          notes: string | null
          packages: number
          received_at: string
          return_invoice_number: string
          total_bars: number
        }
        Insert: {
          bars_per_package: number
          created_at?: string
          created_by: string
          id?: string
          invoice_id: string
          invoice_item_id: string
          is_scrap?: boolean
          notes?: string | null
          packages: number
          received_at?: string
          return_invoice_number?: string
          total_bars: number
        }
        Update: {
          bars_per_package?: number
          created_at?: string
          created_by?: string
          id?: string
          invoice_id?: string
          invoice_item_id?: string
          is_scrap?: boolean
          notes?: string | null
          packages?: number
          received_at?: string
          return_invoice_number?: string
          total_bars?: number
        }
        Relationships: [
          {
            foreignKeyName: "receiving_entries_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "receiving_entries_invoice_item_id_fkey"
            columns: ["invoice_item_id"]
            isOneToOne: false
            referencedRelation: "invoice_items"
            referencedColumns: ["id"]
          },
        ]
      }
      scrap_sales: {
        Row: {
          buyer_name: string
          created_at: string
          created_by: string
          id: string
          sale_date: string
          total_value: number
          unit_price: number
          updated_at: string
          weight_kg: number
        }
        Insert: {
          buyer_name: string
          created_at?: string
          created_by: string
          id?: string
          sale_date?: string
          total_value?: number
          unit_price?: number
          updated_at?: string
          weight_kg?: number
        }
        Update: {
          buyer_name?: string
          created_at?: string
          created_by?: string
          id?: string
          sale_date?: string
          total_value?: number
          unit_price?: number
          updated_at?: string
          weight_kg?: number
        }
        Relationships: []
      }
      stock_balances: {
        Row: {
          bars_quantity: number
          catalog_item_id: string | null
          color: string
          id: string
          item_name: string
          size_meters: number
          updated_at: string
        }
        Insert: {
          bars_quantity?: number
          catalog_item_id?: string | null
          color: string
          id?: string
          item_name: string
          size_meters: number
          updated_at?: string
        }
        Update: {
          bars_quantity?: number
          catalog_item_id?: string | null
          color?: string
          id?: string
          item_name?: string
          size_meters?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_balances_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "items_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_entries: {
        Row: {
          bars_per_package: number
          catalog_item_id: string | null
          color: string
          created_at: string
          entry_number: string
          id: string
          inventory_id: string | null
          item_name: string
          packages_qty: number
          size_meters: number
          source: string
          total_bars: number
          user_id: string | null
          user_name: string | null
        }
        Insert: {
          bars_per_package: number
          catalog_item_id?: string | null
          color: string
          created_at?: string
          entry_number: string
          id?: string
          inventory_id?: string | null
          item_name: string
          packages_qty: number
          size_meters: number
          source?: string
          total_bars: number
          user_id?: string | null
          user_name?: string | null
        }
        Update: {
          bars_per_package?: number
          catalog_item_id?: string | null
          color?: string
          created_at?: string
          entry_number?: string
          id?: string
          inventory_id?: string | null
          item_name?: string
          packages_qty?: number
          size_meters?: number
          source?: string
          total_bars?: number
          user_id?: string | null
          user_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_entries_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "items_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_entries_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "stock_inventories"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_exits: {
        Row: {
          bars_per_package: number
          catalog_item_id: string | null
          color: string
          created_at: string
          exit_number: string
          id: string
          inventory_id: string | null
          item_name: string
          packages_qty: number
          size_meters: number
          source: string
          total_bars: number
          user_id: string | null
          user_name: string | null
        }
        Insert: {
          bars_per_package: number
          catalog_item_id?: string | null
          color: string
          created_at?: string
          exit_number: string
          id?: string
          inventory_id?: string | null
          item_name: string
          packages_qty: number
          size_meters: number
          source?: string
          total_bars: number
          user_id?: string | null
          user_name?: string | null
        }
        Update: {
          bars_per_package?: number
          catalog_item_id?: string | null
          color?: string
          created_at?: string
          exit_number?: string
          id?: string
          inventory_id?: string | null
          item_name?: string
          packages_qty?: number
          size_meters?: number
          source?: string
          total_bars?: number
          user_id?: string | null
          user_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_exits_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "items_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_exits_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "stock_inventories"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_inventories: {
        Row: {
          catalog_item_id: string | null
          color: string
          created_at: string
          diff: number
          id: string
          inv_number: string
          item_name: string
          new_qty: number
          previous_qty: number
          size_meters: number
          user_id: string | null
          user_name: string | null
        }
        Insert: {
          catalog_item_id?: string | null
          color: string
          created_at?: string
          diff: number
          id?: string
          inv_number: string
          item_name: string
          new_qty: number
          previous_qty: number
          size_meters: number
          user_id?: string | null
          user_name?: string | null
        }
        Update: {
          catalog_item_id?: string | null
          color?: string
          created_at?: string
          diff?: number
          id?: string
          inv_number?: string
          item_name?: string
          new_qty?: number
          previous_qty?: number
          size_meters?: number
          user_id?: string | null
          user_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_inventories_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "items_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      user_permissions: {
        Row: {
          can_edit: boolean
          can_view: boolean
          created_at: string
          id: string
          module_key: string
          screen_key: string
          updated_at: string
          user_id: string
        }
        Insert: {
          can_edit?: boolean
          can_view?: boolean
          created_at?: string
          id?: string
          module_key: string
          screen_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          can_edit?: boolean
          can_view?: boolean
          created_at?: string
          id?: string
          module_key?: string
          screen_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_stock_delta: {
        Args: {
          _catalog: string
          _color: string
          _delta: number
          _item: string
          _size: number
        }
        Returns: undefined
      }
      has_permission: {
        Args: {
          _level: string
          _module: string
          _screen: string
          _user_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_approved: { Args: { _user_id: string }; Returns: boolean }
      next_stock_entry_number: { Args: never; Returns: string }
      next_stock_exit_number: { Args: never; Returns: string }
      next_stock_inventory_number: { Args: never; Returns: string }
    }
    Enums: {
      app_role: "admin" | "user"
      invoice_status: "na_pintura" | "em_andamento" | "recebida"
      paint_color:
        | "branca"
        | "preta"
        | "amadeirado"
        | "natural"
        | "preto_microtexturizado"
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
      app_role: ["admin", "user"],
      invoice_status: ["na_pintura", "em_andamento", "recebida"],
      paint_color: [
        "branca",
        "preta",
        "amadeirado",
        "natural",
        "preto_microtexturizado",
      ],
    },
  },
} as const

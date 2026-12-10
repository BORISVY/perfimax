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
        ComputedFields: never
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
          packages_data: NonNullable<Json>
          pallet_id: string
          size_meters: number
          total_bars: number
        }
        ComputedFields: never
        Insert: {
          catalog_item_id?: string | null
          color: string
          created_at?: string
          id?: string
          item_name: string
          packages_data?: NonNullable<Json>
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
          packages_data?: NonNullable<Json>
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
        ComputedFields: never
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
          attachment_mime: string | null
          attachment_name: string | null
          attachment_path: string | null
          attachment_size: number | null
          attachment_uploaded_at: string | null
          attachment_uploaded_by: string | null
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
        ComputedFields: never
        Insert: {
          attachment_mime?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          attachment_uploaded_at?: string | null
          attachment_uploaded_by?: string | null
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
          attachment_mime?: string | null
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          attachment_uploaded_at?: string | null
          attachment_uploaded_by?: string | null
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
      payment_terms: {
        Row: {
          active: boolean
          created_at: string
          days: number
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          days?: number
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          days?: number
          id?: string
          name?: string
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
        ComputedFields: never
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
      purchase_audit_logs: {
        Row: {
          action: string
          created_at: string
          details: string
          entity: string
          entity_id: string
          field: string
          id: string
          new_value: string
          old_value: string
          reference: string
          user_id: string | null
          user_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          details?: string
          entity: string
          entity_id?: string
          field?: string
          id?: string
          new_value?: string
          old_value?: string
          reference?: string
          user_id?: string | null
          user_name?: string
        }
        Update: {
          action?: string
          created_at?: string
          details?: string
          entity?: string
          entity_id?: string
          field?: string
          id?: string
          new_value?: string
          old_value?: string
          reference?: string
          user_id?: string | null
          user_name?: string
        }
        Relationships: []
      }
      purchase_categories: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      purchase_request_items: {
        Row: {
          catalog_item_id: string | null
          category: string
          color: string
          created_at: string
          description: string
          id: string
          needed_date: string | null
          notes: string
          position: number
          product_code: string
          quantity: number
          request_id: string
          size_meters: number | null
          specification: string
          unit: string
        }
        ComputedFields: never
        Insert: {
          catalog_item_id?: string | null
          category?: string
          color?: string
          created_at?: string
          description: string
          id?: string
          needed_date?: string | null
          notes?: string
          position?: number
          product_code?: string
          quantity?: number
          request_id: string
          size_meters?: number | null
          specification?: string
          unit?: string
        }
        Update: {
          catalog_item_id?: string | null
          category?: string
          color?: string
          created_at?: string
          description?: string
          id?: string
          needed_date?: string | null
          notes?: string
          position?: number
          product_code?: string
          quantity?: number
          request_id?: string
          size_meters?: number | null
          specification?: string
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_request_items_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "items_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_request_items_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "purchase_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_request_status_history: {
        Row: {
          created_at: string
          from_status: string
          id: string
          notes: string
          request_id: string
          to_status: string
          user_id: string | null
          user_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_status?: string
          id?: string
          notes?: string
          request_id: string
          to_status: string
          user_id?: string | null
          user_name?: string
        }
        Update: {
          created_at?: string
          from_status?: string
          id?: string
          notes?: string
          request_id?: string
          to_status?: string
          user_id?: string | null
          user_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_request_status_history_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "purchase_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_requests: {
        Row: {
          cost_center: string
          created_at: string
          created_by: string | null
          department: string
          id: string
          justification: string
          needed_date: string | null
          notes: string
          priority: string
          request_date: string
          request_number: string
          requester_id: string | null
          requester_name: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cost_center?: string
          created_at?: string
          created_by?: string | null
          department?: string
          id?: string
          justification?: string
          needed_date?: string | null
          notes?: string
          priority?: string
          request_date?: string
          request_number?: string
          requester_id?: string | null
          requester_name?: string
          status?: string
          updated_at?: string
        }
        Update: {
          cost_center?: string
          created_at?: string
          created_by?: string | null
          department?: string
          id?: string
          justification?: string
          needed_date?: string | null
          notes?: string
          priority?: string
          request_date?: string
          request_number?: string
          requester_id?: string | null
          requester_name?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      purchase_settings: {
        Row: {
          approval_tiers: NonNullable<Json>
          created_at: string
          id: string
          low_score_threshold: number
          price_alert_percent: number
          quotation_due_alert_days: number
          singleton: boolean
          updated_at: string
          weight_delivery: number
          weight_price: number
          weight_punctuality: number
          weight_quality: number
          weight_service: number
        }
        ComputedFields: never
        Insert: {
          approval_tiers?: NonNullable<Json>
          created_at?: string
          id?: string
          low_score_threshold?: number
          price_alert_percent?: number
          quotation_due_alert_days?: number
          singleton?: boolean
          updated_at?: string
          weight_delivery?: number
          weight_price?: number
          weight_punctuality?: number
          weight_quality?: number
          weight_service?: number
        }
        Update: {
          approval_tiers?: NonNullable<Json>
          created_at?: string
          id?: string
          low_score_threshold?: number
          price_alert_percent?: number
          quotation_due_alert_days?: number
          singleton?: boolean
          updated_at?: string
          weight_delivery?: number
          weight_price?: number
          weight_punctuality?: number
          weight_quality?: number
          weight_service?: number
        }
        Relationships: []
      }
      quotation_items: {
        Row: {
          catalog_item_id: string | null
          color: string
          created_at: string
          description: string
          id: string
          position: number
          quantity: number
          quotation_id: string
          request_item_id: string | null
          size_meters: number | null
          specification: string
          unit: string
        }
        ComputedFields: never
        Insert: {
          catalog_item_id?: string | null
          color?: string
          created_at?: string
          description?: string
          id?: string
          position?: number
          quantity?: number
          quotation_id: string
          request_item_id?: string | null
          size_meters?: number | null
          specification?: string
          unit?: string
        }
        Update: {
          catalog_item_id?: string | null
          color?: string
          created_at?: string
          description?: string
          id?: string
          position?: number
          quantity?: number
          quotation_id?: string
          request_item_id?: string | null
          size_meters?: number | null
          specification?: string
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "quotation_items_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "items_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_items_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
        ]
      }
      quotation_responses: {
        Row: {
          available: boolean
          brand: string
          created_at: string
          id: string
          notes: string
          quotation_item_id: string
          quotation_supplier_id: string
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          brand?: string
          created_at?: string
          id?: string
          notes?: string
          quotation_item_id: string
          quotation_supplier_id: string
          unit_price?: number
          updated_at?: string
        }
        Update: {
          available?: boolean
          brand?: string
          created_at?: string
          id?: string
          notes?: string
          quotation_item_id?: string
          quotation_supplier_id?: string
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quotation_responses_quotation_item_id_fkey"
            columns: ["quotation_item_id"]
            isOneToOne: false
            referencedRelation: "quotation_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_responses_quotation_supplier_id_fkey"
            columns: ["quotation_supplier_id"]
            isOneToOne: false
            referencedRelation: "quotation_suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      quotation_suppliers: {
        Row: {
          brand: string
          created_at: string
          delivery_days: number
          discount: number
          freight: number
          id: string
          notes: string
          other_costs: number
          payment_condition: string
          quotation_id: string
          responded_at: string | null
          sent_at: string | null
          sent_by_name: string
          sent_method: string
          status: string
          supplier_id: string
          taxes: number
          updated_at: string
          validity_date: string | null
        }
        ComputedFields: never
        Insert: {
          brand?: string
          created_at?: string
          delivery_days?: number
          discount?: number
          freight?: number
          id?: string
          notes?: string
          other_costs?: number
          payment_condition?: string
          quotation_id: string
          responded_at?: string | null
          sent_at?: string | null
          sent_by_name?: string
          sent_method?: string
          status?: string
          supplier_id: string
          taxes?: number
          updated_at?: string
          validity_date?: string | null
        }
        Update: {
          brand?: string
          created_at?: string
          delivery_days?: number
          discount?: number
          freight?: number
          id?: string
          notes?: string
          other_costs?: number
          payment_condition?: string
          quotation_id?: string
          responded_at?: string | null
          sent_at?: string | null
          sent_by_name?: string
          sent_method?: string
          status?: string
          supplier_id?: string
          taxes?: number
          updated_at?: string
          validity_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quotation_suppliers_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotation_suppliers_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      quotations: {
        Row: {
          created_at: string
          created_by: string | null
          due_date: string | null
          id: string
          notes: string
          quotation_date: string
          quotation_number: string
          request_id: string | null
          status: string
          title: string
          updated_at: string
          user_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          id?: string
          notes?: string
          quotation_date?: string
          quotation_number: string
          request_id?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_name?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          id?: string
          notes?: string
          quotation_date?: string
          quotation_number?: string
          request_id?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "quotations_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "purchase_requests"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
      stock_documents: {
        Row: {
          created_at: string
          doc_date: string | null
          doc_number: string
          doc_series: string
          doc_type: string
          id: string
          kind: string
          movement_date: string
          notes: string
          party: string
          responsible: string
          status: string
          updated_at: string
          user_id: string | null
          user_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          doc_date?: string | null
          doc_number?: string
          doc_series?: string
          doc_type?: string
          id?: string
          kind: string
          movement_date?: string
          notes?: string
          party?: string
          responsible?: string
          status?: string
          updated_at?: string
          user_id?: string | null
          user_name?: string
        }
        Update: {
          created_at?: string
          doc_date?: string | null
          doc_number?: string
          doc_series?: string
          doc_type?: string
          id?: string
          kind?: string
          movement_date?: string
          notes?: string
          party?: string
          responsible?: string
          status?: string
          updated_at?: string
          user_id?: string | null
          user_name?: string
        }
        Relationships: []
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
      stock_inventory_counts: {
        Row: {
          counted_qty: number
          created_at: string
          diff: number
          expected_qty: number
          id: string
          location_id: string | null
          movement_id: string | null
          notes: string
          product_id: string
          reason: string
          user_id: string | null
          user_name: string
        }
        ComputedFields: never
        Insert: {
          counted_qty: number
          created_at?: string
          diff: number
          expected_qty: number
          id?: string
          location_id?: string | null
          movement_id?: string | null
          notes?: string
          product_id: string
          reason?: string
          user_id?: string | null
          user_name?: string
        }
        Update: {
          counted_qty?: number
          created_at?: string
          diff?: number
          expected_qty?: number
          id?: string
          location_id?: string | null
          movement_id?: string | null
          notes?: string
          product_id?: string
          reason?: string
          user_id?: string | null
          user_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_inventory_counts_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "stock_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_inventory_counts_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: false
            referencedRelation: "stock_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_inventory_counts_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "stock_products"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_locations: {
        Row: {
          active: boolean
          code: string
          created_at: string
          description: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          description?: string
          id?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          description?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      stock_movement_packages: {
        Row: {
          created_at: string
          id: string
          location_from: string | null
          location_to: string | null
          movement_id: string
          package_id: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          location_from?: string | null
          location_to?: string | null
          movement_id: string
          package_id: string
          quantity: number
        }
        Update: {
          created_at?: string
          id?: string
          location_from?: string | null
          location_to?: string | null
          movement_id?: string
          package_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "stock_movement_packages_movement_id_fkey"
            columns: ["movement_id"]
            isOneToOne: false
            referencedRelation: "stock_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movement_packages_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "stock_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          balance_after: number
          balance_before: number
          cancelled_at: string | null
          cancelled_by: string | null
          cancels_movement_id: string | null
          created_at: string
          document_id: string | null
          id: string
          mov_type: string
          notes: string
          party: string
          product_id: string
          quantity: number
          reason: string
          user_id: string | null
          user_name: string
        }
        ComputedFields: never
        Insert: {
          balance_after?: number
          balance_before?: number
          cancelled_at?: string | null
          cancelled_by?: string | null
          cancels_movement_id?: string | null
          created_at?: string
          document_id?: string | null
          id?: string
          mov_type: string
          notes?: string
          party?: string
          product_id: string
          quantity: number
          reason?: string
          user_id?: string | null
          user_name?: string
        }
        Update: {
          balance_after?: number
          balance_before?: number
          cancelled_at?: string | null
          cancelled_by?: string | null
          cancels_movement_id?: string | null
          created_at?: string
          document_id?: string | null
          id?: string
          mov_type?: string
          notes?: string
          party?: string
          product_id?: string
          quantity?: number
          reason?: string
          user_id?: string | null
          user_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_cancels_movement_id_fkey"
            columns: ["cancels_movement_id"]
            isOneToOne: false
            referencedRelation: "stock_movements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "stock_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "stock_products"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_packages: {
        Row: {
          created_at: string
          current_qty: number
          entry_date: string
          entry_document_id: string | null
          id: string
          initial_qty: number
          location_id: string | null
          notes: string
          package_code: string
          product_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_qty: number
          entry_date?: string
          entry_document_id?: string | null
          id?: string
          initial_qty: number
          location_id?: string | null
          notes?: string
          package_code: string
          product_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_qty?: number
          entry_date?: string
          entry_document_id?: string | null
          id?: string
          initial_qty?: number
          location_id?: string | null
          notes?: string
          package_code?: string
          product_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_packages_entry_document_id_fkey"
            columns: ["entry_document_id"]
            isOneToOne: false
            referencedRelation: "stock_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_packages_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "stock_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_packages_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "stock_products"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_products: {
        Row: {
          catalog_item_id: string | null
          color: string
          created_at: string
          id: string
          item_name: string
          last_movement_at: string | null
          min_qty: number
          size_meters: number
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          catalog_item_id?: string | null
          color: string
          created_at?: string
          id?: string
          item_name: string
          last_movement_at?: string | null
          min_qty?: number
          size_meters: number
          unit?: string
          updated_at?: string
        }
        Update: {
          catalog_item_id?: string | null
          color?: string
          created_at?: string
          id?: string
          item_name?: string
          last_movement_at?: string | null
          min_qty?: number
          size_meters?: number
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_products_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "items_catalog"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_contacts: {
        Row: {
          created_at: string
          email: string
          id: string
          is_primary: boolean
          name: string
          notes: string
          phone: string
          role: string
          supplier_id: string
          updated_at: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string
          id?: string
          is_primary?: boolean
          name: string
          notes?: string
          phone?: string
          role?: string
          supplier_id: string
          updated_at?: string
          whatsapp?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          is_primary?: boolean
          name?: string
          notes?: string
          phone?: string
          role?: string
          supplier_id?: string
          updated_at?: string
          whatsapp?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_contacts_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_financials: {
        Row: {
          account: string
          agency: string
          bank: string
          created_at: string
          id: string
          notes: string
          pix: string
          supplier_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account?: string
          agency?: string
          bank?: string
          created_at?: string
          id?: string
          notes?: string
          pix?: string
          supplier_id: string
          updated_at?: string
        }
        Update: {
          account?: string
          agency?: string
          bank?: string
          created_at?: string
          id?: string
          notes?: string
          pix?: string
          supplier_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_financials_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: true
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          avg_delivery_days: number
          categories: string[]
          city: string
          cnpj: string
          code: string
          complement: string
          contact_person: string
          created_at: string
          created_by: string | null
          district: string
          email: string
          freight: string
          id: string
          legal_name: string
          min_order: number
          notes: string
          number: string
          payment_condition: string
          payment_term_id: string | null
          phone: string
          region: string
          state: string
          state_registration: string
          status: string
          street: string
          trade_name: string
          updated_at: string
          website: string
          whatsapp: string
          zip_code: string
        }
        ComputedFields: never
        Insert: {
          avg_delivery_days?: number
          categories?: string[]
          city?: string
          cnpj?: string
          code?: string
          complement?: string
          contact_person?: string
          created_at?: string
          created_by?: string | null
          district?: string
          email?: string
          freight?: string
          id?: string
          legal_name: string
          min_order?: number
          notes?: string
          number?: string
          payment_condition?: string
          payment_term_id?: string | null
          phone?: string
          region?: string
          state?: string
          state_registration?: string
          status?: string
          street?: string
          trade_name?: string
          updated_at?: string
          website?: string
          whatsapp?: string
          zip_code?: string
        }
        Update: {
          avg_delivery_days?: number
          categories?: string[]
          city?: string
          cnpj?: string
          code?: string
          complement?: string
          contact_person?: string
          created_at?: string
          created_by?: string | null
          district?: string
          email?: string
          freight?: string
          id?: string
          legal_name?: string
          min_order?: number
          notes?: string
          number?: string
          payment_condition?: string
          payment_term_id?: string | null
          phone?: string
          region?: string
          state?: string
          state_registration?: string
          status?: string
          street?: string
          trade_name?: string
          updated_at?: string
          website?: string
          whatsapp?: string
          zip_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_payment_term_id_fkey"
            columns: ["payment_term_id"]
            isOneToOne: false
            referencedRelation: "payment_terms"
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
        ComputedFields: never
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
        ComputedFields: never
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
      next_purchase_request_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      next_quotation_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      next_stock_entry_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      next_stock_exit_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      next_stock_inventory_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      sp_actor: { Args: Record<PropertyKey, never>; Returns: string }
      sp_adjust: {
        Args: {
          _location: string
          _notes: string
          _product: string
          _qty: number
          _reason: string
        }
        Returns: string
      }
      sp_balance: { Args: { _product: string }; Returns: number }
      sp_cancel_movement: {
        Args: { _movement: string; _reason: string }
        Returns: string
      }
      sp_confirm_entry: { Args: { _doc: Json; _items: Json }; Returns: string }
      sp_confirm_exit: { Args: { _doc: Json; _items: Json }; Returns: string }
      sp_get_product: {
        Args: { _catalog: string; _color: string; _name: string; _size: number }
        Returns: string
      }
      sp_inventory_count: {
        Args: {
          _counted: number
          _location: string
          _notes: string
          _product: string
          _reason: string
        }
        Returns: string
      }
      sp_require_access: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      sp_set_min_qty: {
        Args: { _min: number; _product: string }
        Returns: undefined
      }
      sp_touch_package: { Args: { _pkg: string }; Returns: undefined }
      sp_transfer_package: {
        Args: { _location: string; _notes: string; _package: string }
        Returns: string
      }
      sp_upsert_location: {
        Args: {
          _active: boolean
          _code: string
          _description: string
          _id: string
        }
        Returns: string
      }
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

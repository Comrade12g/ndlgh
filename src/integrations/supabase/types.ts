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
      agent_margin_ledger: {
        Row: {
          agent_id: string
          amount: number
          created_at: string
          created_by: string | null
          currency: string
          entry_type: string
          id: string
          notes: string | null
          purchase_order_id: string | null
          transaction_id: string | null
        }
        ComputedFields: never
        Insert: {
          agent_id: string
          amount: number
          created_at?: string
          created_by?: string | null
          currency?: string
          entry_type: string
          id?: string
          notes?: string | null
          purchase_order_id?: string | null
          transaction_id?: string | null
        }
        Update: {
          agent_id?: string
          amount?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          entry_type?: string
          id?: string
          notes?: string | null
          purchase_order_id?: string | null
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_margin_ledger_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_margin_ledger_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_posts: {
        Row: {
          content_html: string | null
          content_markdown: string | null
          created_at: string | null
          faq_schema: Json | null
          hero_image_alt: string | null
          hero_image_url: string | null
          id: number
          infographic_url: string | null
          language: string | null
          meta_description: string | null
          meta_keywords: string | null
          published_at: string | null
          reading_time: number | null
          received_at: string | null
          slug: string
          tags: string | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          content_html?: string | null
          content_markdown?: string | null
          created_at?: string | null
          faq_schema?: Json | null
          hero_image_alt?: string | null
          hero_image_url?: string | null
          id: number
          infographic_url?: string | null
          language?: string | null
          meta_description?: string | null
          meta_keywords?: string | null
          published_at?: string | null
          reading_time?: number | null
          received_at?: string | null
          slug: string
          tags?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          content_html?: string | null
          content_markdown?: string | null
          created_at?: string | null
          faq_schema?: Json | null
          hero_image_alt?: string | null
          hero_image_url?: string | null
          id?: number
          infographic_url?: string | null
          language?: string | null
          meta_description?: string | null
          meta_keywords?: string | null
          published_at?: string | null
          reading_time?: number | null
          received_at?: string | null
          slug?: string
          tags?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      cargo_releases: {
        Row: {
          customer_id: string | null
          id: string
          package_ids: string[]
          released_at: string
          released_by: string
          shipment_id: string | null
        }
        ComputedFields: never
        Insert: {
          customer_id?: string | null
          id?: string
          package_ids: string[]
          released_at?: string
          released_by: string
          shipment_id?: string | null
        }
        Update: {
          customer_id?: string | null
          id?: string
          package_ids?: string[]
          released_at?: string
          released_by?: string
          shipment_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cargo_releases_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cargo_releases_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      contacts: {
        Row: {
          assigned_to: string | null
          city: string | null
          company: string | null
          country: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          email: string | null
          full_name: string
          id: string
          notes: string | null
          phone: string | null
          source: string | null
          status: Database["public"]["Enums"]["contact_status"]
          type: Database["public"]["Enums"]["contact_type"]
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          city?: string | null
          company?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          email?: string | null
          full_name: string
          id?: string
          notes?: string | null
          phone?: string | null
          source?: string | null
          status?: Database["public"]["Enums"]["contact_status"]
          type?: Database["public"]["Enums"]["contact_type"]
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          assigned_to?: string | null
          city?: string | null
          company?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          email?: string | null
          full_name?: string
          id?: string
          notes?: string | null
          phone?: string | null
          source?: string | null
          status?: Database["public"]["Enums"]["contact_status"]
          type?: Database["public"]["Enums"]["contact_type"]
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contacts_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      container_bookings: {
        Row: {
          cargo_ready_date: string | null
          code: string
          commodity: string
          container_no: string | null
          container_size: string
          created_at: string
          customer_id: string
          delivery_city: string | null
          id: string
          notes: string | null
          origin_city: string
          quantity: number
          shipment_id: string | null
          staff_notes: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cargo_ready_date?: string | null
          code?: string
          commodity: string
          container_no?: string | null
          container_size: string
          created_at?: string
          customer_id?: string
          delivery_city?: string | null
          id?: string
          notes?: string | null
          origin_city: string
          quantity?: number
          shipment_id?: string | null
          staff_notes?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          cargo_ready_date?: string | null
          code?: string
          commodity?: string
          container_no?: string | null
          container_size?: string
          created_at?: string
          customer_id?: string
          delivery_city?: string | null
          id?: string
          notes?: string | null
          origin_city?: string
          quantity?: number
          shipment_id?: string | null
          staff_notes?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "container_bookings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "container_bookings_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_notifications: {
        Row: {
          channel: string
          created_at: string
          customer_id: string | null
          delivery_id: string | null
          event_type: string
          id: string
          invoice_id: string | null
          message: string
          package_id: string | null
          phone: string | null
          shipment_id: string | null
          status: string
          triggered_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          created_at?: string
          customer_id?: string | null
          delivery_id?: string | null
          event_type: string
          id?: string
          invoice_id?: string | null
          message: string
          package_id?: string | null
          phone?: string | null
          shipment_id?: string | null
          status?: string
          triggered_by?: string | null
          updated_at?: string
        }
        Update: {
          channel?: string
          created_at?: string
          customer_id?: string | null
          delivery_id?: string | null
          event_type?: string
          id?: string
          invoice_id?: string | null
          message?: string
          package_id?: string | null
          phone?: string | null
          shipment_id?: string | null
          status?: string
          triggered_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_notifications_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_notifications_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_notifications_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_notifications_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "customer_notifications_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      deliveries: {
        Row: {
          address_line1: string
          address_line2: string | null
          city: string
          code: string
          created_at: string
          created_by: string | null
          customer_id: string | null
          delivered_at: string | null
          driver_id: string | null
          fee_amount: number | null
          fee_currency: string | null
          id: string
          notes: string | null
          pod_photo_urls: string[]
          pod_signature_url: string | null
          pod_signed_by: string | null
          recipient_name: string
          recipient_phone: string
          region: string | null
          scheduled_for: string | null
          status: Database["public"]["Enums"]["delivery_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_line1: string
          address_line2?: string | null
          city?: string
          code?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          delivered_at?: string | null
          driver_id?: string | null
          fee_amount?: number | null
          fee_currency?: string | null
          id?: string
          notes?: string | null
          pod_photo_urls?: string[]
          pod_signature_url?: string | null
          pod_signed_by?: string | null
          recipient_name: string
          recipient_phone: string
          region?: string | null
          scheduled_for?: string | null
          status?: Database["public"]["Enums"]["delivery_status"]
          updated_at?: string
        }
        Update: {
          address_line1?: string
          address_line2?: string | null
          city?: string
          code?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          delivered_at?: string | null
          driver_id?: string | null
          fee_amount?: number | null
          fee_currency?: string | null
          id?: string
          notes?: string | null
          pod_photo_urls?: string[]
          pod_signature_url?: string | null
          pod_signed_by?: string | null
          recipient_name?: string
          recipient_phone?: string
          region?: string | null
          scheduled_for?: string | null
          status?: Database["public"]["Enums"]["delivery_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deliveries_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_packages: {
        Row: {
          delivery_id: string
          package_id: string
        }
        ComputedFields: never
        Insert: {
          delivery_id: string
          package_id: string
        }
        Update: {
          delivery_id?: string
          package_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_packages_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_packages_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
        ]
      }
      excel_sync_log: {
        Row: {
          created_at: string
          error: string | null
          id: string
          rows_synced: number | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          rows_synced?: number | null
          status: string
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          rows_synced?: number | null
          status?: string
        }
        Relationships: []
      }
      fx_rates: {
        Row: {
          created_at: string
          created_by: string | null
          currency: string
          effective_date: string
          id: string
          rate_to_ghs: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          currency: string
          effective_date?: string
          id?: string
          rate_to_ghs: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          currency?: string
          effective_date?: string
          id?: string
          rate_to_ghs?: number
        }
        Relationships: []
      }
      gallery_photos: {
        Row: {
          active: boolean
          category: string
          created_at: string
          created_by: string | null
          id: string
          image_url: string
          is_hero: boolean
          location: string | null
          sort_order: number
          storage_path: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category: string
          created_at?: string
          created_by?: string | null
          id?: string
          image_url: string
          is_hero?: boolean
          location?: string | null
          sort_order?: number
          storage_path?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          image_url?: string
          is_hero?: boolean
          location?: string | null
          sort_order?: number
          storage_path?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      goods_names: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name_en: string
          name_zh: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name_en: string
          name_zh: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name_en?: string
          name_zh?: string
          updated_at?: string
        }
        Relationships: []
      }
      guest_container_bookings: {
        Row: {
          cargo_ready_date: string | null
          code: string
          commodity: string
          container_no: string | null
          container_size: string
          created_at: string
          delivery_city: string | null
          email: string | null
          full_name: string
          id: string
          notes: string | null
          origin_city: string
          phone: string
          quantity: number
          shipment_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cargo_ready_date?: string | null
          code?: string
          commodity: string
          container_no?: string | null
          container_size: string
          created_at?: string
          delivery_city?: string | null
          email?: string | null
          full_name: string
          id?: string
          notes?: string | null
          origin_city: string
          phone: string
          quantity?: number
          shipment_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          cargo_ready_date?: string | null
          code?: string
          commodity?: string
          container_no?: string | null
          container_size?: string
          created_at?: string
          delivery_city?: string | null
          email?: string | null
          full_name?: string
          id?: string
          notes?: string | null
          origin_city?: string
          phone?: string
          quantity?: number
          shipment_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_container_bookings_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      guides: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          description: string
          faqs: NonNullable<Json>
          id: string
          image: string
          image_alt: string
          intro: NonNullable<Json>
          keywords: NonNullable<Json>
          published_at: string | null
          read_minutes: number
          sections: NonNullable<Json>
          seo_title: string
          slug: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          faqs?: NonNullable<Json>
          id?: string
          image?: string
          image_alt?: string
          intro?: NonNullable<Json>
          keywords?: NonNullable<Json>
          published_at?: string | null
          read_minutes?: number
          sections?: NonNullable<Json>
          seo_title?: string
          slug: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          faqs?: NonNullable<Json>
          id?: string
          image?: string
          image_alt?: string
          intro?: NonNullable<Json>
          keywords?: NonNullable<Json>
          published_at?: string | null
          read_minutes?: number
          sections?: NonNullable<Json>
          seo_title?: string
          slug?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      internal_cron_tokens: {
        Row: {
          created_at: string
          name: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          name: string
          token?: string
        }
        Update: {
          created_at?: string
          name?: string
          token?: string
        }
        Relationships: []
      }
      invite_audit_log: {
        Row: {
          created_at: string
          email: string | null
          email_error: string | null
          email_sent_at: string | null
          email_status: string
          id: string
          invite_type: string
          invited_by: string | null
          invited_by_name: string | null
          notes: string | null
          phone: string | null
          reused: boolean
          role: string | null
          target_name: string | null
          target_user_id: string | null
          updated_at: string
          whatsapp_error: string | null
          whatsapp_sent_at: string | null
          whatsapp_status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          email_error?: string | null
          email_sent_at?: string | null
          email_status?: string
          id?: string
          invite_type: string
          invited_by?: string | null
          invited_by_name?: string | null
          notes?: string | null
          phone?: string | null
          reused?: boolean
          role?: string | null
          target_name?: string | null
          target_user_id?: string | null
          updated_at?: string
          whatsapp_error?: string | null
          whatsapp_sent_at?: string | null
          whatsapp_status?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          email_error?: string | null
          email_sent_at?: string | null
          email_status?: string
          id?: string
          invite_type?: string
          invited_by?: string | null
          invited_by_name?: string | null
          notes?: string | null
          phone?: string | null
          reused?: boolean
          role?: string | null
          target_name?: string | null
          target_user_id?: string | null
          updated_at?: string
          whatsapp_error?: string | null
          whatsapp_sent_at?: string | null
          whatsapp_status?: string
        }
        Relationships: []
      }
      invoice_items: {
        Row: {
          amount: number
          created_at: string
          description: string
          id: string
          invoice_id: string
          package_id: string | null
          qty: number
          unit: string | null
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          description: string
          id?: string
          invoice_id: string
          package_id?: string | null
          qty?: number
          unit?: string | null
          unit_price?: number
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string
          id?: string
          invoice_id?: string
          package_id?: string | null
          qty?: number
          unit?: string | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount_paid: number
          billing_review_reason: string | null
          billing_version: number
          created_at: string
          created_by: string | null
          currency: string
          customer_id: string | null
          delivery_id: string | null
          due_date: string | null
          id: string
          is_consolidated: boolean
          issue_date: string
          notes: string | null
          number: string
          shipment_id: string | null
          status: Database["public"]["Enums"]["invoice_status"]
          subtotal: number
          tax: number
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number
          billing_review_reason?: string | null
          billing_version?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          customer_id?: string | null
          delivery_id?: string | null
          due_date?: string | null
          id?: string
          is_consolidated?: boolean
          issue_date?: string
          notes?: string | null
          number?: string
          shipment_id?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          subtotal?: number
          tax?: number
          total?: number
          updated_at?: string
        }
        Update: {
          amount_paid?: number
          billing_review_reason?: string | null
          billing_version?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          customer_id?: string | null
          delivery_id?: string | null
          due_date?: string | null
          id?: string
          is_consolidated?: boolean
          issue_date?: string
          notes?: string | null
          number?: string
          shipment_id?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          subtotal?: number
          tax?: number
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          created_at: string
          email: string
          full_name: string | null
          id: string
          lead_type: string
          message: string | null
          phone: string | null
          source_path: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name?: string | null
          id?: string
          lead_type?: string
          message?: string | null
          phone?: string | null
          source_path?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          lead_type?: string
          message?: string | null
          phone?: string | null
          source_path?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      packages: {
        Row: {
          air_category: string | null
          cbm: number
          created_at: string
          customer_id: string | null
          declared_currency: string | null
          declared_value: number | null
          description: string | null
          external_tracking: string | null
          height_cm: number | null
          id: string
          length_cm: number | null
          notes: string | null
          photos_urls: string[]
          pieces: number
          purchase_order_id: string | null
          rate_category: string | null
          rate_per_cbm: number | null
          rate_unit: string | null
          received_at: string | null
          received_by: string | null
          shipping_mark: string | null
          status: Database["public"]["Enums"]["package_status"]
          supplier_name: string | null
          tracking_code: string
          updated_at: string
          warehouse_code: string | null
          weight_kg: number
          width_cm: number | null
          price_package_line: {
            amount: number
            qty: number
            unit: string
            unit_price: number
          } | null
        }
        ComputedFields: "price_package_line"
        Insert: {
          air_category?: string | null
          cbm?: number
          created_at?: string
          customer_id?: string | null
          declared_currency?: string | null
          declared_value?: number | null
          description?: string | null
          external_tracking?: string | null
          height_cm?: number | null
          id?: string
          length_cm?: number | null
          notes?: string | null
          photos_urls?: string[]
          pieces?: number
          purchase_order_id?: string | null
          rate_category?: string | null
          rate_per_cbm?: number | null
          rate_unit?: string | null
          received_at?: string | null
          received_by?: string | null
          shipping_mark?: string | null
          status?: Database["public"]["Enums"]["package_status"]
          supplier_name?: string | null
          tracking_code?: string
          updated_at?: string
          warehouse_code?: string | null
          weight_kg?: number
          width_cm?: number | null
        }
        Update: {
          air_category?: string | null
          cbm?: number
          created_at?: string
          customer_id?: string | null
          declared_currency?: string | null
          declared_value?: number | null
          description?: string | null
          external_tracking?: string | null
          height_cm?: number | null
          id?: string
          length_cm?: number | null
          notes?: string | null
          photos_urls?: string[]
          pieces?: number
          purchase_order_id?: string | null
          rate_category?: string | null
          rate_per_cbm?: number | null
          rate_unit?: string | null
          received_at?: string | null
          received_by?: string | null
          shipping_mark?: string | null
          status?: Database["public"]["Enums"]["package_status"]
          supplier_name?: string | null
          tracking_code?: string
          updated_at?: string
          warehouse_code?: string | null
          weight_kg?: number
          width_cm?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "packages_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packages_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packages_warehouse_code_fkey"
            columns: ["warehouse_code"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["code"]
          },
        ]
      }
      password_reset_codes: {
        Row: {
          attempts: number
          code_hash: string
          created_at: string
          expires_at: string
          id: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          created_at?: string
          expires_at: string
          id?: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          created_at?: string
          expires_at?: string
          id?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          currency: string
          customer_id: string | null
          id: string
          invoice_id: string | null
          method: Database["public"]["Enums"]["payment_method"]
          notes: string | null
          received_at: string
          received_by: string | null
          reference: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency?: string
          customer_id?: string | null
          id?: string
          invoice_id?: string | null
          method?: Database["public"]["Enums"]["payment_method"]
          notes?: string | null
          received_at?: string
          received_by?: string | null
          reference?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          currency?: string
          customer_id?: string | null
          id?: string
          invoice_id?: string | null
          method?: Database["public"]["Enums"]["payment_method"]
          notes?: string | null
          received_at?: string
          received_by?: string | null
          reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          default_origin: string | null
          full_name: string | null
          id: string
          must_change_password: boolean
          phone: string | null
          shipping_mark: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_origin?: string | null
          full_name?: string | null
          id: string
          must_change_password?: boolean
          phone?: string | null
          shipping_mark?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          default_origin?: string | null
          full_name?: string | null
          id?: string
          must_change_password?: boolean
          phone?: string | null
          shipping_mark?: string
          updated_at?: string
        }
        Relationships: []
      }
      purchase_orders: {
        Row: {
          agent_id: string | null
          code: string
          created_at: string
          created_by: string | null
          currency: string
          customer_id: string | null
          description: string | null
          id: string
          margin_amount: number
          ordered_at: string | null
          proof_url: string | null
          quantity: number | null
          received_at: string | null
          sell_price: number
          sourcing_request_id: string | null
          status: Database["public"]["Enums"]["po_status"]
          supplier_cost: number
          supplier_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          customer_id?: string | null
          description?: string | null
          id?: string
          margin_amount?: number
          ordered_at?: string | null
          proof_url?: string | null
          quantity?: number | null
          received_at?: string | null
          sell_price?: number
          sourcing_request_id?: string | null
          status?: Database["public"]["Enums"]["po_status"]
          supplier_cost?: number
          supplier_id?: string | null
          updated_at?: string
        }
        Update: {
          agent_id?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          customer_id?: string | null
          description?: string | null
          id?: string
          margin_amount?: number
          ordered_at?: string | null
          proof_url?: string | null
          quantity?: number | null
          received_at?: string | null
          sell_price?: number
          sourcing_request_id?: string | null
          status?: Database["public"]["Enums"]["po_status"]
          supplier_cost?: number
          supplier_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_sourcing_request_id_fkey"
            columns: ["sourcing_request_id"]
            isOneToOne: false
            referencedRelation: "sourcing_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_card: {
        Row: {
          active: boolean
          created_at: string
          description: string | null
          id: string
          name: string
          price: number
          section: string
          sort_order: number
          unit: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          name: string
          price: number
          section: string
          sort_order?: number
          unit?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          price?: number
          section?: string
          sort_order?: number
          unit?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      rates: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          currency: string
          destination_code: string | null
          effective_from: string
          id: string
          mode: Database["public"]["Enums"]["shipment_mode"]
          notes: string | null
          origin_code: string | null
          price: number
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          currency?: string
          destination_code?: string | null
          effective_from?: string
          id?: string
          mode: Database["public"]["Enums"]["shipment_mode"]
          notes?: string | null
          origin_code?: string | null
          price: number
          unit: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          currency?: string
          destination_code?: string | null
          effective_from?: string
          id?: string
          mode?: Database["public"]["Enums"]["shipment_mode"]
          notes?: string | null
          origin_code?: string | null
          price?: number
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rates_destination_code_fkey"
            columns: ["destination_code"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "rates_origin_code_fkey"
            columns: ["origin_code"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["code"]
          },
        ]
      }
      sales_referrals: {
        Row: {
          created_at: string
          created_by: string | null
          customer_id: string
          sales_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          customer_id: string
          sales_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          customer_id?: string
          sales_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_referrals_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      service_requests: {
        Row: {
          approximate_amount_or_budget: string | null
          consent_to_contact: boolean
          created_at: string
          email: string | null
          experience_level: string | null
          full_name: string
          id: string
          message: string | null
          phone: string
          preferred_contact_time: string | null
          service_needed: string
          status: string
          supplier_location: string | null
          what_to_buy_or_pay_for: string | null
        }
        ComputedFields: never
        Insert: {
          approximate_amount_or_budget?: string | null
          consent_to_contact: boolean
          created_at?: string
          email?: string | null
          experience_level?: string | null
          full_name: string
          id?: string
          message?: string | null
          phone: string
          preferred_contact_time?: string | null
          service_needed: string
          status?: string
          supplier_location?: string | null
          what_to_buy_or_pay_for?: string | null
        }
        Update: {
          approximate_amount_or_budget?: string | null
          consent_to_contact?: boolean
          created_at?: string
          email?: string | null
          experience_level?: string | null
          full_name?: string
          id?: string
          message?: string | null
          phone?: string
          preferred_contact_time?: string | null
          service_needed?: string
          status?: string
          supplier_location?: string | null
          what_to_buy_or_pay_for?: string | null
        }
        Relationships: []
      }
      shipment_milestones: {
        Row: {
          carrier: string
          carrier_status_code: string
          created_at: string
          description: string | null
          id: string
          standard_milestone: Database["public"]["Enums"]["shipment_milestone"]
        }
        ComputedFields: never
        Insert: {
          carrier: string
          carrier_status_code: string
          created_at?: string
          description?: string | null
          id?: string
          standard_milestone: Database["public"]["Enums"]["shipment_milestone"]
        }
        Update: {
          carrier?: string
          carrier_status_code?: string
          created_at?: string
          description?: string | null
          id?: string
          standard_milestone?: Database["public"]["Enums"]["shipment_milestone"]
        }
        Relationships: []
      }
      shipment_packages: {
        Row: {
          added_at: string
          package_id: string
          shipment_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          package_id: string
          shipment_id: string
        }
        Update: {
          added_at?: string
          package_id?: string
          shipment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shipment_packages_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipment_packages_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      shipments: {
        Row: {
          actual_arrival: string | null
          actual_departure: string | null
          bol_no: string | null
          booking_no: string | null
          carrier: string | null
          code: string
          container_no: string | null
          created_at: string
          created_by: string | null
          current_milestone: Database["public"]["Enums"]["shipment_milestone"]
          destination_warehouse: string | null
          eta: string | null
          eta_last_changed_at: string | null
          etd: string | null
          freight_cost: number | null
          freight_currency: string | null
          id: string
          last_checked_at: string | null
          mode: Database["public"]["Enums"]["shipment_mode"]
          ndl_reference: string | null
          notes: string | null
          origin_warehouse: string | null
          original_eta: string | null
          port_of_discharge: string | null
          port_of_loading: string | null
          seal_no: string | null
          status: Database["public"]["Enums"]["shipment_status"]
          total_cbm: number
          total_weight_kg: number
          updated_at: string
          vessel_or_flight: string | null
        }
        ComputedFields: never
        Insert: {
          actual_arrival?: string | null
          actual_departure?: string | null
          bol_no?: string | null
          booking_no?: string | null
          carrier?: string | null
          code?: string
          container_no?: string | null
          created_at?: string
          created_by?: string | null
          current_milestone?: Database["public"]["Enums"]["shipment_milestone"]
          destination_warehouse?: string | null
          eta?: string | null
          eta_last_changed_at?: string | null
          etd?: string | null
          freight_cost?: number | null
          freight_currency?: string | null
          id?: string
          last_checked_at?: string | null
          mode: Database["public"]["Enums"]["shipment_mode"]
          ndl_reference?: string | null
          notes?: string | null
          origin_warehouse?: string | null
          original_eta?: string | null
          port_of_discharge?: string | null
          port_of_loading?: string | null
          seal_no?: string | null
          status?: Database["public"]["Enums"]["shipment_status"]
          total_cbm?: number
          total_weight_kg?: number
          updated_at?: string
          vessel_or_flight?: string | null
        }
        Update: {
          actual_arrival?: string | null
          actual_departure?: string | null
          bol_no?: string | null
          booking_no?: string | null
          carrier?: string | null
          code?: string
          container_no?: string | null
          created_at?: string
          created_by?: string | null
          current_milestone?: Database["public"]["Enums"]["shipment_milestone"]
          destination_warehouse?: string | null
          eta?: string | null
          eta_last_changed_at?: string | null
          etd?: string | null
          freight_cost?: number | null
          freight_currency?: string | null
          id?: string
          last_checked_at?: string | null
          mode?: Database["public"]["Enums"]["shipment_mode"]
          ndl_reference?: string | null
          notes?: string | null
          origin_warehouse?: string | null
          original_eta?: string | null
          port_of_discharge?: string | null
          port_of_loading?: string | null
          seal_no?: string | null
          status?: Database["public"]["Enums"]["shipment_status"]
          total_cbm?: number
          total_weight_kg?: number
          updated_at?: string
          vessel_or_flight?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shipments_destination_warehouse_fkey"
            columns: ["destination_warehouse"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "shipments_origin_warehouse_fkey"
            columns: ["origin_warehouse"]
            isOneToOne: false
            referencedRelation: "warehouses"
            referencedColumns: ["code"]
          },
        ]
      }
      sourcing_requests: {
        Row: {
          assigned_agent: string | null
          budget_amount: number | null
          budget_currency: string | null
          code: string
          created_at: string
          created_by: string | null
          customer_id: string | null
          description: string | null
          id: string
          status: Database["public"]["Enums"]["sourcing_status"]
          target_country: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_agent?: string | null
          budget_amount?: number | null
          budget_currency?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          description?: string | null
          id?: string
          status?: Database["public"]["Enums"]["sourcing_status"]
          target_country?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          assigned_agent?: string | null
          budget_amount?: number | null
          budget_currency?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          description?: string | null
          id?: string
          status?: Database["public"]["Enums"]["sourcing_status"]
          target_country?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sourcing_requests_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_tracking_registry: {
        Row: {
          package_id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          package_id: string
          token: string
        }
        Update: {
          package_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_tracking_registry_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "packages"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          city: string | null
          contact_name: string | null
          country: string | null
          created_at: string
          created_by: string | null
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
          wechat: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          contact_name?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
          wechat?: string | null
        }
        Update: {
          city?: string | null
          contact_name?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
          wechat?: string | null
        }
        Relationships: []
      }
      transactions: {
        Row: {
          agent_id: string | null
          amount: number
          created_at: string
          created_by: string | null
          currency: string
          customer_id: string | null
          direction: Database["public"]["Enums"]["txn_direction"]
          fx_rate_to_ghs: number | null
          id: string
          invoice_id: string | null
          notes: string | null
          occurred_at: string
          payment_id: string | null
          proof_url: string | null
          purchase_order_id: string | null
          reference: string | null
          supplier_id: string | null
          txn_type: Database["public"]["Enums"]["txn_type"]
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          amount: number
          created_at?: string
          created_by?: string | null
          currency?: string
          customer_id?: string | null
          direction: Database["public"]["Enums"]["txn_direction"]
          fx_rate_to_ghs?: number | null
          id?: string
          invoice_id?: string | null
          notes?: string | null
          occurred_at?: string
          payment_id?: string | null
          proof_url?: string | null
          purchase_order_id?: string | null
          reference?: string | null
          supplier_id?: string | null
          txn_type: Database["public"]["Enums"]["txn_type"]
        }
        Update: {
          agent_id?: string | null
          amount?: number
          created_at?: string
          created_by?: string | null
          currency?: string
          customer_id?: string | null
          direction?: Database["public"]["Enums"]["txn_direction"]
          fx_rate_to_ghs?: number | null
          id?: string
          invoice_id?: string | null
          notes?: string | null
          occurred_at?: string
          payment_id?: string | null
          proof_url?: string | null
          purchase_order_id?: string | null
          reference?: string | null
          supplier_id?: string | null
          txn_type?: Database["public"]["Enums"]["txn_type"]
        }
        Relationships: [
          {
            foreignKeyName: "transactions_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_purchase_order_id_fkey"
            columns: ["purchase_order_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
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
      warehouses: {
        Row: {
          address: string | null
          address_local: string | null
          city: string | null
          code: string
          country: string
          created_at: string
          is_public: boolean
          mark_prefix: string | null
          name: string
          name_local: string | null
          notes: string | null
          phones: string | null
          receiving_hours: string | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          address_local?: string | null
          city?: string | null
          code: string
          country: string
          created_at?: string
          is_public?: boolean
          mark_prefix?: string | null
          name: string
          name_local?: string | null
          notes?: string | null
          phones?: string | null
          receiving_hours?: string | null
          sort_order?: number
        }
        Update: {
          address?: string | null
          address_local?: string | null
          city?: string | null
          code?: string
          country?: string
          created_at?: string
          is_public?: boolean
          mark_prefix?: string | null
          name?: string
          name_local?: string | null
          notes?: string | null
          phones?: string | null
          receiving_hours?: string | null
          sort_order?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_set_shipping_mark: {
        Args: { _mark: string; _user_id: string }
        Returns: string
      }
      create_manual_invoice_draft: {
        Args: {
          _customer_id: string
          _due_date?: string
          _lines: Json
          _notes?: string
          _shipment_id?: string
        }
        Returns: string
      }
      fn_autoinvoice_package_manual: {
        Args: { _package_id: string }
        Returns: undefined
      }
      fn_generate_consolidated_invoice: {
        Args: { _shipment_id: string }
        Returns: string
      }
      generate_ndl_cn_ref: { Args: Record<PropertyKey, never>; Returns: string }
      generate_shipping_mark: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_my_container_booking: {
        Args: { _code: string }
        Returns: {
          actual_arrival: string
          actual_departure: string
          bol_no: string
          cargo_ready_date: string
          carrier: string
          code: string
          commodity: string
          container_no: string
          container_size: string
          created_at: string
          current_milestone: Database["public"]["Enums"]["shipment_milestone"]
          delivery_city: string
          eta: string
          etd: string
          notes: string
          origin_city: string
          quantity: number
          status: string
          vessel_or_flight: string
        }[]
      }
      get_my_ocean_shipments: {
        Args: Record<PropertyKey, never>
        Returns: {
          current_eta: string
          current_milestone: Database["public"]["Enums"]["shipment_milestone"]
          destination_city: string
          eta_last_changed_at: string
          eta_recently_changed: boolean
          ndl_reference: string
          origin_city: string
        }[]
      }
      get_public_shipment_status: {
        Args: { _ref: string }
        Returns: {
          actual_arrival: string
          actual_departure: string
          carrier: string
          cbm: number
          current_eta: string
          current_milestone: Database["public"]["Enums"]["shipment_milestone"]
          destination_city: string
          eta_last_changed_at: string
          eta_recently_changed: boolean
          etd: string
          last_checked_at: string
          matched_mark: string
          mode: Database["public"]["Enums"]["shipment_mode"]
          ndl_reference: string
          origin_city: string
          original_eta: string
          package_count: number
          pieces: number
          received_at: string
          vessel_or_flight: string
          weight_kg: number
        }[]
      }
      get_sales_commission: {
        Args: { _sales_id?: string }
        Returns: {
          commission_usd: number
          customer_id: string
          customer_name: string
          joined_at: string
          sales_id: string
          sales_name: string
          shipped_cbm: number
          shipped_parcels: number
          shipping_mark: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      import_arrival_manifest: {
        Args: {
          _rows: Json
          _status: Database["public"]["Enums"]["package_status"]
        }
        Returns: {
          customer_id: string
          full_name: string
          package_id: string
          phone: string
          result: string
          row_no: number
          shipping_mark: string
          tracking_code: string
        }[]
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      prepare_container_invoices: {
        Args: { _shipment_id: string }
        Returns: string[]
      }
      price_package_line: {
        Args: {
          _pkg: Omit<
            Database["public"]["Tables"]["packages"]["Row"],
            Database["public"]["Tables"]["packages"]["ComputedFields"]
          >
        }
        Returns: {
          amount: number
          qty: number
          unit: string
          unit_price: number
        }[]
      }
      recompute_invoice_totals: {
        Args: { _invoice_id: string }
        Returns: undefined
      }
      record_invoice_payment: {
        Args: {
          _amount: number
          _invoice_id: string
          _method: Database["public"]["Enums"]["payment_method"]
          _notes?: string
          _reference?: string
          _request_id?: string
        }
        Returns: string
      }
      release_container_cargo: {
        Args: {
          _customer_id: string
          _package_ids: string[]
          _shipment_id: string
        }
        Returns: string
      }
      save_invoice_draft: {
        Args: {
          _due_date?: string
          _invoice_id: string
          _lines: Json
          _notes?: string
          _shipment_id?: string
        }
        Returns: undefined
      }
      supplier_tracking_tokens: { Args: { _value: string }; Returns: string[] }
    }
    Enums: {
      app_role:
        | "admin"
        | "ops_warehouse"
        | "sales_accountant"
        | "sourcing_agent"
        | "driver"
        | "customer"
        | "sales"
        | "accountant"
        | "customer_service"
      contact_status: "new" | "active" | "vip" | "dormant" | "blocked"
      contact_type: "lead" | "customer" | "supplier_contact"
      delivery_status:
        | "scheduled"
        | "out_for_delivery"
        | "delivered"
        | "failed"
        | "cancelled"
      invoice_status: "draft" | "sent" | "partial" | "paid" | "void" | "overdue"
      package_status:
        | "expected"
        | "received"
        | "weighed"
        | "loaded"
        | "in_transit"
        | "arrived_gh"
        | "ready_delivery"
        | "delivered"
        | "returned"
        | "lost"
      payment_method:
        | "cash"
        | "bank"
        | "mobile_money"
        | "card"
        | "paystack"
        | "other"
      po_status:
        | "draft"
        | "ordered"
        | "paid"
        | "shipped"
        | "received"
        | "cancelled"
      shipment_milestone:
        | "picked_up"
        | "departed_origin"
        | "in_transit"
        | "arrived_tema"
        | "customs_clearance"
        | "out_for_delivery"
        | "delivered"
      shipment_mode: "sea_lcl" | "sea_fcl" | "air" | "intercity"
      shipment_status:
        | "planning"
        | "loading"
        | "departed"
        | "in_transit"
        | "arrived"
        | "clearing"
        | "cleared"
        | "closed"
        | "cancelled"
      sourcing_status:
        | "requested"
        | "quoted"
        | "approved"
        | "purchased"
        | "shipped"
        | "received"
        | "cancelled"
      txn_direction: "debit" | "credit"
      txn_type:
        | "supplier_payment"
        | "agent_float"
        | "agent_settlement"
        | "margin_receipt"
        | "customer_receipt"
        | "refund"
        | "expense"
        | "transfer"
        | "adjustment"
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
      app_role: [
        "admin",
        "ops_warehouse",
        "sales_accountant",
        "sourcing_agent",
        "driver",
        "customer",
        "sales",
        "accountant",
        "customer_service",
      ],
      contact_status: ["new", "active", "vip", "dormant", "blocked"],
      contact_type: ["lead", "customer", "supplier_contact"],
      delivery_status: [
        "scheduled",
        "out_for_delivery",
        "delivered",
        "failed",
        "cancelled",
      ],
      invoice_status: ["draft", "sent", "partial", "paid", "void", "overdue"],
      package_status: [
        "expected",
        "received",
        "weighed",
        "loaded",
        "in_transit",
        "arrived_gh",
        "ready_delivery",
        "delivered",
        "returned",
        "lost",
      ],
      payment_method: [
        "cash",
        "bank",
        "mobile_money",
        "card",
        "paystack",
        "other",
      ],
      po_status: [
        "draft",
        "ordered",
        "paid",
        "shipped",
        "received",
        "cancelled",
      ],
      shipment_milestone: [
        "picked_up",
        "departed_origin",
        "in_transit",
        "arrived_tema",
        "customs_clearance",
        "out_for_delivery",
        "delivered",
      ],
      shipment_mode: ["sea_lcl", "sea_fcl", "air", "intercity"],
      shipment_status: [
        "planning",
        "loading",
        "departed",
        "in_transit",
        "arrived",
        "clearing",
        "cleared",
        "closed",
        "cancelled",
      ],
      sourcing_status: [
        "requested",
        "quoted",
        "approved",
        "purchased",
        "shipped",
        "received",
        "cancelled",
      ],
      txn_direction: ["debit", "credit"],
      txn_type: [
        "supplier_payment",
        "agent_float",
        "agent_settlement",
        "margin_receipt",
        "customer_receipt",
        "refund",
        "expense",
        "transfer",
        "adjustment",
      ],
    },
  },
} as const

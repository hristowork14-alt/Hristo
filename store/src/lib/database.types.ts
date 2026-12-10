
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "books": {
                  Row: {
                    "accent_color": string | null,"author": string,"cover_path": string | null,"created_at": string,"description": string,"genre_slug": string,"id": string,"is_bestseller": boolean,"is_demo": boolean,"is_featured": boolean,"is_published": boolean,"new_badge": string,"page_count": number | null,"pdf_path": string | null,"price_eur_cents": number,"price_usd_cents": number,"published_at": string | null,"sample_pages": number,"sample_path": string | null,"slug": string,"subtitle": string | null,"tags": (string)[],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accent_color"?: string | null,"author"?: string,"cover_path"?: string | null,"created_at"?: string,"description"?: string,"genre_slug": string,"id"?: string,"is_bestseller"?: boolean,"is_demo"?: boolean,"is_featured"?: boolean,"is_published"?: boolean,"new_badge"?: string,"page_count"?: number | null,"pdf_path"?: string | null,"price_eur_cents"?: number,"price_usd_cents"?: number,"published_at"?: string | null,"sample_pages"?: number,"sample_path"?: string | null,"slug": string,"subtitle"?: string | null,"tags"?: (string)[],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "accent_color"?: string | null,"author"?: string,"cover_path"?: string | null,"created_at"?: string,"description"?: string,"genre_slug"?: string,"id"?: string,"is_bestseller"?: boolean,"is_demo"?: boolean,"is_featured"?: boolean,"is_published"?: boolean,"new_badge"?: string,"page_count"?: number | null,"pdf_path"?: string | null,"price_eur_cents"?: number,"price_usd_cents"?: number,"published_at"?: string | null,"sample_pages"?: number,"sample_path"?: string | null,"slug"?: string,"subtitle"?: string | null,"tags"?: (string)[],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "books_genre_slug_fkey"
      columns: ["genre_slug"]
isOneToOne: false
      referencedRelation: "genres"
      referencedColumns: ["slug"]
    }
                  ]
                },"bundle_items": {
                  Row: {
                    "book_id": string,"bundle_id": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "book_id": string,"bundle_id": string,"position"?: number
                  }
                  Update: {
                    "book_id"?: string,"bundle_id"?: string,"position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "bundle_items_book_id_fkey"
      columns: ["book_id"]
isOneToOne: false
      referencedRelation: "books"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bundle_items_book_id_fkey"
      columns: ["book_id"]
isOneToOne: false
      referencedRelation: "catalog_books"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "bundle_items_bundle_id_fkey"
      columns: ["bundle_id"]
isOneToOne: false
      referencedRelation: "bundles"
      referencedColumns: ["id"]
    }
                  ]
                },"bundles": {
                  Row: {
                    "created_at": string,"description": string,"id": string,"is_demo": boolean,"is_published": boolean,"price_eur_cents": number,"price_usd_cents": number,"slug": string,"sort_order": number,"subtitle": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string,"id"?: string,"is_demo"?: boolean,"is_published"?: boolean,"price_eur_cents": number,"price_usd_cents": number,"slug": string,"sort_order"?: number,"subtitle"?: string | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"id"?: string,"is_demo"?: boolean,"is_published"?: boolean,"price_eur_cents"?: number,"price_usd_cents"?: number,"slug"?: string,"sort_order"?: number,"subtitle"?: string | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"checkout_sessions": {
                  Row: {
                    "completed_at": string | null,"created_at": string,"currency": string,"discount_cents": number,"discount_code": string | null,"discount_code_id": string | null,"email": string,"id": string,"items": NonNullable<Json>,"kind": string,"provider": string,"provider_checkout_id": string | null,"status": string,"subtotal_cents": number,"total_cents": number,"user_id": string,"waiver_accepted_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"created_at"?: string,"currency": string,"discount_cents"?: number,"discount_code"?: string | null,"discount_code_id"?: string | null,"email": string,"id"?: string,"items"?: NonNullable<Json>,"kind": string,"provider": string,"provider_checkout_id"?: string | null,"status"?: string,"subtotal_cents"?: number,"total_cents"?: number,"user_id": string,"waiver_accepted_at"?: string | null
                  }
                  Update: {
                    "completed_at"?: string | null,"created_at"?: string,"currency"?: string,"discount_cents"?: number,"discount_code"?: string | null,"discount_code_id"?: string | null,"email"?: string,"id"?: string,"items"?: NonNullable<Json>,"kind"?: string,"provider"?: string,"provider_checkout_id"?: string | null,"status"?: string,"subtotal_cents"?: number,"total_cents"?: number,"user_id"?: string,"waiver_accepted_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "checkout_sessions_discount_code_id_fkey"
      columns: ["discount_code_id"]
isOneToOne: false
      referencedRelation: "discount_codes"
      referencedColumns: ["id"]
    }
                  ]
                },"contact_messages": {
                  Row: {
                    "created_at": string,"email": string,"id": string,"message": string,"name": string,"subject": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"id"?: string,"message": string,"name": string,"subject"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"id"?: string,"message"?: string,"name"?: string,"subject"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"discount_codes": {
                  Row: {
                    "amount_off_eur_cents": number | null,"amount_off_usd_cents": number | null,"applies_to": string,"code": string,"created_at": string,"description": string | null,"expires_at": string | null,"id": string,"is_active": boolean,"max_redemptions": number | null,"percent_off": number | null,"redemption_count": number,"starts_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_off_eur_cents"?: number | null,"amount_off_usd_cents"?: number | null,"applies_to"?: string,"code": string,"created_at"?: string,"description"?: string | null,"expires_at"?: string | null,"id"?: string,"is_active"?: boolean,"max_redemptions"?: number | null,"percent_off"?: number | null,"redemption_count"?: number,"starts_at"?: string | null
                  }
                  Update: {
                    "amount_off_eur_cents"?: number | null,"amount_off_usd_cents"?: number | null,"applies_to"?: string,"code"?: string,"created_at"?: string,"description"?: string | null,"expires_at"?: string | null,"id"?: string,"is_active"?: boolean,"max_redemptions"?: number | null,"percent_off"?: number | null,"redemption_count"?: number,"starts_at"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"downloads": {
                  Row: {
                    "book_id": string,"created_at": string,"entitlement_id": string | null,"id": string,"subscription_id": string | null,"user_id": string,"via": string
                  }
                  ComputedFields: never
                  Insert: {
                    "book_id": string,"created_at"?: string,"entitlement_id"?: string | null,"id"?: string,"subscription_id"?: string | null,"user_id": string,"via": string
                  }
                  Update: {
                    "book_id"?: string,"created_at"?: string,"entitlement_id"?: string | null,"id"?: string,"subscription_id"?: string | null,"user_id"?: string,"via"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "downloads_book_id_fkey"
      columns: ["book_id"]
isOneToOne: false
      referencedRelation: "books"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "downloads_book_id_fkey"
      columns: ["book_id"]
isOneToOne: false
      referencedRelation: "catalog_books"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "downloads_entitlement_id_fkey"
      columns: ["entitlement_id"]
isOneToOne: false
      referencedRelation: "entitlements"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "downloads_subscription_id_fkey"
      columns: ["subscription_id"]
isOneToOne: false
      referencedRelation: "subscriptions"
      referencedColumns: ["id"]
    }
                  ]
                },"entitlements": {
                  Row: {
                    "book_id": string,"created_at": string,"download_count": number,"download_limit": number | null,"id": string,"order_id": string | null,"revoked_at": string | null,"source": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "book_id": string,"created_at"?: string,"download_count"?: number,"download_limit"?: number | null,"id"?: string,"order_id"?: string | null,"revoked_at"?: string | null,"source"?: string,"user_id": string
                  }
                  Update: {
                    "book_id"?: string,"created_at"?: string,"download_count"?: number,"download_limit"?: number | null,"id"?: string,"order_id"?: string | null,"revoked_at"?: string | null,"source"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "entitlements_book_id_fkey"
      columns: ["book_id"]
isOneToOne: false
      referencedRelation: "books"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "entitlements_book_id_fkey"
      columns: ["book_id"]
isOneToOne: false
      referencedRelation: "catalog_books"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "entitlements_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"genres": {
                  Row: {
                    "description": string | null,"name": string,"slug": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"name": string,"slug": string,"sort_order"?: number
                  }
                  Update: {
                    "description"?: string | null,"name"?: string,"slug"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    
                  ]
                },"order_items": {
                  Row: {
                    "book_id": string | null,"bundle_id": string | null,"id": string,"item_type": string,"order_id": string,"title": string,"unit_price_cents": number
                  }
                  ComputedFields: never
                  Insert: {
                    "book_id"?: string | null,"bundle_id"?: string | null,"id"?: string,"item_type": string,"order_id": string,"title": string,"unit_price_cents"?: number
                  }
                  Update: {
                    "book_id"?: string | null,"bundle_id"?: string | null,"id"?: string,"item_type"?: string,"order_id"?: string,"title"?: string,"unit_price_cents"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_book_id_fkey"
      columns: ["book_id"]
isOneToOne: false
      referencedRelation: "books"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_book_id_fkey"
      columns: ["book_id"]
isOneToOne: false
      referencedRelation: "catalog_books"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_bundle_id_fkey"
      columns: ["bundle_id"]
isOneToOne: false
      referencedRelation: "bundles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "checkout_session_id": string | null,"created_at": string,"currency": string,"discount_cents": number,"discount_code": string | null,"email": string,"id": string,"kind": string,"order_number": string | null,"provider": string,"provider_order_id": string,"provider_payment_id": string | null,"receipt_url": string | null,"refunded_at": string | null,"status": string,"subtotal_cents": number,"tax_cents": number,"test_mode": boolean,"total_cents": number,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "checkout_session_id"?: string | null,"created_at"?: string,"currency": string,"discount_cents"?: number,"discount_code"?: string | null,"email": string,"id"?: string,"kind"?: string,"order_number"?: string | null,"provider": string,"provider_order_id": string,"provider_payment_id"?: string | null,"receipt_url"?: string | null,"refunded_at"?: string | null,"status"?: string,"subtotal_cents"?: number,"tax_cents"?: number,"test_mode"?: boolean,"total_cents"?: number,"user_id"?: string | null
                  }
                  Update: {
                    "checkout_session_id"?: string | null,"created_at"?: string,"currency"?: string,"discount_cents"?: number,"discount_code"?: string | null,"email"?: string,"id"?: string,"kind"?: string,"order_number"?: string | null,"provider"?: string,"provider_order_id"?: string,"provider_payment_id"?: string | null,"receipt_url"?: string | null,"refunded_at"?: string | null,"status"?: string,"subtotal_cents"?: number,"tax_cents"?: number,"test_mode"?: boolean,"total_cents"?: number,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_checkout_session_id_fkey"
      columns: ["checkout_session_id"]
isOneToOne: false
      referencedRelation: "checkout_sessions"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string | null,"email": string,"id": string,"role": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string | null,"email": string,"id": string,"role"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string | null,"email"?: string,"id"?: string,"role"?: string
                  }
                  Relationships: [
                    
                  ]
                },"reviews": {
                  Row: {
                    "body": string,"book_id": string,"created_at": string,"display_name": string | null,"id": string,"rating": number,"title": string | null,"updated_at": string,"user_id": string,"verified_via": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"book_id": string,"created_at"?: string,"display_name"?: string | null,"id"?: string,"rating": number,"title"?: string | null,"updated_at"?: string,"user_id": string,"verified_via"?: string | null
                  }
                  Update: {
                    "body"?: string,"book_id"?: string,"created_at"?: string,"display_name"?: string | null,"id"?: string,"rating"?: number,"title"?: string | null,"updated_at"?: string,"user_id"?: string,"verified_via"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_book_id_fkey"
      columns: ["book_id"]
isOneToOne: false
      referencedRelation: "books"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_book_id_fkey"
      columns: ["book_id"]
isOneToOne: false
      referencedRelation: "catalog_books"
      referencedColumns: ["id"]
    }
                  ]
                },"settings": {
                  Row: {
                    "key": string,"updated_at": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"updated_at"?: string,"value": NonNullable<Json>
                  }
                  Update: {
                    "key"?: string,"updated_at"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"subscriptions": {
                  Row: {
                    "cancel_at_period_end": boolean,"cancel_notified_at": string | null,"created_at": string,"currency": string | null,"current_period_end": string | null,"customer_portal_url": string | null,"email": string | null,"ends_at": string | null,"id": string,"price_cents": number | null,"provider": string,"provider_customer_id": string | null,"provider_subscription_id": string,"started_notified_at": string | null,"status": string,"test_mode": boolean,"update_payment_url": string | null,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_at_period_end"?: boolean,"cancel_notified_at"?: string | null,"created_at"?: string,"currency"?: string | null,"current_period_end"?: string | null,"customer_portal_url"?: string | null,"email"?: string | null,"ends_at"?: string | null,"id"?: string,"price_cents"?: number | null,"provider": string,"provider_customer_id"?: string | null,"provider_subscription_id": string,"started_notified_at"?: string | null,"status": string,"test_mode"?: boolean,"update_payment_url"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "cancel_at_period_end"?: boolean,"cancel_notified_at"?: string | null,"created_at"?: string,"currency"?: string | null,"current_period_end"?: string | null,"customer_portal_url"?: string | null,"email"?: string | null,"ends_at"?: string | null,"id"?: string,"price_cents"?: number | null,"provider"?: string,"provider_customer_id"?: string | null,"provider_subscription_id"?: string,"started_notified_at"?: string | null,"status"?: string,"test_mode"?: boolean,"update_payment_url"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"webhook_events": {
                  Row: {
                    "error": string | null,"event_id": string,"event_name": string,"id": string,"payload": NonNullable<Json>,"processed_at": string | null,"provider": string,"received_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "error"?: string | null,"event_id": string,"event_name": string,"id"?: string,"payload": NonNullable<Json>,"processed_at"?: string | null,"provider": string,"received_at"?: string
                  }
                  Update: {
                    "error"?: string | null,"event_id"?: string,"event_name"?: string,"id"?: string,"payload"?: NonNullable<Json>,"processed_at"?: string | null,"provider"?: string,"received_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "catalog_books": {
                  Row: {
                    "accent_color": string | null,"author": string,"avg_rating": number | null,"cover_path": string | null,"created_at": string,"description": string,"genre_slug": string,"id": string,"is_bestseller": boolean,"is_demo": boolean,"is_featured": boolean,"is_new": boolean | null,"is_published": boolean,"new_badge": string,"page_count": number | null,"pdf_path": string | null,"price_eur_cents": number,"price_usd_cents": number,"published_at": string | null,"review_count": number | null,"sample_pages": number,"sample_path": string | null,"slug": string,"subtitle": string | null,"tags": (string)[],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "books_genre_slug_fkey"
      columns: ["genre_slug"]
isOneToOne: false
      referencedRelation: "genres"
      referencedColumns: ["slug"]
    }
                  ]
                }
          }
          Functions: {
            "admin_best_sellers":
{ Args: { "p_include_test"?: boolean,"p_limit"?: number }; Returns: { "book_id": string,"title": string,"slug": string | null,"cover_path": string | null,"units": number,"usd_cents": number,"eur_cents": number }[]
                           },
"admin_sales_summary":
{ Args: { "p_include_test"?: boolean,"p_tz"?: string }; Returns: Json
                           },
"can_review":
{ Args: { "p_book": string,"p_user": string }; Returns: boolean
                           },
"consume_entitlement_download":
{ Args: { "p_default_limit": number,"p_entitlement": string }; Returns: number
                           },
"has_active_subscription":
{ Args: { "p_user": string }; Returns: boolean
                           },
"setting_int":
{ Args: { "p_default": number,"p_key": string }; Returns: number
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const

export type UserRole = "admin" | "warehouse_staff" | "engineer";
export type RequestStatus = "pending" | "approved" | "rejected" | "fulfilled" | "cancelled";
export type TransactionType = "stock_in" | "stock_out";

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string | null;
          full_name: string | null;
          role: UserRole;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email?: string | null;
          full_name?: string | null;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          email?: string | null;
          full_name?: string | null;
          role?: UserRole;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      projects: {
        Row: {
          id: string;
          name: string;
          code: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          code?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          code?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      materials: {
        Row: {
          id: string;
          sku: string;
          name: string;
          description: string | null;
          unit: string;
          reorder_level: number;
          quantity_on_hand: number;
          default_unit_price: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          sku: string;
          name: string;
          description?: string | null;
          unit?: string;
          reorder_level?: number;
          quantity_on_hand?: number;
          default_unit_price?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          sku?: string;
          name?: string;
          description?: string | null;
          unit?: string;
          reorder_level?: number;
          quantity_on_hand?: number;
          default_unit_price?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      inventory_transactions: {
        Row: {
          id: string;
          material_id: string;
          transaction_type: TransactionType;
          quantity: number;
          reference: string | null;
          project_id: string | null;
          notes: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          material_id: string;
          transaction_type: TransactionType;
          quantity: number;
          reference?: string | null;
          project_id?: string | null;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          material_id?: string;
          transaction_type?: TransactionType;
          quantity?: number;
          reference?: string | null;
          project_id?: string | null;
          notes?: string | null;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      material_requests: {
        Row: {
          id: string;
          title: string;
          project_id: string | null;
          status: RequestStatus;
          requested_by: string;
          reviewed_by: string | null;
          requester_notes: string | null;
          review_notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          project_id?: string | null;
          status?: RequestStatus;
          requested_by: string;
          reviewed_by?: string | null;
          requester_notes?: string | null;
          review_notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          project_id?: string | null;
          status?: RequestStatus;
          requested_by?: string;
          reviewed_by?: string | null;
          requester_notes?: string | null;
          review_notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      material_request_items: {
        Row: {
          id: string;
          request_id: string;
          material_id: string;
          quantity: number;
          quantity_fulfilled: number;
        };
        Insert: {
          id?: string;
          request_id: string;
          material_id: string;
          quantity: number;
          quantity_fulfilled?: number;
        };
        Update: {
          id?: string;
          request_id?: string;
          material_id?: string;
          quantity?: number;
          quantity_fulfilled?: number;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      user_role: UserRole;
      request_status: RequestStatus;
    };
  };
};

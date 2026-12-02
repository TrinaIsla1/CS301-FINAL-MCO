// Creates reusable database operations for a selected table.
import { supabase } from "../lib/supabase";

/** Generic table service used by the admin management pages (subjects, rooms, sections, ...). */
// Receives a table name and select query; returns list, create, update, and status methods.
export function crudService(table: string, select = "*") {
  return {
    // Receives an optional sort column and returns the table's rows.
    async list(orderBy?: string) {
      let q = supabase.from(table).select(select);
      if (orderBy) q = q.order(orderBy, { ascending: true });
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as any[];
    },
    // Receives field values and inserts a new row.
    async create(values: Record<string, unknown>) {
      const { error } = await supabase.from(table).insert(values);
      if (error) throw error;
    },
    // Receives a row ID and new values, then updates that row.
    async update(id: string, values: Record<string, unknown>) {
      const { error } = await supabase.from(table).update(values).eq("id", id);
      if (error) throw error;
    },
    // Receives a row ID and active state, then saves that state.
    async setActive(id: string, is_active: boolean) {
      const { error } = await supabase.from(table).update({ is_active }).eq("id", id);
      if (error) throw error;
    },
  };
}

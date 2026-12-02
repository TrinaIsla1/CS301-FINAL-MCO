import { supabase } from "../lib/supabase";

/** Generic table service used by the admin management pages (subjects, rooms, sections, ...). */
export function crudService(table: string, select = "*") {
  return {
    async list(orderBy?: string) {
      let q = supabase.from(table).select(select);
      if (orderBy) q = q.order(orderBy, { ascending: true });
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as any[];
    },
    async create(values: Record<string, unknown>) {
      const { error } = await supabase.from(table).insert(values);
      if (error) throw error;
    },
    async update(id: string, values: Record<string, unknown>) {
      const { error } = await supabase.from(table).update(values).eq("id", id);
      if (error) throw error;
    },
    async setActive(id: string, is_active: boolean) {
      const { error } = await supabase.from(table).update({ is_active }).eq("id", id);
      if (error) throw error;
    },
  };
}

import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { fetchMySchedule } from "../services/scheduleService";
import type { Semester } from "../types/database";

export function useSemesters() {
  return useQuery({
    queryKey: ["semesters"],
    queryFn: async () => {
      const { data, error } = await supabase.from("semesters").select("*").order("start_date", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Semester[];
    },
  });
}

export function useMySchedule(semesterId?: string) {
  return useQuery({ queryKey: ["my-schedule", semesterId ?? "active"], queryFn: () => fetchMySchedule(semesterId) });
}

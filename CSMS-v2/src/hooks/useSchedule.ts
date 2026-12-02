// Loads semester choices and the signed-in user's schedule.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { fetchMySchedule } from "../services/scheduleService";
import type { Semester } from "../types/database";

// Takes no arguments and returns a query for semesters ordered by start date.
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

// Receives an optional semester ID and returns the signed-in user's schedule query.
export function useMySchedule(semesterId?: string) {
  return useQuery({ queryKey: ["my-schedule", semesterId ?? "active"], queryFn: () => fetchMySchedule(semesterId) });
}

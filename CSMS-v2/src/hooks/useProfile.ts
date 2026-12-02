// Loads the signed-in user's student or instructor record.
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "./useAuth";

/** The signed-in student's own roster record, with program / year / section names. */
// Takes no arguments and returns a query for the signed-in student's roster record.
export function useStudentRecord() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ["student-record", session?.user.id],
    enabled: !!session,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_records")
        .select("*, programs(program_code, program_name), year_levels(year_number, year_name), sections(section_name)")
        .eq("auth_user_id", session!.user.id).maybeSingle();
      if (error) throw error;
      return data as any;
    },
  });
}

/** The signed-in instructor's own record. */
// Takes no arguments and returns a query for the signed-in instructor's record.
export function useInstructorRecord() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ["instructor-record", session?.user.id],
    enabled: !!session,
    queryFn: async () => {
      const { data, error } = await supabase.from("instructors").select("*").eq("auth_user_id", session!.user.id).maybeSingle();
      if (error) throw error;
      return data as any;
    },
  });
}

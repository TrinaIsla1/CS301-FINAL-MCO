// Defines the app's database record shapes and account roles.
export type Role = "admin" | "instructor" | "student";
export type RoomType = "lecture" | "laboratory" | "other";

export interface Profile { id: string; full_name: string; role: Role; email: string | null; is_active: boolean; created_at: string }
export interface Program { id: string; program_code: string; program_name: string; is_active: boolean }
export interface YearLevel { id: string; year_number: number; year_name: string }
export interface Section { id: string; program_id: string; year_level_id: string; section_name: string; is_active: boolean }
export interface Subject {
  id: string; subject_code: string; subject_name: string; units: number; lecture_hours: number; lab_hours: number;
  required_room_type: RoomType | null; program_id: string | null; year_level_id: string | null; is_active: boolean;
}
export interface Room { id: string; room_code: string; room_name: string; building: string | null; capacity: number | null; room_type: RoomType; is_active: boolean }
export interface Semester { id: string; academic_year: string; semester_name: string; start_date: string; end_date: string; is_active: boolean }
export interface Instructor { id: string; instructor_code: string; surname: string; first_name: string; full_name: string; email: string | null; auth_user_id: string | null; department: string | null; is_active: boolean }
export interface StudentRecord {
  id: string; student_number: string; surname: string; first_name: string; full_name: string; program_id: string; year_level_id: string; section_id: string;
  email: string | null; auth_user_id: string | null; is_active: boolean;
}
export interface Schedule {
  id: string; subject_id: string; instructor_id: string; section_id: string; room_id: string; semester_id: string;
  day_of_week: number; start_time: string; end_time: string; is_active: boolean;
}
/** Row returned by the my_schedule() RPC (instructor / student views). */
export interface ScheduleRow {
  id: string; semester_id: string; day_of_week: number; start_time: string; end_time: string;
  subject_code: string; subject_name: string; units: number; instructor_name: string;
  room_code: string; room_name: string; building: string | null;
  section_id: string; section_name: string; program_code: string; year_number: number;
}

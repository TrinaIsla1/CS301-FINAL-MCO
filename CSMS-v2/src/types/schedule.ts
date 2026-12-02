// Defines the data shapes used by timetable cards and conflict messages.
export interface TimetableItem {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  title: string;
  subtitle?: string;
  detail?: string;
}
export interface Conflict { type: "instructor" | "room" | "section"; withId: string; message: string }

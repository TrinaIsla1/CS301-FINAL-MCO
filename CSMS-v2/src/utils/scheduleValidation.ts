// Checks schedule time ranges, room rules, and resource conflicts.
import type { Conflict } from "../types/schedule";
import { SCHOOL_END, SCHOOL_START, formatTime, toMinutes } from "./timeUtils";

export interface ScheduleLike {
  id?: string;
  instructor_id: string;
  room_id: string;
  section_id: string;
  semester_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_active?: boolean;
}

/** Overlap = (newStart < existingEnd) AND (newEnd > existingStart). Back-to-back classes do not overlap. */
// Receives two time ranges and returns whether they overlap.
export function timesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return toMinutes(aStart) < toMinutes(bEnd) && toMinutes(aEnd) > toMinutes(bStart);
}

// Receives partial schedule details and returns a validation message or null.
export function validateBasic(s: Partial<ScheduleLike> & { subject_id?: string }): string | null {
  if (!s.semester_id || !s.subject_id || !s.instructor_id || !s.room_id || !s.section_id)
    return "Select subject, instructor, section, room and semester.";
  if (!s.day_of_week) return "Select a day.";
  if (!s.start_time || !s.end_time) return "Start and end time are required.";
  if (toMinutes(s.start_time) >= toMinutes(s.end_time)) return "Start time must be earlier than end time.";
  if (toMinutes(s.start_time) < toMinutes(SCHOOL_START) || toMinutes(s.end_time) > toMinutes(SCHOOL_END))
    return `Classes must be between ${formatTime(SCHOOL_START)} and ${formatTime(SCHOOL_END)}.`;
  return null;
}

export interface RuleContext {
  subject?: { subject_code: string; required_room_type: string | null; program_id: string | null; year_level_id: string | null };
  section?: { program_id: string; year_level_id: string };
  room?: { room_code: string; room_type: string };
}

/** Cross-entity rules (mirrors validate_schedule() in the database, which is the real guard). */
// Receives subject, section, and room details; returns any rule error or null.
export function validateRules({ subject, section, room }: RuleContext): string | null {
  if (subject && room && subject.required_room_type && subject.required_room_type !== room.room_type)
    return `${subject.subject_code} requires a ${subject.required_room_type} room, but ${room.room_code} is a ${room.room_type} room.`;
  if (subject && section) {
    if (subject.program_id && subject.program_id !== section.program_id)
      return `${subject.subject_code} is not offered for this section's program.`;
    if (subject.year_level_id && subject.year_level_id !== section.year_level_id)
      return `${subject.subject_code} is not offered for this section's year level.`;
  }
  return null;
}

/** Client-side pre-check for friendly messages. The database exclusion constraints are the real guard. */
// Receives a proposed schedule and existing schedules; returns all resource conflicts.
export function findConflicts(candidate: ScheduleLike, existing: ScheduleLike[]): Conflict[] {
  const out: Conflict[] = [];
  for (const e of existing) {
    if (e.is_active === false) continue;
    if (candidate.id && e.id === candidate.id) continue;
    if (e.semester_id !== candidate.semester_id || e.day_of_week !== candidate.day_of_week) continue;
    if (!timesOverlap(candidate.start_time, candidate.end_time, e.start_time, e.end_time)) continue;
    if (e.instructor_id === candidate.instructor_id)
      out.push({ type: "instructor", withId: e.id ?? "", message: "Instructor already has a class at this time." });
    if (e.room_id === candidate.room_id)
      out.push({ type: "room", withId: e.id ?? "", message: "Room is already booked at this time." });
    if (e.section_id === candidate.section_id)
      out.push({ type: "section", withId: e.id ?? "", message: "Section already has a class at this time." });
  }
  return out;
}

/** Maps Postgres errors from the schedules table to readable text. */
// Receives a database error and returns a readable schedule error message.
export function describeScheduleError(err: { code?: string; message?: string; details?: string }): string {
  if (err.code === "23P01") {
    const m = `${err.message ?? ""} ${err.details ?? ""}`;
    if (m.includes("no_instructor_overlap")) return "Conflict: the instructor already has a class at this time.";
    if (m.includes("no_room_overlap")) return "Conflict: the room is already booked at this time.";
    if (m.includes("no_section_overlap")) return "Conflict: the section already has a class at this time.";
    return "Conflict: this time overlaps an existing class.";
  }
  if (err.code === "42501") return "You do not have permission to change schedules.";
  return err.message ?? "Unexpected error.";
}

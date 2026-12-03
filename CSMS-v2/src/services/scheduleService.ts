// Loads and updates schedule records through Supabase.
import { supabase } from '../lib/supabase'
import type { ScheduleRow } from '../types/database'
import { describeScheduleError } from '../utils/scheduleValidation'

export const SCHEDULE_SELECT =
  '*, subjects(subject_code, subject_name, required_room_type), instructors(full_name), ' +
  'rooms(room_code, room_name, room_type), sections(section_name, programs(program_code), year_levels(year_number))'

export interface ScheduleInput {
  subject_id: string
  instructor_id: string
  section_id: string
  room_id: string
  semester_id: string
  day_of_week: number
  start_time: string
  end_time: string
}

// Receives a semester ID and returns its schedule rows in day/time order.
export async function listSchedules(semesterId: string) {
  const { data, error } = await supabase
    .from('schedules')
    .select(SCHEDULE_SELECT)
    .eq('semester_id', semesterId)
    .order('day_of_week')
    .order('start_time')
  if (error) throw error
  return (data ?? []) as any[]
}

// Receives a new schedule and inserts it after database validation.
export async function createSchedule(input: ScheduleInput) {
  const { error } = await supabase.from('schedules').insert(input)
  if (error) throw new Error(describeScheduleError(error))
}

// Receives a schedule ID and new values, then updates the database row.
export async function updateSchedule(id: string, input: ScheduleInput) {
  const { error } = await supabase.from('schedules').update(input).eq('id', id)
  if (error) throw new Error(describeScheduleError(error))
}

// Receives a schedule ID and active state, then updates that row.
export async function setScheduleActive(id: string, is_active: boolean) {
  const { error } = await supabase
    .from('schedules')
    .update({ is_active })
    .eq('id', id)
  if (error) throw new Error(describeScheduleError(error))
}

// Receives a schedule ID and permanently deletes that row.
export async function deleteSchedule(id: string) {
  const { data, error } = await supabase
    .from('schedules')
    .delete()
    .eq('id', id)
    .select('id')
  if (error) throw new Error(describeScheduleError(error))
  // A delete blocked by row level security returns no error and no rows.
  if (!data?.length)
    throw new Error(
      'The schedule was not deleted. You may not have permission to delete it.',
    )
}

/** Instructor / student feed (the server decides which rows the caller may see). */
// Receives an optional semester ID and returns rows allowed for the signed-in user.
export async function fetchMySchedule(
  semesterId?: string,
): Promise<ScheduleRow[]> {
  const { data, error } = await supabase.rpc('my_schedule', {
    p_semester: semesterId ?? null,
  })
  if (error) throw error
  return (data ?? []) as ScheduleRow[]
}

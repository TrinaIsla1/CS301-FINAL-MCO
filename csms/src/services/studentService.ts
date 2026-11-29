import { supabase } from "../lib/supabase";
import { parseCsv } from "../utils/csvUtils";

export interface ImportResult { inserted: number; errors: string[] }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Student numbers from `numbers` that already exist in the roster (queried in chunks to keep URLs short). */
async function existingStudentNumbers(numbers: string[]): Promise<Set<string>> {
  const found = new Set<string>();
  for (let i = 0; i < numbers.length; i += 150) {
    const { data, error } = await supabase.from("student_records").select("student_number").in("student_number", numbers.slice(i, i + 150));
    if (error) throw error;
    data?.forEach((r) => found.add(r.student_number.toLowerCase()));
  }
  return found;
}

/** Imports roster rows. CSV columns: student_number, full_name, email, program_code, year_number, section_name */
export async function importStudentsCsv(text: string): Promise<ImportResult> {
  const rows = parseCsv(text);
  if (rows.length === 0) return { inserted: 0, errors: ["The file has no data rows."] };

  const [programs, years, sections] = await Promise.all([
    supabase.from("programs").select("id, program_code"),
    supabase.from("year_levels").select("id, year_number"),
    supabase.from("sections").select("id, program_id, year_level_id, section_name"),
  ]);
  const loadError = programs.error ?? years.error ?? sections.error;
  if (loadError) throw loadError;

  const errors: string[] = [];
  const seenNumbers = new Map<string, number>();   // student_number -> first line
  const seenEmails = new Map<string, number>();
  const records: Record<string, unknown>[] = [];

  rows.forEach((r, i) => {
    const line = i + 2;
    const program = programs.data!.find((p) => p.program_code.toLowerCase() === (r.program_code ?? "").toLowerCase());
    const year = years.data!.find((y) => String(y.year_number) === r.year_number);
    const section = program && year
      ? sections.data!.find(
          (s) => s.program_id === program.id && s.year_level_id === year.id &&
                 s.section_name.toLowerCase() === (r.section_name ?? "").toLowerCase())
      : undefined;
    if (!r.student_number || !r.full_name || !r.email) { errors.push(`Line ${line}: student_number, full_name and email are required.`); return; }
    if (!EMAIL_RE.test(r.email)) { errors.push(`Line ${line}: "${r.email}" is not a valid email address.`); return; }
    const numKey = r.student_number.toLowerCase(), mailKey = r.email.toLowerCase();
    if (seenNumbers.has(numKey)) { errors.push(`Line ${line}: student number "${r.student_number}" is repeated (first on line ${seenNumbers.get(numKey)}).`); return; }
    if (seenEmails.has(mailKey)) { errors.push(`Line ${line}: email "${r.email}" is repeated (first on line ${seenEmails.get(mailKey)}).`); return; }
    seenNumbers.set(numKey, line); seenEmails.set(mailKey, line);
    if (!program) { errors.push(`Line ${line}: unknown program_code "${r.program_code}".`); return; }
    if (!year) { errors.push(`Line ${line}: unknown year_number "${r.year_number}".`); return; }
    if (!section) { errors.push(`Line ${line}: section "${r.section_name}" does not exist for ${program.program_code} year ${r.year_number}.`); return; }
    records.push({
      student_number: r.student_number,
      full_name: r.full_name,
      email: r.email.toLowerCase(),
      program_id: program.id,
      year_level_id: year.id,
      section_id: section.id,
    });
  });

  if (errors.length > 0) return { inserted: 0, errors }; // all-or-nothing: fix the file, re-upload

  const existing = await existingStudentNumbers(records.map((r) => r.student_number as string));
  if (existing.size > 0) {
    const lines = rows.map((r, i) => (existing.has(r.student_number.toLowerCase()) ? `Line ${i + 2}: student number "${r.student_number}" already exists in the roster.` : null));
    return { inserted: 0, errors: lines.filter((l): l is string => !!l) };
  }

  const { error } = await supabase.from("student_records").insert(records);
  if (error) return { inserted: 0, errors: [error.code === "23505" ? "A student number in the file already exists." : error.message] };
  return { inserted: records.length, errors: [] };
}

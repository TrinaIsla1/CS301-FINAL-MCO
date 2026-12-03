import { useCallback, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Upload } from "lucide-react";
import ResourcePage from "../../components/tables/ResourcePage";
import Button from "../../components/ui/Button";
import Alert from "../../components/ui/Alert";
import { importStudentsCsv, type ImportResult } from "../../services/studentService";
import { STUDENT_CSV_TEMPLATE } from "../../utils/csvUtils";
import { useAccountActions } from "../../hooks/useAccountActions";
import { supabase } from "../../lib/supabase";
import { inputCls } from "../../components/forms/inputStyles";

const cmp = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

/** Program -> year level -> section, then surname and first name A-Z. */
const compareStudents = (a: any, b: any) =>
  cmp(a.programs?.program_code ?? "", b.programs?.program_code ?? "") ||
  (a.year_levels?.year_number ?? 0) - (b.year_levels?.year_number ?? 0) ||
  cmp(a.sections?.section_name ?? "", b.sections?.section_name ?? "") ||
  cmp(a.surname ?? "", b.surname ?? "") ||
  cmp(a.first_name ?? "", b.first_name ?? "");

const groupStudents = (r: any) =>
  `${r.programs?.program_code ?? "No program"} · Year ${r.year_levels?.year_number ?? "?"} · Section ${r.sections?.section_name ?? "?"}`;

export default function Students() {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [failure, setFailure] = useState("");
  const accounts = useAccountActions("student");

  // Program / year / section filters (section choices follow the chosen program and year)
  const [programId, setProgramId] = useState("");
  const [yearId, setYearId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const programs = useQuery({ queryKey: ["students-filter", "programs"], queryFn: async () => {
    const { data, error } = await supabase.from("programs").select("id, program_code").order("program_code"); if (error) throw error; return data ?? []; } });
  const years = useQuery({ queryKey: ["students-filter", "years"], queryFn: async () => {
    const { data, error } = await supabase.from("year_levels").select("id, year_number, year_name").order("year_number"); if (error) throw error; return data ?? []; } });
  const sections = useQuery({ queryKey: ["students-filter", "sections"], queryFn: async () => {
    const { data, error } = await supabase.from("sections").select("id, program_id, year_level_id, section_name"); if (error) throw error; return data ?? []; } });
  const sectionChoices = (sections.data ?? [])
    .filter((s) => (!programId || s.program_id === programId) && (!yearId || s.year_level_id === yearId))
    .sort((a, b) => cmp(a.section_name, b.section_name));
  const rowFilter = useCallback((r: any) =>
    (!programId || r.program_id === programId) && (!yearId || r.year_level_id === yearId) && (!sectionId || r.section_id === sectionId),
  [programId, yearId, sectionId]);
  const filterSelects = (
    <>
      <select aria-label="Program" className={`${inputCls} w-auto!`} value={programId} onChange={(e) => { setProgramId(e.target.value); setSectionId(""); }}>
        <option value="">All programs</option>
        {(programs.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.program_code}</option>)}
      </select>
      <select aria-label="Year level" className={`${inputCls} w-auto!`} value={yearId} onChange={(e) => { setYearId(e.target.value); setSectionId(""); }}>
        <option value="">All years</option>
        {(years.data ?? []).map((y) => <option key={y.id} value={y.id}>{y.year_name}</option>)}
      </select>
      <select aria-label="Section" className={`${inputCls} w-auto!`} value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
        <option value="">All sections</option>
        {sectionChoices.map((s) => <option key={s.id} value={s.id}>{s.section_name}</option>)}
      </select>
      {(programId || yearId || sectionId) && (
        <button type="button" className="text-sm text-teal-700 hover:underline" onClick={() => { setProgramId(""); setYearId(""); setSectionId(""); }}>Clear filters</button>
      )}
    </>
  );

  const onFile = async (file?: File) => {
    if (!file) return;
    setResult(null); setFailure("");
    try {
      const r = await importStudentsCsv(await file.text());
      setResult(r);
      if (r.inserted > 0) qc.invalidateQueries({ queryKey: ["student_records"] });
    } catch (e) { setFailure((e as Error).message); }
    if (fileRef.current) fileRef.current.value = "";
  };

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([STUDENT_CSV_TEMPLATE], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = "student_roster_template.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {result && (result.errors.length > 0
        ? <Alert><div className="font-medium">Import failed – nothing was saved:</div><ul className="mt-1 list-disc pl-5">{result.errors.slice(0, 10).map((e) => <li key={e}>{e}</li>)}</ul>{result.errors.length > 10 && <div className="mt-1 text-xs">…and {result.errors.length - 10} more problem(s).</div>}</Alert>
        : <Alert kind="success">Imported {result.inserted} student record(s).</Alert>)}
      {failure && <Alert>{failure}</Alert>}
      {accounts.dialogs}
      <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      <ResourcePage
        title="Students" subtitle="Add a student (or import a CSV) and their login is created automatically: surname-firstname@nwssu.com with the default student password." table="student_records" orderBy="surname" compare={compareStudents} groupBy={groupStudents} filters={filterSelects} rowFilter={rowFilter} searchPlaceholder="Search name, student no., email…" singular="student" rowActions={accounts.rowAction}
        select="*, programs(program_code), year_levels(year_number), sections(section_name)"
        toolbar={<>
          <Button variant="secondary" onClick={downloadTemplate}><Download className="h-4 w-4" /> Template</Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4" /> Import CSV</Button>
        </>}
        columns={[
          { key: "student_number", label: "Student no." }, { key: "full_name", label: "Name" }, { key: "email", label: "Login email" },
          { key: "program", label: "Program", render: (r) => r.programs?.program_code },
          { key: "year", label: "Year", render: (r) => r.year_levels?.year_number },
          { key: "section", label: "Section", render: (r) => r.sections?.section_name },
          { key: "is_active", label: "Status" },
        ]}
        fields={[
          { name: "student_number", label: "Student number", required: true },
          { name: "surname", label: "Surname", required: true },
          { name: "first_name", label: "First name", required: true },
          { name: "program_id", label: "Program", required: true, lookup: { table: "programs", label: (r) => r.program_code } },
          { name: "year_level_id", label: "Year level", required: true, lookup: { table: "year_levels", label: (r) => r.year_name } },
          { name: "section_id", label: "Section", required: true,
            lookup: { table: "sections", select: "id, section_name, is_active, programs(program_code), year_levels(year_number)",
              label: (r) => `${r.programs?.program_code} ${r.year_levels?.year_number}-${r.section_name}` } },
          { name: "is_active", label: "Eligible / active", type: "checkbox" },
        ]} />
    </div>
  );
}
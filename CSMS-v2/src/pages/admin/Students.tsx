// Shows student records and supports importing roster data from CSV files.
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Download, Upload } from "lucide-react";
import ResourcePage from "../../components/tables/ResourcePage";
import Button from "../../components/ui/Button";
import Alert from "../../components/ui/Alert";
import { importStudentsCsv, type ImportResult } from "../../services/studentService";
import { STUDENT_CSV_TEMPLATE } from "../../utils/csvUtils";
import { useAccountActions } from "../../hooks/useAccountActions";

// Takes no props and returns the student table and CSV import controls.
export default function Students() {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [failure, setFailure] = useState("");
  const accounts = useAccountActions("student");

  // Receives an optional CSV file, imports its rows, and displays the result.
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

  // Takes no arguments and downloads a CSV template for student records.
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
        title="Students" subtitle="Add a student (or import a CSV) and their login is created automatically: surname-firstname@nwssu.com with the default student password." table="student_records" orderBy="student_number" singular="student" rowActions={accounts.rowAction}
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

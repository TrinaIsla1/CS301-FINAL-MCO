// Shows and edits academic semesters.
import ResourcePage from "../../components/tables/ResourcePage";

// Takes no props and returns the semester management table.
export default function Semesters() {
  return (
    <ResourcePage title="Semesters" subtitle="Only one semester can be active at a time." table="semesters" orderBy="start_date" singular="semester"
      allowArchive={false}
      columns={[
        { key: "academic_year", label: "Academic year" }, { key: "semester_name", label: "Semester" },
        { key: "start_date", label: "Start" }, { key: "end_date", label: "End" }, { key: "is_active", label: "Active" },
      ]}
      fields={[
        { name: "academic_year", label: "Academic year (e.g. 2026-2027)", required: true },
        { name: "semester_name", label: "Semester name", required: true },
        { name: "start_date", label: "Start date", type: "date", required: true },
        { name: "end_date", label: "End date", type: "date", required: true },
        { name: "is_active", label: "Active semester (deactivate the current one first)", type: "checkbox", defaultChecked: false },
      ]} />
  );
}

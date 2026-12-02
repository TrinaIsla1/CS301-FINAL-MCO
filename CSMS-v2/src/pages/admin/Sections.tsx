// Shows and edits sections linked to academic programs and year levels.
import ResourcePage from "../../components/tables/ResourcePage";

// Takes no props and returns the section management table.
export default function Sections() {
  return (
    <ResourcePage title="Sections" subtitle="Sections link students to class schedules." table="sections" singular="section"
      select="*, programs(program_code), year_levels(year_number)"
      columns={[
        { key: "program", label: "Program", render: (r) => r.programs?.program_code },
        { key: "year", label: "Year", render: (r) => r.year_levels?.year_number },
        { key: "section_name", label: "Section" },
        { key: "is_active", label: "Status" },
      ]}
      fields={[
        { name: "program_id", label: "Program", required: true, lookup: { table: "programs", label: (r) => `${r.program_code} – ${r.program_name}` } },
        { name: "year_level_id", label: "Year level", required: true, lookup: { table: "year_levels", label: (r) => r.year_name } },
        { name: "section_name", label: "Section name", required: true },
        { name: "is_active", label: "Active", type: "checkbox" },
      ]} />
  );
}

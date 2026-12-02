// Provides management tables for academic programs and year levels.
import ResourcePage from "../../components/tables/ResourcePage";
import PageHeader from "../../components/ui/PageHeader";

// Takes no props and returns the program and year-level tables.
export default function Programs() {
  return (
    <div className="space-y-10">
      <PageHeader title="Programs & Year Levels" subtitle="Academic programs and year-level reference records." />
      <ResourcePage embedded title="Programs" table="programs" orderBy="program_code" singular="program"
        columns={[{ key: "program_code", label: "Code" }, { key: "program_name", label: "Name" }, { key: "is_active", label: "Status" }]}
        fields={[
          { name: "program_code", label: "Program code", required: true },
          { name: "program_name", label: "Program name", required: true },
          { name: "is_active", label: "Active", type: "checkbox" },
        ]} />
      <ResourcePage embedded title="Year levels" table="year_levels" orderBy="year_number" singular="year level" allowArchive={false}
        columns={[{ key: "year_number", label: "Number" }, { key: "year_name", label: "Name" }]}
        fields={[
          { name: "year_number", label: "Year number (1-8)", type: "number", required: true },
          { name: "year_name", label: "Year name", required: true },
        ]} />
    </div>
  );
}

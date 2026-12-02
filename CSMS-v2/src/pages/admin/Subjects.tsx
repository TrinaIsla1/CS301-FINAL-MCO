// Shows and edits subjects and their academic requirements.
import ResourcePage from "../../components/tables/ResourcePage";

// Room types available when setting a subject's room requirement.
const ROOM_TYPES = [{ value: "lecture", label: "Lecture" }, { value: "laboratory", label: "Laboratory" }, { value: "other", label: "Other" }];

// Takes no props and returns the subject management table.
export default function Subjects() {
  return (
    <ResourcePage title="Subjects" table="subjects" orderBy="subject_code" singular="subject"
      select="*, programs(program_code), year_levels(year_number)"
      columns={[
        { key: "subject_code", label: "Code" }, { key: "subject_name", label: "Name" }, { key: "units", label: "Units" },
        { key: "hours", label: "Lec / Lab hrs", render: (r) => `${r.lecture_hours} / ${r.lab_hours}` },
        { key: "required_room_type", label: "Room type" },
        { key: "program", label: "Program", render: (r) => r.programs?.program_code ?? "Shared" },
        { key: "is_active", label: "Status" },
      ]}
      fields={[
        { name: "subject_code", label: "Subject code", required: true },
        { name: "subject_name", label: "Subject name", required: true },
        { name: "units", label: "Units", type: "number", step: "0.5", required: true },
        { name: "lecture_hours", label: "Lecture hours", type: "number", step: "0.5" },
        { name: "lab_hours", label: "Laboratory hours", type: "number", step: "0.5" },
        { name: "required_room_type", label: "Required room type", type: "select", options: ROOM_TYPES, nullable: true },
        { name: "program_id", label: "Program (empty = shared)", nullable: true, lookup: { table: "programs", label: (r) => r.program_code } },
        { name: "year_level_id", label: "Year level", nullable: true, lookup: { table: "year_levels", label: (r) => r.year_name } },
        { name: "is_active", label: "Active", type: "checkbox" },
      ]} />
  );
}

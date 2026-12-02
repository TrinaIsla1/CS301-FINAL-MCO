// Shows instructor records and account actions for administrators.
import ResourcePage from "../../components/tables/ResourcePage";
import { useAccountActions } from "../../hooks/useAccountActions";

// Takes no props and returns the instructor management table.
export default function Instructors() {
  const accounts = useAccountActions("instructor");
  return (
    <div className="space-y-4">
      {accounts.dialogs}
      <ResourcePage title="Instructors" subtitle="Add an instructor and their login is created automatically: surname-firstname@nwssu.com with the default instructor password." table="instructors" orderBy="surname" singular="instructor"
        rowActions={accounts.rowAction}
        columns={[
          { key: "instructor_code", label: "Code" }, { key: "full_name", label: "Name" }, { key: "email", label: "Login email" },
          { key: "department", label: "Department" }, { key: "is_active", label: "Status" },
        ]}
        fields={[
          { name: "instructor_code", label: "Instructor code", required: true },
          { name: "surname", label: "Surname", required: true },
          { name: "first_name", label: "First name", required: true },
          { name: "department", label: "Department" },
          { name: "is_active", label: "Active", type: "checkbox" },
        ]} />
    </div>
  );
}

import ResourcePage from "../../components/tables/ResourcePage";
import Badge from "../../components/ui/Badge";

export default function Instructors() {
  return (
    <ResourcePage title="Instructors" subtitle="The instructor signs up with the email entered here and is linked automatically." table="instructors" orderBy="full_name" singular="instructor"
      columns={[
        { key: "instructor_code", label: "Code" }, { key: "full_name", label: "Name" }, { key: "email", label: "Email" },
        { key: "department", label: "Department" },
        { key: "linked", label: "Account", render: (r) => <Badge tone={r.auth_user_id ? "green" : "amber"}>{r.auth_user_id ? "Linked" : "Not linked"}</Badge> },
        { key: "is_active", label: "Status" },
      ]}
      fields={[
        { name: "instructor_code", label: "Instructor code", required: true },
        { name: "full_name", label: "Full name", required: true },
        { name: "email", label: "Email (used to link the account)", type: "email", required: true },
        { name: "department", label: "Department" },
        { name: "is_active", label: "Active", type: "checkbox" },
      ]} />
  );
}

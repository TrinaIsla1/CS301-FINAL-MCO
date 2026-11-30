import ResourcePage from "../../components/tables/ResourcePage";
import Badge from "../../components/ui/Badge";
import { useAccountActions } from "../../hooks/useAccountActions";

export default function Instructors() {
  const accounts = useAccountActions("instructor");
  return (
    <div className="space-y-4">
      {accounts.dialogs}
      <ResourcePage title="Instructors" subtitle="Add the instructor records, then use Create accounts: each instructor gets their email + a generated initial password (shown once) and must change it at first sign-in." table="instructors" orderBy="full_name" singular="instructor"
        toolbar={accounts.toolbar} rowActions={accounts.rowAction}
        columns={[
          { key: "instructor_code", label: "Code" }, { key: "full_name", label: "Name" }, { key: "email", label: "Email" },
          { key: "department", label: "Department" },
          { key: "linked", label: "Account", render: (r) => <Badge tone={r.auth_user_id ? "green" : "amber"}>{r.auth_user_id ? "Created" : "No account"}</Badge> },
          { key: "is_active", label: "Status" },
        ]}
        fields={[
          { name: "instructor_code", label: "Instructor code", required: true },
          { name: "full_name", label: "Full name", required: true },
          { name: "email", label: "Email (the instructor signs in with this)", type: "email", required: true },
          { name: "department", label: "Department" },
          { name: "is_active", label: "Active", type: "checkbox" },
        ]} />
    </div>
  );
}

// Shows and edits administrator, instructor, and student account settings.
import ResourcePage from '../../components/tables/ResourcePage'

// Takes no props and returns the account management table.
export default function Accounts() {
  return (
    <ResourcePage
      title="Accounts"
      subtitle="Activate / deactivate accounts and set roles."
      table="profiles"
      orderBy="email"
      singular="account"
      allowCreate={false}
      allowDelete={false}
      columns={[
        { key: 'full_name', label: 'Name' },
        { key: 'email', label: 'Email' },
        { key: 'role', label: 'Role' },
        { key: 'is_active', label: 'Status' },
      ]}
      fields={[
        { name: 'full_name', label: 'Full name', required: true },
        {
          name: 'role',
          label: 'Role',
          type: 'select',
          required: true,
          options: [
            { value: 'admin', label: 'Admin' },
            { value: 'instructor', label: 'Instructor' },
            { value: 'student', label: 'Student' },
          ],
        },
        { name: 'is_active', label: 'Active', type: 'checkbox' },
      ]}
    />
  )
}

// Shows and edits classroom records.
import ResourcePage from "../../components/tables/ResourcePage";

// Takes no props and returns the room management table.
export default function Rooms() {
  return (
    <ResourcePage title="Rooms" table="rooms" orderBy="room_code" singular="room"
      columns={[
        { key: "room_code", label: "Code" }, { key: "room_name", label: "Name" }, { key: "building", label: "Building" },
        { key: "capacity", label: "Capacity" }, { key: "room_type", label: "Type" }, { key: "is_active", label: "Status" },
      ]}
      fields={[
        { name: "room_code", label: "Room code", required: true },
        { name: "room_name", label: "Room name", required: true },
        { name: "building", label: "Building / location" },
        { name: "capacity", label: "Capacity", type: "number" },
        { name: "room_type", label: "Room type", type: "select", required: true,
          options: [{ value: "lecture", label: "Lecture" }, { value: "laboratory", label: "Laboratory" }, { value: "other", label: "Other" }] },
        { name: "is_active", label: "Active", type: "checkbox" },
      ]} />
  );
}

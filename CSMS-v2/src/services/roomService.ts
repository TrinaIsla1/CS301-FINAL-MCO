// Exposes shared database operations for room records.
import { crudService } from "./crudService";

export const roomService = crudService("rooms");

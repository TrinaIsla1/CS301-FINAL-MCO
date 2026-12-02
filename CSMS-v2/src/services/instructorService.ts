// Exposes shared database operations for instructor records.
import { crudService } from "./crudService";

export const instructorService = crudService("instructors");

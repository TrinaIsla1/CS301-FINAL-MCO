// Exposes shared database operations for subject records.
import { crudService } from "./crudService";

export const subjectService = crudService("subjects");

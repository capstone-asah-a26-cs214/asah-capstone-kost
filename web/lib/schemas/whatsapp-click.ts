import { z } from "zod";
import { roomCodeSchema } from "./room";

// Body of POST /api/whatsapp-clicks (docs/api-contract.md section 2.4). Field
// names follow the contract. The code is tidied by roomCodeSchema, the same
// rule the repository uses, so " a-01 " and "A-01" count for one room.
export const whatsappClickSchema = z.strictObject({ room_code: roomCodeSchema });

export type WhatsappClickInput = z.output<typeof whatsappClickSchema>;

import { z } from "zod";
import { roomCodeSchema } from "./room";
import { trafficSourceSchema } from "./visit";

// Body of POST /api/whatsapp-clicks (docs/api-contract.md section 2.4; spec
// business-indicators R2.6). Field names follow the contract. The code is
// tidied by roomCodeSchema, the same rule the repository uses, so " a-01 " and
// "A-01" count for one room. `source` is optional from the closed allow-list.
export const whatsappClickSchema = z.strictObject({
  room_code: roomCodeSchema,
  source: trafficSourceSchema.optional(),
});

export type WhatsappClickInput = z.output<typeof whatsappClickSchema>;

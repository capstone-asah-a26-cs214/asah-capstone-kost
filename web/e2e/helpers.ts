import { readFileSync } from "node:fs";
import { getApps, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import sharp from "sharp";
import { roomStateSchema } from "@/lib/schemas/room";
import { E2E_BUCKET, E2E_PROJECT_ID } from "./env";

// Emulator data for the end-to-end tests. Every room here is made up and
// labelled by its code; none is a room of Kost Umik Susi.

function app(): App {
  return getApps()[0] ?? initializeApp({ projectId: E2E_PROJECT_ID });
}

export const db = () => getFirestore(app());

// The photo bucket of the Storage emulator.
export const photoBucket = () => getStorage(app()).bucket(E2E_BUCKET);

export async function clearFirestore(): Promise<void> {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (!host) throw new Error("FIRESTORE_EMULATOR_HOST is not set.");
  const response = await fetch(
    `http://${host}/emulator/v1/projects/${E2E_PROJECT_ID}/databases/(default)/documents`,
    { method: "DELETE" },
  );
  if (!response.ok) throw new Error(`Clearing Firestore failed with HTTP ${response.status}.`);
}

type RoomFields = Record<string, unknown>;

// A stored room document. Its content and verification are checked against
// the same schema the repository uses, so the tests cannot seed a room the
// application would never write.
function roomDocument(fields: RoomFields): RoomFields {
  const now = Timestamp.now();
  const document = {
    name: null,
    roomType: "Standar",
    monthlyPrice: 750000,
    facilities: ["bed", "wardrobe"],
    otherFacilities: [],
    houseLocation: "front",
    hasAc: true,
    status: "unconfirmed",
    statusSource: "manager",
    statusUpdatedAt: now,
    dataSource: "manager",
    verificationStatus: "verified",
    isActive: true,
    photos: [],
    createRequestId: "00000000-0000-4000-8000-000000000000",
    createdAt: now,
    updatedAt: now,
    ...fields,
  };
  const checked = roomStateSchema.safeParse(document);
  if (!checked.success) {
    throw new Error(`Seed room is not valid: ${checked.error.message}`);
  }
  return document;
}

export async function seedRoom(code: string, fields: RoomFields = {}): Promise<void> {
  await db().doc(`rooms/${code}`).set(roomDocument(fields));
}

export async function updateRoomDocument(code: string, fields: RoomFields): Promise<void> {
  await db().doc(`rooms/${code}`).update({ ...fields, updatedAt: Timestamp.now() });
}

// Stores the three derivatives of a made-up photo, as the upload would, and
// returns the photo entry for the room document.
export async function seedPhoto(code: string, photoId: string): Promise<RoomFields> {
  const image = sharp({
    create: { width: 1600, height: 1200, channels: 3, background: "#2f6f8f" },
  });
  const files: Array<[string, Buffer, string]> = [
    ["thumb.webp", await image.clone().resize({ width: 480 }).webp().toBuffer(), "image/webp"],
    ["large.webp", await image.clone().resize({ width: 1280 }).webp().toBuffer(), "image/webp"],
    ["og.jpg", await image.clone().resize(1200, 630).jpeg().toBuffer(), "image/jpeg"],
  ];
  const bucket = getStorage(app()).bucket(E2E_BUCKET);
  for (const [name, data, contentType] of files) {
    await bucket
      .file(`rooms/${code}/${photoId}/${name}`)
      .save(data, { contentType, resumable: false });
  }
  return { id: photoId, altText: null, width: 1280, height: 960, createdAt: Timestamp.now() };
}

export async function seedPhotoFromFile(
  code: string,
  photoId: string,
  filePath: string,
  altText: string | null = null,
): Promise<RoomFields> {
  const image = sharp(readFileSync(filePath));
  const large = await image.clone().resize({ width: 1280, withoutEnlargement: true }).webp().toBuffer({ resolveWithObject: true });
  const files: Array<[string, Buffer, string]> = [
    ["thumb.webp", await image.clone().resize({ width: 480, withoutEnlargement: true }).webp().toBuffer(), "image/webp"],
    ["large.webp", large.data, "image/webp"],
    ["og.jpg", await image.clone().resize(1200, 630, { fit: "cover" }).jpeg().toBuffer(), "image/jpeg"],
  ];
  const bucket = getStorage(app()).bucket(E2E_BUCKET);
  for (const [name, data, contentType] of files) {
    await bucket.file(`rooms/${code}/${photoId}/${name}`).save(data, { contentType, resumable: false });
  }
  return { id: photoId, altText, width: large.info.width, height: large.info.height, createdAt: Timestamp.now() };
}

// The <head> of an HTML document, or "" when it has none.
export function headOf(html: string): string {
  const end = html.indexOf("</head>");
  return end >= 0 ? html.slice(0, end) : "";
}

export function metaContent(html: string, attribute: "name" | "property", key: string): string | null {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    if (new RegExp(`\\b${attribute}="${key}"`, "i").test(tag)) {
      return tag.match(/\bcontent="([^"]*)"/i)?.[1] ?? null;
    }
  }
  return null;
}

export function titleOf(html: string): string | null {
  return html.match(/<title>([^<]*)<\/title>/)?.[1] ?? null;
}

export function canonicalOf(html: string): string | null {
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    if (/\brel="canonical"/i.test(tag)) return tag.match(/\bhref="([^"]*)"/i)?.[1] ?? null;
  }
  return null;
}

// HTML-escaped text as Next.js writes it in attributes.
export function unescapeHtml(text: string): string {
  return text.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'");
}

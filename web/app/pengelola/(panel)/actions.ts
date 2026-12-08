"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { simulateRoomPriceActionSchema } from "@/lib/price-estimate";
import {
  faqActiveActionSchema,
  faqCreateSchema,
  faqUpdateActionSchema,
  faqVerificationActionSchema,
} from "@/lib/schemas/faq";
import { kostProfileSchema } from "@/lib/schemas/kost-profile";
import { createMaintenanceLogSchema, updateMaintenanceStatusSchema } from "@/lib/schemas/maintenance-log";
import {
  deletePhotoActionSchema,
  reorderPhotosActionSchema,
  setPhotoAltTextActionSchema,
} from "@/lib/schemas/photo";
import {
  createRoomActionSchema,
  roomCodeActionSchema,
  roomCodeSchema,
  setRoomStatusActionSchema,
  updateRoomActionSchema,
} from "@/lib/schemas/room";
import { adminAction } from "@/lib/server/admin-action";
import { destroySession, SIGN_IN_PATH, SIGNED_OUT_THIS_DEVICE_PATH } from "@/lib/server/auth";
import {
  createFaqEntry,
  setFaqActive,
  setFaqVerification,
  updateFaqEntry,
} from "@/lib/server/faq";
import { saveKostProfile } from "@/lib/server/kost-profile";
import { createMaintenanceLog, updateMaintenanceStatus } from "@/lib/server/maintenance-logs";
import { deleteRoomPhotoFiles } from "@/lib/server/photo-store";
import { simulateRoomMarketPrice } from "@/lib/server/price-prediction";
import {
  revalidateAfterFaqChange,
  revalidateAfterKostProfileChange,
  revalidateAfterMaintenanceChange,
  revalidateAfterRoomChange,
  revalidateNothing,
} from "@/lib/server/revalidate";
import {
  createRoom,
  deactivateRoom,
  reactivateRoom,
  removeRoomPhoto,
  reorderRoomPhotos,
  setRoomPhotoAltText,
  setRoomStatus,
  updateRoom,
} from "@/lib/server/rooms";

// Server Actions of the manager panel (9.1). Every export is made with
// adminAction(); the guard test of task 30 calls each one without a valid
// session and fails for an export that adminAction() did not make.

// Nothing in the catalogue changes when signing out.
const nothingToRevalidate = () => {};

// Sign-out (8.6, 8.17, T24, T25). Revokes every session of the account,
// removes the cookie of this browser, and goes to the sign-in page. When
// revoking fails, or Authentication cannot check the session at all, only
// this device is signed out and the sign-in page says so. The input is
// ignored: a form sends FormData, a button sends nothing.
export const signOut = adminAction(
  z.unknown(),
  async (_input, session) => {
    const { revoked } = await destroySession(session.uid);
    redirect(revoked ? SIGN_IN_PATH : SIGNED_OUT_THIS_DEVICE_PATH);
  },
  nothingToRevalidate,
  { signOutWhenAuthUnavailable: true },
);

// Room actions (room-management task 7). None redirects: the page moves on
// itself after a success (project-foundation 9.11). Each handler gives back
// the code of the room, so the catalogue, the room page, and the panel are
// refreshed through revalidateAfterRoomChange (R9.3, T39).

// Adds a draft room, with both sources "manager" only (R2, K1).
export const createRoomAction = adminAction(
  createRoomActionSchema,
  async (input) => createRoom(input),
  revalidateAfterRoomChange,
);

// Changes the fields of a room other than its status and sources (R3, R5,
// K1). The sources cannot be sent, so a simulated room keeps its labels.
export const updateRoomAction = adminAction(
  updateRoomActionSchema,
  async ({ code, patch }) => {
    await updateRoom(code, patch);
    return { code };
  },
  revalidateAfterRoomChange,
);

// Changes the status, with the status source rule of the repository (R4),
// and the date an occupied room is free again (catalog-reach R2).
export const setRoomStatusAction = adminAction(
  setRoomStatusActionSchema,
  async ({ code, status, availableFrom }) => {
    await setRoomStatus(code, status, availableFrom ?? null);
    return { code };
  },
  revalidateAfterRoomChange,
);

// Takes a room out of the catalogue; the document stays (R6.1 to R6.3).
export const deactivateRoomAction = adminAction(
  roomCodeActionSchema,
  async ({ code }) => {
    await deactivateRoom(code);
    return { code };
  },
  revalidateAfterRoomChange,
);

// Makes an inactive room active again as unconfirmed (R6.4 to R6.7).
export const reactivateRoomAction = adminAction(
  roomCodeActionSchema,
  async ({ code }) => {
    await reactivateRoom(code);
    return { code };
  },
  revalidateAfterRoomChange,
);

// Photo actions (room-management task 8). Uploading stays in the route
// handler of project-foundation 11.1.

// Deletes a photo (R8.1 to R8.3, K4): the entry first, in a transaction,
// then its three stored objects. Firestore failing at the first step is a
// failed result and the photo stays. A failure at the second step is only
// logged, with the kind of error and without the room code or photo ID, and
// the action still succeeds: /foto serves only listed photos, so the
// objects left behind are never shown (KP5). An ID that is not listed is a
// success without touching the objects, so a repeat is safe.
export const deletePhotoAction = adminAction(
  deletePhotoActionSchema,
  async ({ code, photoId }) => {
    const { removed } = await removeRoomPhoto(code, photoId);
    // removeRoomPhoto has found the room, so the tidied code is valid.
    const roomCode = roomCodeSchema.parse(code);
    if (removed) {
      try {
        await deleteRoomPhotoFiles(roomCode, photoId);
      } catch (error) {
        console.error(
          `Photo delete: the entry is gone, but its stored objects could not be removed (${error instanceof Error ? error.name : typeof error}).`,
        );
      }
    }
    return { code: roomCode };
  },
  revalidateAfterRoomChange,
);

// Puts the photos in a new order; the first is the cover (R8.4 to R8.6).
export const reorderPhotosAction = adminAction(
  reorderPhotosActionSchema,
  async ({ code, photoIds }) => {
    await reorderRoomPhotos(code, photoIds);
    return { code };
  },
  revalidateAfterRoomChange,
);

// Changes the alternative text of one photo (R8.7).
export const setPhotoAltTextAction = adminAction(
  setPhotoAltTextActionSchema,
  async ({ code, photoId, altText }) => {
    await setRoomPhotoAltText(code, photoId, altText);
    return { code };
  },
  revalidateAfterRoomChange,
);

// Saves siteSettings/kostProfile for manager-only market price estimation
// (price-prediction Tahap 2).
export const saveKostProfileAction = adminAction(
  kostProfileSchema,
  async (input) => saveKostProfile(input),
  revalidateAfterKostProfileChange,
);

// Runs a read-only what-if market price simulation (zero Firestore writes).
export const simulateRoomPriceAction = adminAction(
  simulateRoomPriceActionSchema,
  async ({ code, overrides }) => simulateRoomMarketPrice(code, overrides),
  revalidateNothing,
);

// FAQ management actions (spec kost-faq R2.3, R2.4).
export const createFaqEntryAction = adminAction(
  faqCreateSchema,
  async (input) => createFaqEntry(input),
  revalidateAfterFaqChange,
);

export const updateFaqEntryAction = adminAction(
  faqUpdateActionSchema,
  async (input) => updateFaqEntry(input),
  revalidateAfterFaqChange,
);

export const setFaqVerificationAction = adminAction(
  faqVerificationActionSchema,
  async (input) => setFaqVerification(input),
  revalidateAfterFaqChange,
);

export const setFaqActiveAction = adminAction(
  faqActiveActionSchema,
  async (input) => setFaqActive(input),
  revalidateAfterFaqChange,
);

// Room maintenance notes (spec maintenance-log R1 to R3). Manager-only; never
// shown publicly or sent to kost-ml.
export const createMaintenanceLogAction = adminAction(
  createMaintenanceLogSchema,
  async (input) => createMaintenanceLog(input),
  revalidateAfterMaintenanceChange,
);

export const updateMaintenanceStatusAction = adminAction(
  updateMaintenanceStatusSchema,
  async (input) => updateMaintenanceStatus(input),
  revalidateAfterMaintenanceChange,
);

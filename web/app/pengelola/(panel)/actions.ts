"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import {
  createRoomActionSchema,
  roomCodeActionSchema,
  setRoomStatusActionSchema,
  updateRoomActionSchema,
} from "@/lib/schemas/room";
import { adminAction } from "@/lib/server/admin-action";
import { destroySession, SIGN_IN_PATH, SIGNED_OUT_THIS_DEVICE_PATH } from "@/lib/server/auth";
import { revalidateAfterRoomChange } from "@/lib/server/revalidate";
import { createRoom, deactivateRoom, reactivateRoom, setRoomStatus, updateRoom } from "@/lib/server/rooms";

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

// Changes the status, with the status source rule of the repository (R4).
export const setRoomStatusAction = adminAction(
  setRoomStatusActionSchema,
  async ({ code, status }) => {
    await setRoomStatus(code, status);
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

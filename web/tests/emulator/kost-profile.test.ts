import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { getKostProfile, KOST_PROFILE_DOC_ID, saveKostProfile, SITE_SETTINGS_COLLECTION } from "@/lib/server/kost-profile";
import { simulateRoomMarketPrice } from "@/lib/server/price-prediction";
import { createRoom, getAdminRoom, getPublicRoom, updateRoom } from "@/lib/server/rooms";
import { clearFirestore, emulatorContents, TEST_ENV } from "./helpers";

const REQUEST_ID = "8f2a7c1d-5b6e-4a9f-8c3d-1e0b2a4c6d8e";

let mlServer: Server | null = null;
let mlUrl = "";

beforeAll(async () => {
  Object.assign(process.env, TEST_ENV, {
    KOST_MAP_LAT: "-7.31",
    KOST_MAP_LNG: "112.78",
  });
  mlServer = createServer((req, res) => {
    req.resume();
    req.on("end", () => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          predicted_price: 1_300_000,
          lower_bound: 1_078_000,
          upper_bound: 1_522_000,
          cv_mape_pct: 17.1,
          model_version: "4.0.0",
          resolved_subdistrict: "Rungkut",
          assumed_absent_features: [],
        }),
      );
    });
  });
  await new Promise<void>((resolve) => mlServer!.listen(0, "127.0.0.1", resolve));
  const { port } = mlServer.address() as AddressInfo;
  mlUrl = `http://127.0.0.1:${port}`;
  process.env.ML_BASE_URL = mlUrl;
});

afterAll(async () => {
  if (mlServer) {
    mlServer.closeAllConnections();
    await new Promise<void>((resolve) => mlServer!.close(() => resolve()));
  }
});

beforeEach(async () => {
  await clearFirestore();
});

describe("siteSettings/kostProfile & optional room dimensions (emulator)", () => {
  it("returns null before creation, saves and reads back kostProfile, and validates invalid input", async () => {
    expect(await getKostProfile()).toBeNull();

    const saved = await saveKostProfile({
      gender: "putri",
      electricityIncluded: "tidak",
      sharedFacilities: ["motorcycle_parking", "car_parking"],
      nearestCampus: "UPN_Veteran",
      distNearestCampusKm: 1.5,
    });
    expect(saved.gender).toBe("putri");
    expect(saved.sharedFacilities).toEqual(["car_parking", "motorcycle_parking"]);
    expect(saved.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    const readBack = await getKostProfile();
    expect(readBack).toEqual(saved);

    const contents = await emulatorContents();
    expect(Object.keys(contents.documents)).toContain(`${SITE_SETTINGS_COLLECTION}/${KOST_PROFILE_DOC_ID}`);

    await expect(
      saveKostProfile({
        gender: "invalid",
        electricityIncluded: "tidak",
        sharedFacilities: [],
        nearestCampus: null,
        distNearestCampusKm: null,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  // The public part changed on 4 December 2026 (public-catalog R2.12): the
  // size is public, so PublicRoom now carries the same values.
  it("reads legacy rooms without dimensions as null and gives the stored dimensions on AdminRoom and PublicRoom", async () => {
    await createRoom({
      code: "DIM-01",
      requestId: REQUEST_ID,
      name: "Kamar uji dimensi",
      roomType: "Standar",
      monthlyPrice: 1_100_000,
      facilities: ["bed", "hot_water"],
      otherFacilities: [],
      houseLocation: "front",
      hasAc: true,
      statusSource: "manager",
      dataSource: "manager",
    });

    const initialAdmin = await getAdminRoom("DIM-01");
    expect(initialAdmin?.roomLengthM).toBeNull();
    expect(initialAdmin?.roomWidthM).toBeNull();
    await updateRoom("DIM-01", { verificationStatus: "verified" });
    const initialPublic = await getPublicRoom("DIM-01");
    expect(initialPublic?.roomLengthM).toBeNull();
    expect(initialPublic?.roomWidthM).toBeNull();

    await updateRoom("DIM-01", {
      roomLengthM: 3.5,
      roomWidthM: 4,
      verificationStatus: "verified",
    });

    const updatedAdmin = await getAdminRoom("DIM-01");
    expect(updatedAdmin?.roomLengthM).toBe(3.5);
    expect(updatedAdmin?.roomWidthM).toBe(4);
    expect(updatedAdmin?.facilities).toEqual(["bed", "hot_water"]);

    const publicRoom = await getPublicRoom("DIM-01");
    expect(publicRoom).not.toBeNull();
    expect(publicRoom?.facilities).toEqual(["Kasur", "Air panas"]);
    expect(publicRoom?.roomLengthM).toBe(3.5);
    expect(publicRoom?.roomWidthM).toBe(4);
  });

  it("runs simulateRoomMarketPrice without writing anything to Firestore", async () => {
    await createRoom({
      code: "SIM-01",
      requestId: REQUEST_ID,
      name: null,
      roomType: "Standar",
      monthlyPrice: 1_100_000,
      roomLengthM: 3,
      roomWidthM: 4,
      facilities: ["bed"],
      otherFacilities: [],
      houseLocation: "back",
      hasAc: false,
      statusSource: "manager",
      dataSource: "manager",
    });
    await saveKostProfile({
      gender: "putri",
      electricityIncluded: "tidak",
      sharedFacilities: [],
      nearestCampus: "UPN_Veteran",
      distNearestCampusKm: 1.5,
    });

    const before = await emulatorContents();
    const sim = await simulateRoomMarketPrice("SIM-01", {
      hasAc: true,
      private_bathroom: true,
      hot_water: true,
      tv: false,
      car_parking: true,
    });
    const after = await emulatorContents();

    expect(sim.status).toBe("ready");
    if (sim.status === "ready") {
      expect(sim.prediction.predictedPrice).toBe(1_300_000);
      expect(sim.position).toBe("within");
    }
    expect(after).toEqual(before);
  });
});

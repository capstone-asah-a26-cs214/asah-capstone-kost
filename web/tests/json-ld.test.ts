import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JsonLd } from "@/components/catalog/json-ld";
import { homeJsonLd, roomJsonLd, serializeJsonLd } from "@/lib/server/json-ld";
import type { PublicRoom } from "@/lib/server/rooms";
import { sitemapEntries } from "@/lib/server/seo";
import { webCodeFiles } from "./helpers/panel-actions";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// catalog-reach task 10 (R6, R7; CR6, CR7, CR10): schema.org structured data
// and the sitemap. Made-up base URL, address, rooms, and prices.

const BASE = "https://kost.example.test";
const ADDRESS = "Jalan Contoh 1, alamat buatan";
// U+2028 and U+2029, built from char codes so this file holds no invisible
// characters.
const LINE_SEPARATOR = String.fromCharCode(0x2028);
const PARAGRAPH_SEPARATOR = String.fromCharCode(0x2029);

function room(fields: Partial<PublicRoom> = {}): PublicRoom {
  return {
    code: "UJI-1",
    name: null,
    roomType: "Standar",
    monthlyPrice: 900_000,
    facilities: ["Kasur"],
    houseLocation: "front",
    hasAc: true,
    status: "available",
    statusUpdatedAt: "2026-12-01T03:00:00.000Z",
    roomLengthM: null,
    roomWidthM: null,
    availableFrom: null,
    photos: [],
    isDataSimulated: false,
    isStatusSimulated: false,
    ...fields,
  };
}

// The structure checks a validator would make for the types used here.
function expectThing(value: Record<string, unknown>, type: string | string[]) {
  expect(value["@context"]).toBe("https://schema.org");
  expect(value["@type"]).toEqual(type);
  expect(typeof value.name).toBe("string");
  expect(String(value.url).startsWith(`${BASE}/`)).toBe(true);
}

// The JSON a crawler reads back from the rendered script element.
function parsedFromHtml(html: string): unknown {
  const match = /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  expect(match).not.toBeNull();
  return JSON.parse(match![1]);
}

describe("homeJsonLd (R7.1, CR6)", () => {
  it("is a LodgingBusiness with name, URL, and postal address only", () => {
    const data = homeJsonLd({ baseUrl: BASE, name: "Kost Contoh", address: ADDRESS, city: "Surabaya" });
    expectThing(data, "LodgingBusiness");
    expect(data.address).toEqual({
      "@type": "PostalAddress",
      streetAddress: ADDRESS,
      addressLocality: "Surabaya",
      addressCountry: "ID",
    });
    expect(Object.keys(data).sort()).toEqual(["@context", "@type", "address", "name", "url"]);
    expect(JSON.stringify(data)).not.toMatch(/telephone|geo|latitude|longitude|hasMap|maps/i);
  });
});

describe("roomJsonLd (R7.2, R7.4, CR7, CR10)", () => {
  it("is a Product and Room with an IDR monthly offer, InStock when available", () => {
    const data = roomJsonLd(room({ photos: [{ id: "f1", altText: null, width: 1280, height: 960 }] }), BASE);
    expectThing(data, ["Product", "Room"]);
    expect(data.url).toBe(`${BASE}/kamar/UJI-1`);
    expect(data.image).toBe(`${BASE}/foto/UJI-1/f1/large.webp`);
    expect(data.offers).toEqual({
      "@type": "Offer",
      url: `${BASE}/kamar/UJI-1`,
      priceCurrency: "IDR",
      price: 900_000,
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price: 900_000,
        priceCurrency: "IDR",
        unitCode: "MON",
        referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitCode: "MON" },
      },
      availability: "https://schema.org/InStock",
    });
    expect(data).not.toHaveProperty("floorSize");
  });

  it("adds the floor size in square meters when the size is recorded", () => {
    expect(roomJsonLd(room({ roomLengthM: 3, roomWidthM: 4 }), BASE).floorSize).toEqual({
      "@type": "QuantitativeValue",
      value: 12,
      unitCode: "MTK",
    });
  });

  it("is OutOfStock for an occupied room, with availabilityStarts only for a date in effect", () => {
    const withDate = roomJsonLd(room({ status: "occupied", availableFrom: "2027-01-12" }), BASE).offers as Record<
      string,
      unknown
    >;
    expect(withDate.availability).toBe("https://schema.org/OutOfStock");
    expect(withDate.availabilityStarts).toBe("2027-01-12");
    const noDate = roomJsonLd(room({ status: "occupied" }), BASE).offers as Record<string, unknown>;
    expect(noDate).not.toHaveProperty("availabilityStarts");
  });

  it.each([
    ["unconfirmed", room({ status: "unconfirmed" })],
    ["a simulated status", room({ isStatusSimulated: true })],
  ])("never states availability for %s", (_, value) => {
    expect(roomJsonLd(value, BASE).offers).not.toHaveProperty("availability");
  });

  it("holds only the allowed keys, without sources or simulation flags", () => {
    const data = roomJsonLd(
      room({ roomLengthM: 3, roomWidthM: 4, photos: [{ id: "f1", altText: null, width: 1, height: 1 }] }),
      BASE,
    );
    expect(Object.keys(data).sort()).toEqual(["@context", "@type", "floorSize", "image", "name", "offers", "url"]);
    expect(JSON.stringify(data)).not.toMatch(
      /isDataSimulated|isStatusSimulated|dataSource|statusSource|createRequestId|facilities/,
    );
  });
});

describe("serializeJsonLd and the script element (R7.3)", () => {
  it("escapes text that could close the script element, and parses back to the same value", () => {
    const value = {
      name: '</script><script>alert("x")</script>',
      address: `A & B > C ${LINE_SEPARATOR} D ${PARAGRAPH_SEPARATOR}`,
    };
    const text = serializeJsonLd(value);
    for (const character of ["<", ">", "&", LINE_SEPARATOR, PARAGRAPH_SEPARATOR]) {
      expect(text.includes(character), character).toBe(false);
    }
    expect(text).toContain("\\u003c/script\\u003e");
    expect(JSON.parse(text)).toEqual(value);

    const html = renderToStaticMarkup(createElement(JsonLd, { data: value, testId: "x" }));
    expect(html.match(/<\/script>/g)).toHaveLength(1);
    expect(parsedFromHtml(html)).toEqual(value);
  });

  it("is the only use of dangerouslySetInnerHTML in the app", () => {
    const uses = webCodeFiles().filter((file) =>
      stripComments(readFileSync(path.join(webRoot, file), "utf8")).includes("dangerouslySetInnerHTML"),
    );
    expect(uses).toEqual(["components/catalog/json-ld.tsx"]);
  });
});

describe("sitemapEntries (R6.1-R6.4)", () => {
  it("lists /, the fees page with entries, and the given room pages under the base URL", () => {
    expect(
      sitemapEntries(BASE, true, [
        { code: "A-1", updatedAt: "2026-12-01T03:00:00.000Z" },
        { code: "B 2", updatedAt: null },
      ]),
    ).toEqual([
      { url: `${BASE}/` },
      { url: `${BASE}/biaya-dan-aturan` },
      { url: `${BASE}/kamar/A-1`, lastModified: "2026-12-01T03:00:00.000Z" },
      { url: `${BASE}/kamar/B%202` },
    ]);
  });

  it("leaves out what could not be read, keeping /", () => {
    expect(sitemapEntries(BASE, null, null)).toEqual([{ url: `${BASE}/` }]);
    expect(sitemapEntries(BASE, false, [])).toEqual([{ url: `${BASE}/` }]);
  });

  it("never lists a manager page", () => {
    const urls = sitemapEntries(BASE, true, [{ code: "A-1", updatedAt: null }]).map((entry) => entry.url);
    expect(urls.some((url) => url.includes("/pengelola"))).toBe(false);
  });

  it("reads PUBLIC_BASE_URL at request time in app/sitemap.ts", () => {
    const source = stripComments(readFileSync(path.join(webRoot, "app/sitemap.ts"), "utf8"));
    expect(source).toMatch(/await connection\(\);\s*const base = getConfig\(\)\.publicBaseUrl;/);
    expect(source).toContain("listSitemapRooms()");
  });
});

import { connection } from "next/server";
import { getConfig } from "@/lib/server/config";
import { homeJsonLd } from "@/lib/server/json-ld";
import { KOST_CITY, KOST_NAME } from "@/lib/server/site";
import { JsonLd } from "./json-ld";

// The home page's structured data (spec catalog-reach R7.1): the kost as a
// lodging business with its name, the site URL, and the address from
// KOST_ADDRESS, read at request time. No phone, coordinates, or map link
// (CR6).
export async function HomeJsonLd() {
  await connection();
  const config = getConfig();
  return (
    <JsonLd
      testId="home-json-ld"
      data={homeJsonLd({ baseUrl: config.publicBaseUrl, name: KOST_NAME, address: config.kostAddress, city: KOST_CITY })}
    />
  );
}

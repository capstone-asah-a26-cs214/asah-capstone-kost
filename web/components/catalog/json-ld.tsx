import { serializeJsonLd } from "@/lib/server/json-ld";

// One schema.org block for search engines (spec catalog-reach R7). The only
// use of dangerouslySetInnerHTML in the app: the content is built on the
// server from allow-listed fields and escaped by serializeJsonLd, so no text
// can close the script element (R7.3).
export function JsonLd({ data, testId }: { data: unknown; testId: string }) {
  return (
    <script type="application/ld+json" data-testid={testId} dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />
  );
}

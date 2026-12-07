import { readFileSync } from "node:fs";

export type EnvExampleEntry = {
  name: string;
  value: string;
  // The comment lines directly above the entry, without the leading "#".
  comments: string[];
};

// Reads a .env.example the way docs/menjalankan-lokal.md tells people to use it: one
// NAME=value per line, comments on their own lines, no quotes.
export function readEnvExample(file: string): EnvExampleEntry[] {
  const entries: EnvExampleEntry[] = [];
  let comments: string[] = [];
  for (const raw of readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "") {
      comments = [];
    } else if (line.startsWith("#")) {
      comments.push(line.slice(1).trim());
    } else {
      const at = line.indexOf("=");
      entries.push({ name: line.slice(0, at), value: line.slice(at + 1), comments });
      comments = [];
    }
  }
  return entries;
}

export function envExampleValues(file: string): Record<string, string> {
  return Object.fromEntries(readEnvExample(file).map(({ name, value }) => [name, value]));
}

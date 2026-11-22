// Helpers for the static checks that read source files (task 55).

import ts from "typescript";

// Returns the source with every // and /* */ comment replaced by spaces,
// keeping string and template literals as they are, so a pattern found in
// the result is code, not a remark about code. Line breaks are kept, so line
// numbers stay the same. Regular expression literals are not recognised; a
// "//" inside one would hide the rest of that line, which only makes a check
// stricter on the remaining lines, never looser on the comment.
export function stripComments(source: string): string {
  let out = "";
  let i = 0;
  while (i < source.length) {
    const char = source[i];
    const next = source[i + 1];
    if (char === "/" && next === "/") {
      while (i < source.length && source[i] !== "\n") {
        out += " ";
        i += 1;
      }
      continue;
    }
    if (char === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2);
      const stop = end === -1 ? source.length : end + 2;
      for (; i < stop; i += 1) out += source[i] === "\n" ? "\n" : " ";
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      out += char;
      i += 1;
      while (i < source.length && source[i] !== char) {
        if (source[i] === "\\") {
          out += source[i];
          i += 1;
        }
        if (i < source.length) {
          out += source[i];
          i += 1;
        }
      }
      if (i < source.length) {
        out += source[i];
        i += 1;
      }
      continue;
    }
    out += char;
    i += 1;
  }
  return out;
}

// Every module specifier in the source: static and dynamic imports,
// re-exports, side-effect imports, and require(). The TypeScript scanner
// finds them, so text inside strings and comments that only looks like an
// import is not counted.
export function moduleSpecifiers(source: string): string[] {
  return ts.preProcessFile(source, true, true).importedFiles.map((file) => file.fileName);
}

// Joins pieces into one string. The checks build the names they look for
// this way, so this file and the tests do not contain the names themselves
// and cannot match their own scan.
export const joined = (...pieces: string[]) => pieces.join("");

export const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

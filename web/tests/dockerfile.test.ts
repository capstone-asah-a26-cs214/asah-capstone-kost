import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { webRoot } from "./helpers/repo-files";

// Task 22: what can be checked in web/Dockerfile and web/.dockerignore without
// Docker (not installed on the laptop). The image itself is built by Cloud
// Build in task 23, where 20.1 to 20.4 are proven.

const read = (file: string) => readFileSync(path.join(webRoot, file), "utf8");

type Stage = { name: string; lines: string[] };

// Instructions per build stage, with line continuations joined and comments
// dropped.
function stages(): Stage[] {
  const instructions = read("Dockerfile")
    .replace(/\\\r?\n\s*/g, " ")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
  const result: Stage[] = [];
  for (const line of instructions) {
    const from = line.match(/^FROM\s+\S+(?:\s+AS\s+(\S+))?/i);
    if (from) result.push({ name: from[1] ?? `stage${result.length}`, lines: [line] });
    else result.at(-1)?.lines.push(line);
  }
  return result;
}

const ignored = () =>
  read(".dockerignore")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));

describe("Dockerfile", () => {
  it("installs dependencies inside the build with npm ci (20.2)", () => {
    const [deps] = stages();
    expect(deps.lines).toContain("COPY package.json package-lock.json ./");
    expect(deps.lines.some((line) => /^RUN npm ci\b/.test(line))).toBe(true);
  });

  it("never copies node_modules from the build context", () => {
    for (const { lines } of stages()) {
      for (const line of lines.filter((l) => /^COPY\b/i.test(l) && !/--from=/.test(l))) {
        expect(line).not.toMatch(/node_modules/);
      }
    }
  });

  it("builds in the builder stage and runs the standalone server in the last stage (20.1)", () => {
    const all = stages();
    const builder = all.find((stage) => stage.name === "builder")!;
    expect(builder.lines).toContain("RUN npm run build");
    const runner = all.at(-1)!;
    expect(runner.lines).toContain("COPY --from=builder --chown=node:node /app/.next/standalone ./");
    expect(runner.lines).toContain(
      "COPY --from=builder --chown=node:node /app/.next/static ./.next/static",
    );
    expect(runner.lines.at(-1)).toBe('CMD ["node", "server.js"]');
    expect(runner.lines).toContain("USER node");
  });

  it("listens on 0.0.0.0 (20.3)", () => {
    const runner = stages().at(-1)!;
    expect(runner.lines.some((line) => /^ENV\b.*\bHOSTNAME=0\.0\.0\.0\b/.test(line))).toBe(true);
  });

  it("loads sharp and makes an image in the last stage, after the copies", () => {
    const runner = stages().at(-1)!.lines;
    const check = runner.findIndex((line) => /^RUN node -e .*require\('sharp'\).*toBuffer\(\)/.test(line));
    expect(check).toBeGreaterThan(-1);
    const lastCopy = runner.map((line) => /^COPY\b/.test(line)).lastIndexOf(true);
    expect(check).toBeGreaterThan(lastCopy);
  });

  it("copies public once the folder exists [turunan]", () => {
    const copiesPublic = stages()
      .at(-1)!
      .lines.some((line) => /^COPY --from=builder\b.*\/app\/public\b/.test(line));
    expect(copiesPublic).toBe(existsSync(path.join(webRoot, "public")));
  });

  // Pemilik repo, 23 November 2026: the @firebase packages need Node.js
  // 24.12.0 or later, so engines.node says so and every Node.js image of the
  // build must meet it. Without a semver package only the ">=X.Y.Z" form can
  // be compared, so any other form fails here.
  it("uses a Node.js image that meets engines.node", () => {
    const engines = (
      JSON.parse(read("package.json")) as { engines?: { node?: string } }
    ).engines?.node;
    const minimum = engines?.match(/^>=(\d+)\.(\d+)\.(\d+)$/);
    expect(minimum, `engines.node must be ">=X.Y.Z", got ${engines}`).not.toBeNull();
    const wanted = minimum!.slice(1).map(Number);

    const images = stages()
      .map(({ lines }) => lines[0].match(/^FROM\s+node:(\d+)\.(\d+)\.(\d+)\b/i))
      .filter((match) => match !== null);
    expect(images.length).toBeGreaterThan(0);
    for (const image of images) {
      const version = image.slice(1).map(Number);
      const index = version.findIndex((part, i) => part !== wanted[i]);
      const meets = index === -1 || version[index] > wanted[index];
      expect(meets, `${image[0]} does not meet engines.node ${engines}`).toBe(true);
    }
  });

  it("sets no emulator variable, key, or credential (20.4)", () => {
    const text = read("Dockerfile");
    expect(text).not.toMatch(
      /FIRESTORE_EMULATOR_HOST|FIREBASE_AUTH_EMULATOR_HOST|FIREBASE_STORAGE_EMULATOR_HOST|STORAGE_EMULATOR_HOST/,
    );
    expect(text).not.toMatch(/GOOGLE_APPLICATION_CREDENTIALS|\.pem\b|-key\.json|ARG\s+\w*(KEY|SECRET|TOKEN)/i);
    expect(text).not.toMatch(/COPY\s+\S*\.env\b/);
  });
});

describe(".dockerignore (20.2, 20.4)", () => {
  it.each(["node_modules", ".next", ".env", ".env.*", "*.pem", "*-key.json", "service-account*.json"])(
    "leaves out %s",
    (pattern) => {
      expect(ignored()).toContain(pattern);
    },
  );
});

describe(".gcloudignore (task 23) [turunan]", () => {
  const uploadIgnored = () =>
    read(".gcloudignore")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"));

  it.each(["node_modules", ".next", ".env", ".env.*", "*.pem", "*-key.json", "service-account*.json"])(
    "leaves %s out of the source upload",
    (pattern) => {
      expect(uploadIgnored()).toContain(pattern);
    },
  );

  it("keeps .env.example in the upload", () => {
    expect(uploadIgnored()).toContain("!.env.example");
  });
});

describe("sharp in the standalone output", () => {
  it("copies sharp and its platform packages with outputFileTracingIncludes", () => {
    const config = read("next.config.ts");
    expect(config).toMatch(
      /outputFileTracingIncludes:\s*\{\s*"\/\*":\s*\["\.\/node_modules\/sharp\/\*\*\/\*",\s*"\.\/node_modules\/@img\/\*\*\/\*"\]/,
    );
  });

  it("is a direct dependency, installed by npm ci in the image", () => {
    const pkg = JSON.parse(read("package.json"));
    expect(pkg.dependencies.sharp).toBe("0.35.5");
  });
});

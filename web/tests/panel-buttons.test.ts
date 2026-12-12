import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { buttonClass, variantClass } from "@/components/ui/button-class";
import { outlineToneClass, secondaryButtonClass } from "@/components/ui/form-styles";
import { listFiles, webRoot } from "./helpers/repo-files";

// panel-figma-v4 Task 12 (K18, R3.1; [turunan PF26]): every second action of
// the manager panel is the v4 "Garis" button: white, a 1.5 px blue edge, blue
// text. The grey `control-line` edge stays for fields, choice rows, chips,
// and segments only.

const PANEL_FOLDERS = [
  "app/pengelola",
  "components/panel",
  "components/rooms",
  "components/dashboard",
  "components/indicators",
  "components/owner-summary",
  "components/chat-answers",
  "components/promotion",
  "components/sign-in",
];
const BUTTON_TAGS = new Set(["button", "a", "Link", "summary"]);

// The className source text of every button, link, and summary in a file.
// Segments and other choices (role "radio") are controls, not buttons.
function buttonClassSources(source: string, fileName: string): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const attributes = new Map<string, string>();
      for (const attribute of node.attributes.properties) {
        if (ts.isJsxAttribute(attribute)) {
          attributes.set(attribute.name.getText(), attribute.initializer?.getText() ?? "");
        }
      }
      if (BUTTON_TAGS.has(node.tagName.getText()) && attributes.get("role") !== '"radio"') {
        found.push(attributes.get("className") ?? "");
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  return found;
}

describe("the outlined buttons of the panel (K18)", () => {
  it("take the colours of the v4 outline variant, at least 44 px high", () => {
    for (const name of variantClass("outline").split(" ")) {
      expect(outlineToneClass.split(" "), name).toContain(name);
      expect(secondaryButtonClass.split(" "), name).toContain(name);
      expect(buttonClass({ variant: "outline" }).split(" "), name).toContain(name);
    }
    expect(outlineToneClass.split(" ")).toEqual(
      expect.arrayContaining(["border-[1.5px]", "border-primary", "bg-surface", "text-primary"]),
    );
    expect(secondaryButtonClass.split(" ")).toContain("min-h-11");
    expect(secondaryButtonClass).not.toContain("control-line");
  });

  it("finds a grey outlined button when there is one", () => {
    const sample = '<div className="border-control-line"><button type="button" className="border border-control-line">Batal</button></div>';
    expect(buttonClassSources(sample, "sample.tsx").filter((text) => text.includes("control-line"))).toHaveLength(1);
  });

  it("leave no button, link, or summary of the panel with the grey edge", () => {
    const files = PANEL_FOLDERS.flatMap((folder) => listFiles(folder)).filter((file) => file.endsWith(".tsx"));
    expect(files.length).toBeGreaterThan(30);
    let buttons = 0;
    for (const file of files) {
      const classes = buttonClassSources(readFileSync(path.join(webRoot, file), "utf8"), file);
      buttons += classes.length;
      expect(classes.filter((text) => text.includes("control-line")), file).toEqual([]);
    }
    expect(buttons).toBeGreaterThan(50);
  });
});

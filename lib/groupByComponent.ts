import type { ComparedValue } from "./compareValues";

export type Finding = ComparedValue;
export type GroupedFindings = { [componentName: string]: Finding[] };

const TAG = /<(\/)?([A-Z]\w*)(?:\s[^<>]*)?(\/)?>/g;

type ComponentRange = { name: string; startLine: number; endLine: number };

export function groupByComponent(findings: Finding[], code: string): GroupedFindings {
  const lines = code.split("\n");
  const ranges: ComponentRange[] = [];
  const openStack: { name: string; startLine: number }[] = [];

  lines.forEach((line, index) => {
    const lineNumber = index + 1;

    for (const match of line.matchAll(TAG)) {
      const [, isClosing, name, isSelfClosing] = match;

      if (isClosing) {
        const stackIndex = openStack.map((o) => o.name).lastIndexOf(name);
        if (stackIndex !== -1) {
          const [opened] = openStack.splice(stackIndex, 1);
          ranges.push({ name: opened.name, startLine: opened.startLine, endLine: lineNumber });
        }
      } else if (isSelfClosing) {
        ranges.push({ name, startLine: lineNumber, endLine: lineNumber });
      } else {
        openStack.push({ name, startLine: lineNumber });
      }
    }
  });

  // Tags never closed (e.g. truncated paste) — treat as running to the last line.
  for (const opened of openStack) {
    ranges.push({ name: opened.name, startLine: opened.startLine, endLine: lines.length });
  }

  const grouped: GroupedFindings = {};

  for (const finding of findings) {
    const containing = ranges.filter((r) => finding.line >= r.startLine && finding.line <= r.endLine);
    const owner = containing.sort((a, b) => b.startLine - a.startLine)[0];
    const key = owner ? owner.name : "Unattributed";
    (grouped[key] ??= []).push(finding);
  }

  return grouped;
}

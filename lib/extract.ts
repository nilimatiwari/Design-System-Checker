export type ExtractedValue = {
  value: string;
  type: "color" | "spacing";
  line: number;
};

const HEX_COLOR = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})\b/g;
const SPACING = /\b\d+(?:\.\d+)?(?:px|rem)\b/g;

export function extract(code: string): ExtractedValue[] {
  const findings: ExtractedValue[] = [];
  const lines = code.split("\n");

  lines.forEach((line, index) => {
    const lineNumber = index + 1;

    for (const match of line.matchAll(HEX_COLOR)) {
      findings.push({ value: match[0], type: "color", line: lineNumber });
    }

    for (const match of line.matchAll(SPACING)) {
      findings.push({ value: match[0], type: "spacing", line: lineNumber });
    }
  });

  return findings;
}

import type { ExtractedValue } from "./extractValues";

export type ComparedValue = ExtractedValue & {
  category: "conformant" | "drift" | "missing_token";
  nearestToken?: string;
  nearestValue?: string;
  percentOff?: number;
  pixelsOff?: number;
  colorDistance?: number;
};

type Tokens = Record<string, string>;

// % of the token's own value — e.g. 16px token, 15% = within ~2.4px counts as drift.
const SPACING_DRIFT_THRESHOLD_PERCENT = 15;

// Redmean distance is roughly 0-765. 80 comfortably catches CLAUDE.md's own
// reference case (#3B7DED vs color-primary-500 #2563EB ≈ 61) while still
// excluding colors that are clearly different, not just off by a shade.
const COLOR_DRIFT_THRESHOLD = 80;

const HEX_PATTERN = /^#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})$/;
const SPACING_PATTERN = /^(\d+(?:\.\d+)?)(px|rem)$/;

function hexToRgb(hex: string): [number, number, number] {
  let h = hex.slice(1);
  if (h.length === 3 || h.length === 4) {
    h = h.split("").map((c) => c + c).join("");
  }
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

// "Redmean" weighted RGB distance — weights channels by how sensitive human
// vision is to each one, without needing a full LAB color-space conversion.
function redmeanDistance(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const rMean = (r1 + r2) / 2;
  const dR = r1 - r2;
  const dG = g1 - g2;
  const dB = b1 - b2;
  return Math.sqrt((2 + rMean / 256) * dR ** 2 + 4 * dG ** 2 + (2 + (255 - rMean) / 256) * dB ** 2);
}

// Standard browser root font-size, so "1rem" and "16px" compare as equal.
const REM_TO_PX = 16;

function toPixels(value: string): number | null {
  const match = value.match(SPACING_PATTERN);
  if (!match) return null;
  const [, amount, unit] = match;
  return unit === "rem" ? parseFloat(amount) * REM_TO_PX : parseFloat(amount);
}

function compareColor(finding: ExtractedValue, tokens: Tokens): ComparedValue {
  const colorTokens = Object.entries(tokens).filter(([, v]) => HEX_PATTERN.test(v));

  let nearest: { key: string; value: string; distance: number } | null = null;
  for (const [key, value] of colorTokens) {
    const distance = redmeanDistance(finding.value, value);
    if (!nearest || distance < nearest.distance) {
      nearest = { key, value, distance };
    }
  }

  if (!nearest) {
    return { ...finding, category: "missing_token" };
  }
  if (nearest.distance === 0) {
    return { ...finding, category: "conformant", nearestToken: nearest.key, nearestValue: nearest.value };
  }
  if (nearest.distance <= COLOR_DRIFT_THRESHOLD) {
    return {
      ...finding,
      category: "drift",
      nearestToken: nearest.key,
      nearestValue: nearest.value,
      colorDistance: nearest.distance,
    };
  }
  return { ...finding, category: "missing_token" };
}

function compareSpacing(finding: ExtractedValue, tokens: Tokens): ComparedValue {
  const findingPx = toPixels(finding.value);
  if (findingPx === null) {
    return { ...finding, category: "missing_token" };
  }

  const spacingTokens = Object.entries(tokens)
    .map(([key, value]) => ({ key, value, px: toPixels(value) }))
    .filter((t): t is { key: string; value: string; px: number } => t.px !== null);

  let nearest: { key: string; value: string; percentOff: number; pixelsOff: number } | null = null;
  for (const token of spacingTokens) {
    const pixelsOff = Math.abs(findingPx - token.px);
    const percentOff = (pixelsOff / token.px) * 100;
    if (!nearest || percentOff < nearest.percentOff) {
      nearest = { key: token.key, value: token.value, percentOff, pixelsOff };
    }
  }

  if (!nearest) {
    return { ...finding, category: "missing_token" };
  }
  if (nearest.pixelsOff === 0) {
    return { ...finding, category: "conformant", nearestToken: nearest.key, nearestValue: nearest.value };
  }
  if (nearest.percentOff <= SPACING_DRIFT_THRESHOLD_PERCENT) {
    return {
      ...finding,
      category: "drift",
      nearestToken: nearest.key,
      nearestValue: nearest.value,
      percentOff: Math.round(nearest.percentOff * 10) / 10,
      pixelsOff: Math.round(nearest.pixelsOff * 10) / 10,
    };
  }
  return { ...finding, category: "missing_token" };
}

export function compareValues(findings: ExtractedValue[], tokens: Tokens): ComparedValue[] {
  return findings.map((finding) =>
    finding.type === "color" ? compareColor(finding, tokens) : compareSpacing(finding, tokens)
  );
}

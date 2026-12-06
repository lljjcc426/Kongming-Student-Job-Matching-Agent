import type { ResumeReviewAnnotation } from "./resumeReviewClient";

export type ResolvedAnnotation = ResumeReviewAnnotation & {
  validRange: boolean;
  resolvedStart: number;
  resolvedEnd: number;
};

export type HighlightSegment = {
  key: string;
  start: number;
  end: number;
  text: string;
  annotations: ResolvedAnnotation[];
};

/**
 * Validate backend UTF-16 code unit `[start, end)` intervals against the exact
 * current `resumeText` so highlighted spans never slice mid-surrogate or drift.
 */
export function resolveUtf16Annotations(
  resumeText: string,
  annotations: ResumeReviewAnnotation[],
): ResolvedAnnotation[] {
  const len = resumeText.length;
  return annotations
    .map((ann) => {
      const hasValidIndices = Number.isInteger(ann.start)
        && Number.isInteger(ann.end)
        && ann.start >= 0
        && ann.end <= len
        && ann.start < ann.end;

      if (hasValidIndices) {
        const sliced = resumeText.slice(ann.start, ann.end);
        if (!ann.quote || sliced === ann.quote || sliced.trim() === ann.quote.trim()) {
          return {
            ...ann,
            quote: ann.quote || sliced,
            validRange: true,
            resolvedStart: ann.start,
            resolvedEnd: ann.end,
          };
        }
      }

      if (ann.quote) {
        const searchStart = hasValidIndices ? Math.max(0, ann.start - 24) : 0;
        const nearIdx = resumeText.indexOf(ann.quote, searchStart);
        const matchIdx = nearIdx >= 0 && (!hasValidIndices || Math.abs(nearIdx - ann.start) <= 48)
          ? nearIdx
          : resumeText.indexOf(ann.quote);
        if (matchIdx >= 0 && matchIdx + ann.quote.length <= len) {
          return {
            ...ann,
            validRange: true,
            resolvedStart: matchIdx,
            resolvedEnd: matchIdx + ann.quote.length,
          };
        }
      }

      return {
        ...ann,
        validRange: false,
        resolvedStart: -1,
        resolvedEnd: -1,
      };
    })
    .sort((a, b) => {
      if (a.validRange !== b.validRange) return a.validRange ? -1 : 1;
      if (a.resolvedStart !== b.resolvedStart) return a.resolvedStart - b.resolvedStart;
      return a.resolvedEnd - b.resolvedEnd;
    });
}

/**
 * Partition UTF-16 string cleanly so overlapping reviewer spans share segments without
 * dropping or duplicating a single character.
 */
export function buildHighlightedSegments(
  resumeText: string,
  resolved: ResolvedAnnotation[],
): HighlightSegment[] {
  if (!resumeText) return [];
  const active = resolved.filter((ann) => ann.validRange);
  if (!active.length) {
    return [{
      key: `seg-0-${resumeText.length}`,
      start: 0,
      end: resumeText.length,
      text: resumeText,
      annotations: [],
    }];
  }

  const points = new Set<number>([0, resumeText.length]);
  for (const ann of active) {
    points.add(ann.resolvedStart);
    points.add(ann.resolvedEnd);
  }
  const sorted = [...points].sort((a, b) => a - b);

  const segments: HighlightSegment[] = [];
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const start = sorted[i];
    const end = sorted[i + 1];
    if (start >= end) continue;
    const covering = active.filter((ann) => ann.resolvedStart <= start && ann.resolvedEnd >= end);
    segments.push({
      key: `seg-${start}-${end}`,
      start,
      end,
      text: resumeText.slice(start, end),
      annotations: covering,
    });
  }
  return segments;
}

/** Apply an annotation suggestion back onto `resumeText` at exact UTF-16 bounds. */
export function applyAnnotationReplacement(
  resumeText: string,
  annotation: ResolvedAnnotation,
): string | null {
  if (!annotation.validRange || !annotation.suggestion) return null;
  if (annotation.resolvedStart < 0 || annotation.resolvedEnd > resumeText.length) return null;
  return (
    resumeText.slice(0, annotation.resolvedStart)
    + annotation.suggestion
    + resumeText.slice(annotation.resolvedEnd)
  );
}

// ─── Types ───────────────────────────────────────────────────────────────────

/** An inclusive numeric interval [min, max]. */
export interface Range {
  min: number;
  max: number;
}

/** A hardware camera defined by the distance and light ranges it covers. */
export interface Camera {
  distance: Range;
  light: Range;
}

/**
 * The software requirement that must be satisfied.
 * Both `distance` and `light` must be fully covered by the provided cameras.
 */
export interface CameraRequirement {
  distance: Range;
  light: Range;
}

/** Discriminated union of input-validation error codes. */
export type CoverageErrorCode =
  | 'INVALID_REQUIREMENT_DISTANCE'
  | 'INVALID_REQUIREMENT_LIGHT'
  | 'INVALID_CAMERA_ENTRY';

/** Structured error thrown for malformed inputs. */
export class CoverageValidationError extends Error {
  constructor(
    public readonly code: CoverageErrorCode,
    message: string
  ) {
    super(message);
    this.name = 'CoverageValidationError';
  }
}

// ─── Range utilities ─────────────────────────────────────────────────────────

/**
 * Returns true when `range` has finite bounds and min ≤ max.
 * Rejects NaN, ±Infinity, and inverted ranges.
 */
export function isValidRange(range: Range): boolean {
  return (
    Number.isFinite(range.min) &&
    Number.isFinite(range.max) &&
    range.min <= range.max
  );
}

/**
 * Returns a canonical form of `range` where min ≤ max.
 * Swaps the bounds if necessary; does not validate finiteness.
 */
export function normalizeRange(range: Range): Range {
  return { min: Math.min(range.min, range.max), max: Math.max(range.min, range.max) };
}

/**
 * Merges a collection of ranges into the minimal set of non-overlapping,
 * sorted intervals that cover the same points.
 *
 * Invalid and non-finite ranges are silently skipped before merging.
 *
 * Time complexity: O(N log N) for the sort; O(N) for the merge pass.
 */
export function mergeRanges(ranges: Range[]): Range[] {
  const sorted = ranges
    .map(normalizeRange)
    .filter(isValidRange)
    .sort((a, b) => a.min - b.min || a.max - b.max);

  const merged: Range[] = [];

  for (const range of sorted) {
    const last = merged[merged.length - 1];
    if (!last || range.min > last.max) {
      merged.push({ ...range });
    } else {
      last.max = Math.max(last.max, range.max);
    }
  }

  return merged;
}

/**
 * Returns true when the merged union of `ranges` fully covers every point in
 * the closed interval [`required.min`, `required.max`].
 *
 * Returns false immediately if `required` is not a valid range.
 */
export function coversRange(required: Range, ranges: Range[]): boolean {
  if (!isValidRange(required)) {
    return false;
  }

  const merged = mergeRanges(ranges);
  let cursor = required.min;

  for (const range of merged) {
    if (range.max < cursor) continue;
    if (range.min > cursor) return false;

    cursor = Math.max(cursor, range.max);
    if (cursor >= required.max) return true;
  }

  return cursor >= required.max;
}

// ─── Validation helpers ───────────────────────────────────────────────────────

/**
 * Validates the requirement object and throws {@link CoverageValidationError}
 * if either dimension is not a valid range.
 *
 * @throws {CoverageValidationError}
 */
function assertValidRequirement(requirement: CameraRequirement): void {
  if (!isValidRange(requirement.distance)) {
    throw new CoverageValidationError(
      'INVALID_REQUIREMENT_DISTANCE',
      `Requirement distance range is invalid: ` +
        `min=${requirement.distance.min}, max=${requirement.distance.max}. ` +
        `Both bounds must be finite and min must be ≤ max.`
    );
  }
  if (!isValidRange(requirement.light)) {
    throw new CoverageValidationError(
      'INVALID_REQUIREMENT_LIGHT',
      `Requirement light range is invalid: ` +
        `min=${requirement.light.min}, max=${requirement.light.max}. ` +
        `Both bounds must be finite and min must be ≤ max.`
    );
  }
}

/**
 * Validates each camera entry. Cameras with non-finite or inverted ranges are
 * skipped with a warning rather than throwing, so that a single malformed entry
 * does not fail an otherwise complete dataset.
 *
 * @returns The subset of cameras that have valid distance and light ranges.
 */
function filterValidCameras(cameras: Camera[]): Camera[] {
  const valid: Camera[] = [];
  for (let i = 0; i < cameras.length; i++) {
    const camera = cameras[i];
    if (!isValidRange(camera.distance) || !isValidRange(camera.light)) {
      console.warn(
        `[canCamerasCoverRequirement] Camera at index ${i} has an invalid range and was skipped.`
      );
      continue;
    }
    valid.push(camera);
  }
  return valid;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Determines whether a set of hardware cameras collectively covers a software
 * camera requirement in both the distance and light dimensions.
 *
 * ## Algorithm
 *
 * The problem is modelled as a 2-D coverage check over the Cartesian product
 * `distance × light`:
 *
 * 1. Collect all unique distance boundary values from the requirement and every
 *    valid camera.
 * 2. Walk over each adjacent pair of boundaries that falls inside the required
 *    distance range.
 * 3. For each such sub-interval, find the cameras whose distance coverage
 *    fully spans it.
 * 4. Verify that the union of those cameras' light ranges covers the required
 *    light range.
 *
 * Checking only boundary-aligned sub-intervals is sound because camera
 * coverage changes only at boundary points — the light coverage of any point
 * strictly between two boundaries equals the light coverage at the left
 * boundary of that sub-interval.
 *
 * ## Complexity
 *
 * - **Time:** O(N log N) for sorting + O(N × M) for the coverage scan, where N
 *   is the camera count and M is the number of unique boundary points (≤ 2N + 2).
 *   Overall O(N²) in the worst case.
 * - **Space:** O(N) for boundary arrays and merged ranges.
 *
 * ## Parameters
 *
 * @param cameras - Array of hardware cameras. Entries with invalid ranges are
 *   skipped with a console warning.
 * @param requirement - The distance and light ranges that must be fully covered.
 *
 * @returns `true` if every point in `requirement.distance × requirement.light`
 *   is covered by at least one camera; `false` otherwise.
 *
 * @throws {CoverageValidationError} when `requirement` has non-finite or
 *   inverted distance or light ranges.
 *
 * @example
 * ```ts
 * canCamerasCoverRequirement(
 *   [{ distance: { min: 0, max: 10 }, light: { min: 0, max: 100 } }],
 *   { distance: { min: 0, max: 10 }, light: { min: 0, max: 100 } }
 * ); // true
 * ```
 */
export function canCamerasCoverRequirement(
  cameras: Camera[],
  requirement: CameraRequirement
): boolean {
  assertValidRequirement(requirement);

  const validCameras = filterValidCameras(cameras);

  if (validCameras.length === 0) {
    return false;
  }

  const req = {
    distance: normalizeRange(requirement.distance),
    light: normalizeRange(requirement.light),
  };

  // Collect boundary points from requirement and all valid cameras
  const boundarySet = new Set<number>([req.distance.min, req.distance.max]);
  for (const camera of validCameras) {
    boundarySet.add(camera.distance.min);
    boundarySet.add(camera.distance.max);
  }

  const boundaries = Array.from(boundarySet).sort((a, b) => a - b);

  for (let i = 0; i < boundaries.length - 1; i++) {
    const left = boundaries[i];
    const right = boundaries[i + 1];

    // Skip sub-intervals entirely outside the required distance range
    if (right <= req.distance.min || left >= req.distance.max) {
      continue;
    }

    const segStart = Math.max(left, req.distance.min);
    const segEnd = Math.min(right, req.distance.max);

    if (segStart >= segEnd) {
      continue;
    }

    // Select cameras whose distance range fully contains this sub-interval
    const eligible = validCameras.filter(
      (c) => c.distance.min <= segStart && c.distance.max >= segEnd
    );

    if (eligible.length === 0) {
      return false;
    }

    // Verify the union of eligible cameras' light ranges covers the requirement
    if (!coversRange(req.light, eligible.map((c) => normalizeRange(c.light)))) {
      return false;
    }
  }

  return true;
}

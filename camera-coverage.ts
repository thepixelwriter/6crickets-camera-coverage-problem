export interface Range {
  min: number;
  max: number;
}

export interface Camera {
  distance: Range;
  light: Range;
}

export interface CameraRequirement {
  distance: Range;
  light: Range;
}

function isValidRange(range: Range): boolean {
  return Number.isFinite(range.min) && Number.isFinite(range.max) && range.min <= range.max;
}

function normalizeRange(range: Range): Range {
  return { min: Math.min(range.min, range.max), max: Math.max(range.min, range.max) };
}

function mergeRanges(ranges: Range[]): Range[] {
  const normalized = ranges
    .map(normalizeRange)
    .filter(isValidRange)
    .sort((a, b) => a.min - b.min || a.max - b.max);

  const merged: Range[] = [];

  for (const range of normalized) {
    if (!merged.length || range.min > merged[merged.length - 1].max) {
      merged.push({ ...range });
      continue;
    }

    merged[merged.length - 1].max = Math.max(merged[merged.length - 1].max, range.max);
  }

  return merged;
}

function coversRange(required: Range, ranges: Range[]): boolean {
  if (!isValidRange(required)) {
    return false;
  }

  const merged = mergeRanges(ranges);
  let current = required.min;

  for (const range of merged) {
    if (range.max < current) {
      continue;
    }

    if (range.min > current) {
      return false;
    }

    current = Math.max(current, range.max);

    if (current >= required.max) {
      return true;
    }
  }

  return current >= required.max;
}

export function canCamerasCoverRequirement(cameras: Camera[], requirement: CameraRequirement): boolean {
  if (!isValidRange(requirement.distance) || !isValidRange(requirement.light)) {
    return false;
  }

  if (cameras.length === 0) {
    return false;
  }

  const normalizedRequirement = {
    distance: normalizeRange(requirement.distance),
    light: normalizeRange(requirement.light)
  };

  const distancePoints = new Set<number>([normalizedRequirement.distance.min, normalizedRequirement.distance.max]);

  for (const camera of cameras) {
    if (!isValidRange(camera.distance) || !isValidRange(camera.light)) {
      continue;
    }

    distancePoints.add(camera.distance.min);
    distancePoints.add(camera.distance.max);
  }

  const sortedPoints = Array.from(distancePoints).sort((a, b) => a - b);

  for (let index = 0; index < sortedPoints.length - 1; index += 1) {
    const left = sortedPoints[index];
    const right = sortedPoints[index + 1];

    if (right <= normalizedRequirement.distance.min || left >= normalizedRequirement.distance.max) {
      continue;
    }

    const segmentStart = Math.max(left, normalizedRequirement.distance.min);
    const segmentEnd = Math.min(right, normalizedRequirement.distance.max);

    if (segmentStart >= segmentEnd) {
      continue;
    }

    const segmentEligibleCameras = cameras.filter(
      (camera) => camera.distance.min <= segmentStart && camera.distance.max >= segmentEnd
    );

    if (segmentEligibleCameras.length === 0) {
      return false;
    }

    const lightRanges = segmentEligibleCameras.map((camera) => normalizeRange(camera.light));

    if (!coversRange(normalizedRequirement.light, lightRanges)) {
      return false;
    }
  }

  return true;
}

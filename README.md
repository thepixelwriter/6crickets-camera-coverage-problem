# 6crickets Camera Coverage Problem

A TypeScript implementation that determines whether a set of hardware cameras fully covers a software camera requirement in both the distance and light dimensions.

## Problem interpretation

The problem is modelled as a 2D coverage check over the Cartesian product `distance × light`:

- Each hardware camera is a rectangle in `distance × light` space.
- The software requirement is another rectangle.
- The requirement is satisfied only if every point in the required rectangle is covered by at least one camera rectangle.

## Algorithm

1. **Validate** the requirement; throw a structured `CoverageValidationError` on invalid input.
2. **Filter** the camera list — entries with non-finite or inverted ranges are skipped with a console warning rather than failing the whole call.
3. **Collect boundary points** from the requirement and all valid cameras' distance ranges.
4. **Walk adjacent boundary pairs** that fall inside the required distance range.
5. For each sub-interval, **select cameras** whose distance coverage fully spans it.
6. **Verify** the union of those cameras' light ranges covers the required light range using `coversRange`.

Checking only boundary-aligned sub-intervals is correct because camera eligibility changes only at boundary points — the set of eligible cameras is constant over any point strictly between two adjacent boundaries.

## Exported API

| Symbol | Description |
|--------|-------------|
| `canCamerasCoverRequirement(cameras, req)` | Main function — returns `true`/`false` |
| `isValidRange(range)` | Returns `true` when bounds are finite and min ≤ max |
| `normalizeRange(range)` | Swaps bounds if inverted; does not validate finiteness |
| `mergeRanges(ranges)` | Merges overlapping intervals; skips invalid entries |
| `coversRange(required, ranges)` | Tests if merged ranges fully cover a required range |
| `CoverageValidationError` | Structured error with a `code` discriminant |

## Error handling

`canCamerasCoverRequirement` throws `CoverageValidationError` for invalid requirement ranges. Camera entries with invalid ranges are silently skipped. This "fail fast on bad requirements, tolerate bad cameras" contract means a malformed entry in a large dataset does not mask a real coverage gap.

| Error code | Cause |
|------------|-------|
| `INVALID_REQUIREMENT_DISTANCE` | `requirement.distance` is non-finite or inverted |
| `INVALID_REQUIREMENT_LIGHT` | `requirement.light` is non-finite or inverted |

## Time complexity

- O(N log N) to sort boundary points.
- O(N × M) for the coverage scan, where N is the camera count and M ≤ 2N + 2 is the number of unique boundary points.
- **Overall:** O(N²) worst case; in practice M is small relative to N for typical datasets.

## Space complexity

O(N) for boundary arrays and merged ranges.

## Assumptions

- All ranges are inclusive: `[min, max]`.
- Cameras and requirements use numeric ranges; NaN/Infinity are rejected.
- Invalid ranges (min > max after normalisation) are rejected.
- Empty camera lists cannot satisfy any non-trivial requirement.

## Setup

```bash
cd 6crickets-camera-coverage-problem
npm install
```

## Run tests

```bash
npm test
```

The test file contains 35+ cases covering:

- Utility functions (`isValidRange`, `normalizeRange`, `mergeRanges`, `coversRange`)
- Full, partial, and zero-coverage scenarios
- Edge cases: empty arrays, zero-width ranges, floating-point boundaries, large datasets
- Invalid inputs: NaN, ±Infinity, inverted ranges, malformed camera entries

## Example

```ts
import { canCamerasCoverRequirement } from './camera-coverage';

// Two cameras together cover the full distance range with complementary light ranges
canCamerasCoverRequirement(
  [
    { distance: { min: 0, max: 5 }, light: { min: 0, max: 50 } },
    { distance: { min: 5, max: 10 }, light: { min: 0, max: 100 } },
  ],
  { distance: { min: 0, max: 10 }, light: { min: 0, max: 50 } }
); // true

// Gap in distance coverage → false
canCamerasCoverRequirement(
  [
    { distance: { min: 0, max: 4 }, light: { min: 0, max: 100 } },
    { distance: { min: 6, max: 10 }, light: { min: 0, max: 100 } },
  ],
  { distance: { min: 0, max: 10 }, light: { min: 0, max: 100 } }
); // false
```

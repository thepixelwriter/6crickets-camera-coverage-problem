# 6crickets Camera Coverage Problem

A TypeScript implementation that verifies whether a set of hardware cameras fully covers a required software camera range in both distance and light dimensions.

## Problem interpretation

The problem is modeled as a 2D coverage check:

- Each hardware camera is a rectangle in `distance × light` space.
- The software requirement is another rectangle.
- The requirement is satisfied only if every point in the required rectangle is covered by at least one camera rectangle.

## Algorithm approach

1. Validate all incoming ranges.
2. Collate all relevant distance boundary values from the requirement and cameras.
3. Iterate over adjacent distance intervals that fall inside the required distance range.
4. For each interval, select cameras whose distance coverage fully spans that interval.
5. Merge those cameras' light ranges and verify the union covers the required light range.

This approach avoids checking every continuous point and instead checks only the distance segments where coverage may change.

## Time complexity

- O(N log N) for sorting distance boundaries.
- O(N × M) for checking coverage across distance segments, where N is the number of cameras and M is the number of unique distance intervals.

Overall: O(N^2) in the worst case, but efficient for typical camera counts.

## Space complexity

- O(N) additional space for boundary arrays and merged ranges.

## Assumptions

- All ranges are inclusive.
- Cameras and requirements use numeric ranges.
- Invalid ranges (min > max) are rejected.
- Empty camera lists cannot satisfy non-empty requirements.

## Setup

```bash
cd 6crickets-camera-coverage-problem
npm install
```

## Run examples

```bash
npm test
```

## Example input/output

- Full coverage: `true`
- Partial coverage due to missing light range: `false`
- Missing distance coverage: `false`
- Empty camera list: `false`

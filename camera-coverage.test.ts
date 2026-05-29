import assert from 'assert';
import {
  canCamerasCoverRequirement,
  coversRange,
  isValidRange,
  mergeRanges,
  normalizeRange,
  Camera,
  CameraRequirement,
  CoverageValidationError,
} from './camera-coverage';

// ─── Minimal test harness ─────────────────────────────────────────────────────

let passed = 0;
let failed = 0;

function test(label: string, fn: () => void): void {
  try {
    fn();
    console.log(`  ✓ ${label}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${label}`);
    console.error(`    ${(err as Error).message}`);
    failed++;
  }
}

function assertEqual<T>(actual: T, expected: T, msg?: string): void {
  assert.strictEqual(
    actual,
    expected,
    msg ?? `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`
  );
}

function assertThrows(fn: () => unknown, expectedCode?: string): void {
  try {
    fn();
    assert.fail('Expected function to throw, but it did not.');
  } catch (err) {
    if (err instanceof assert.AssertionError) throw err;
    if (expectedCode) {
      assert.ok(
        err instanceof CoverageValidationError && err.code === expectedCode,
        `Expected CoverageValidationError with code "${expectedCode}", got: ${err}`
      );
    }
  }
}

// ─── isValidRange ─────────────────────────────────────────────────────────────

console.log('\nisValidRange');

test('returns true for a typical range', () => {
  assertEqual(isValidRange({ min: 0, max: 10 }), true);
});

test('returns true when min equals max (zero-width range)', () => {
  assertEqual(isValidRange({ min: 5, max: 5 }), true);
});

test('returns false when min > max', () => {
  assertEqual(isValidRange({ min: 10, max: 0 }), false);
});

test('returns false when min is NaN', () => {
  assertEqual(isValidRange({ min: NaN, max: 10 }), false);
});

test('returns false when max is NaN', () => {
  assertEqual(isValidRange({ min: 0, max: NaN }), false);
});

test('returns false when min is Infinity', () => {
  assertEqual(isValidRange({ min: Infinity, max: 10 }), false);
});

test('returns false for negative-infinity bounds', () => {
  assertEqual(isValidRange({ min: -Infinity, max: 10 }), false);
});

// ─── normalizeRange ───────────────────────────────────────────────────────────

console.log('\nnormalizeRange');

test('returns range unchanged when already normalised', () => {
  const r = normalizeRange({ min: 1, max: 9 });
  assertEqual(r.min, 1);
  assertEqual(r.max, 9);
});

test('swaps bounds when min > max', () => {
  const r = normalizeRange({ min: 9, max: 1 });
  assertEqual(r.min, 1);
  assertEqual(r.max, 9);
});

// ─── mergeRanges ─────────────────────────────────────────────────────────────

console.log('\nmergeRanges');

test('merges two overlapping ranges into one', () => {
  const result = mergeRanges([{ min: 0, max: 5 }, { min: 3, max: 8 }]);
  assert.deepStrictEqual(result, [{ min: 0, max: 8 }]);
});

test('merges two adjacent ranges', () => {
  const result = mergeRanges([{ min: 0, max: 5 }, { min: 5, max: 10 }]);
  assert.deepStrictEqual(result, [{ min: 0, max: 10 }]);
});

test('keeps two non-overlapping ranges as separate intervals', () => {
  const result = mergeRanges([{ min: 0, max: 3 }, { min: 5, max: 8 }]);
  assertEqual(result.length, 2);
  assert.deepStrictEqual(result[0], { min: 0, max: 3 });
  assert.deepStrictEqual(result[1], { min: 5, max: 8 });
});

test('returns empty array for empty input', () => {
  assert.deepStrictEqual(mergeRanges([]), []);
});

test('skips invalid (NaN) ranges silently', () => {
  const result = mergeRanges([{ min: NaN, max: 5 }, { min: 1, max: 3 }]);
  assert.deepStrictEqual(result, [{ min: 1, max: 3 }]);
});

test('merges three overlapping ranges into one', () => {
  const result = mergeRanges([
    { min: 0, max: 4 },
    { min: 2, max: 7 },
    { min: 6, max: 10 },
  ]);
  assert.deepStrictEqual(result, [{ min: 0, max: 10 }]);
});

// ─── coversRange ─────────────────────────────────────────────────────────────

console.log('\ncoversRange');

test('returns true when a single range exactly matches the requirement', () => {
  assertEqual(coversRange({ min: 0, max: 10 }, [{ min: 0, max: 10 }]), true);
});

test('returns true when a single range is a superset of the requirement', () => {
  assertEqual(coversRange({ min: 2, max: 8 }, [{ min: 0, max: 10 }]), true);
});

test('returns true when two adjacent ranges together cover the requirement', () => {
  assertEqual(
    coversRange({ min: 0, max: 10 }, [{ min: 0, max: 5 }, { min: 5, max: 10 }]),
    true
  );
});

test('returns false when there is a gap in coverage', () => {
  assertEqual(
    coversRange({ min: 0, max: 10 }, [{ min: 0, max: 4 }, { min: 6, max: 10 }]),
    false
  );
});

test('returns false for an empty range list', () => {
  assertEqual(coversRange({ min: 0, max: 10 }, []), false);
});

test('returns false for an invalid required range (NaN)', () => {
  assertEqual(coversRange({ min: NaN, max: 10 }, [{ min: 0, max: 10 }]), false);
});

test('returns true for a zero-width required range covered by available ranges', () => {
  assertEqual(coversRange({ min: 5, max: 5 }, [{ min: 0, max: 10 }]), true);
});

// ─── canCamerasCoverRequirement — full coverage ───────────────────────────────

console.log('\ncanCamerasCoverRequirement — full coverage');

test('single camera exactly covers requirement', () => {
  const cameras: Camera[] = [
    { distance: { min: 1, max: 10 }, light: { min: 10, max: 40 } },
  ];
  assertEqual(
    canCamerasCoverRequirement(cameras, { distance: { min: 1, max: 10 }, light: { min: 10, max: 40 } }),
    true
  );
});

test('single camera is a superset of the requirement', () => {
  const cameras: Camera[] = [
    { distance: { min: -5, max: 15 }, light: { min: -10, max: 110 } },
  ];
  assertEqual(
    canCamerasCoverRequirement(cameras, { distance: { min: 0, max: 10 }, light: { min: 0, max: 100 } }),
    true
  );
});

test('two cameras together cover disjoint distance ranges', () => {
  const cameras: Camera[] = [
    { distance: { min: 1, max: 5 }, light: { min: 10, max: 40 } },
    { distance: { min: 5, max: 10 }, light: { min: 10, max: 40 } },
  ];
  assertEqual(
    canCamerasCoverRequirement(cameras, { distance: { min: 1, max: 10 }, light: { min: 10, max: 40 } }),
    true
  );
});

test('multiple overlapping cameras cover the full requirement', () => {
  const cameras: Camera[] = [
    { distance: { min: 1, max: 5 }, light: { min: 10, max: 20 } },
    { distance: { min: 1, max: 10 }, light: { min: 20, max: 40 } },
    { distance: { min: 5, max: 10 }, light: { min: 10, max: 20 } },
  ];
  assertEqual(
    canCamerasCoverRequirement(cameras, { distance: { min: 1, max: 10 }, light: { min: 10, max: 40 } }),
    true
  );
});

test('two cameras with complementary light ranges cover the full light requirement', () => {
  const cameras: Camera[] = [
    { distance: { min: 0, max: 10 }, light: { min: 0, max: 50 } },
    { distance: { min: 0, max: 10 }, light: { min: 50, max: 100 } },
  ];
  assertEqual(
    canCamerasCoverRequirement(cameras, { distance: { min: 0, max: 10 }, light: { min: 0, max: 100 } }),
    true
  );
});

test('zero-width distance requirement is satisfied by any camera spanning that point', () => {
  const cameras: Camera[] = [
    { distance: { min: 0, max: 10 }, light: { min: 0, max: 100 } },
  ];
  assertEqual(
    canCamerasCoverRequirement(cameras, { distance: { min: 5, max: 5 }, light: { min: 0, max: 100 } }),
    true
  );
});

test('handles floating-point boundary values correctly', () => {
  const cameras: Camera[] = [
    { distance: { min: 0, max: 0.5 }, light: { min: 0, max: 1 } },
    { distance: { min: 0.5, max: 1 }, light: { min: 0, max: 1 } },
  ];
  assertEqual(
    canCamerasCoverRequirement(cameras, { distance: { min: 0, max: 1 }, light: { min: 0, max: 1 } }),
    true
  );
});

test('handles a large dataset (1000 cameras) without throwing', () => {
  const N = 1000;
  const cameras: Camera[] = Array.from({ length: N }, (_, i) => ({
    distance: { min: i, max: i + 1 },
    light: { min: 0, max: 100 },
  }));
  assertEqual(
    canCamerasCoverRequirement(cameras, { distance: { min: 0, max: N }, light: { min: 0, max: 100 } }),
    true
  );
});

// ─── canCamerasCoverRequirement — partial / no coverage ──────────────────────

console.log('\ncanCamerasCoverRequirement — partial / no coverage');

test('returns false for an empty camera array', () => {
  assertEqual(
    canCamerasCoverRequirement([], { distance: { min: 1, max: 10 }, light: { min: 10, max: 40 } }),
    false
  );
});

test('returns false when there is a gap in distance coverage', () => {
  const cameras: Camera[] = [
    { distance: { min: 1, max: 5 }, light: { min: 10, max: 40 } },
    { distance: { min: 6, max: 10 }, light: { min: 10, max: 25 } },
  ];
  assertEqual(
    canCamerasCoverRequirement(cameras, { distance: { min: 1, max: 10 }, light: { min: 10, max: 40 } }),
    false
  );
});

test('returns false when light range is partially uncovered', () => {
  const cameras: Camera[] = [
    { distance: { min: 1, max: 10 }, light: { min: 10, max: 30 } },
  ];
  assertEqual(
    canCamerasCoverRequirement(cameras, { distance: { min: 1, max: 10 }, light: { min: 10, max: 40 } }),
    false
  );
});

test('returns false when distance coverage starts too late', () => {
  const cameras: Camera[] = [
    { distance: { min: 5, max: 10 }, light: { min: 0, max: 100 } },
  ];
  assertEqual(
    canCamerasCoverRequirement(cameras, { distance: { min: 0, max: 10 }, light: { min: 0, max: 100 } }),
    false
  );
});

test('returns false when light gap exists at one distance sub-segment', () => {
  // Segment [0,5]: camera covers light [0,40] — gap from 40 to 100
  const cameras: Camera[] = [
    { distance: { min: 0, max: 5 }, light: { min: 0, max: 40 } },
    { distance: { min: 5, max: 10 }, light: { min: 0, max: 100 } },
  ];
  assertEqual(
    canCamerasCoverRequirement(cameras, { distance: { min: 0, max: 10 }, light: { min: 0, max: 100 } }),
    false
  );
});

// ─── canCamerasCoverRequirement — invalid inputs ──────────────────────────────

console.log('\ncanCamerasCoverRequirement — invalid inputs');

test('throws CoverageValidationError for NaN in requirement distance.min', () => {
  assertThrows(
    () =>
      canCamerasCoverRequirement(
        [{ distance: { min: 0, max: 10 }, light: { min: 0, max: 100 } }],
        { distance: { min: NaN, max: 10 }, light: { min: 0, max: 100 } }
      ),
    'INVALID_REQUIREMENT_DISTANCE'
  );
});

test('throws CoverageValidationError for Infinity in requirement light.max', () => {
  assertThrows(
    () =>
      canCamerasCoverRequirement(
        [{ distance: { min: 0, max: 10 }, light: { min: 0, max: 100 } }],
        { distance: { min: 0, max: 10 }, light: { min: 0, max: Infinity } }
      ),
    'INVALID_REQUIREMENT_LIGHT'
  );
});

test('throws CoverageValidationError when requirement distance is inverted (min > max)', () => {
  assertThrows(
    () =>
      canCamerasCoverRequirement(
        [{ distance: { min: 0, max: 10 }, light: { min: 0, max: 100 } }],
        { distance: { min: 10, max: 0 }, light: { min: 0, max: 100 } }
      ),
    'INVALID_REQUIREMENT_DISTANCE'
  );
});

test('skips a camera with NaN distance and returns false if no valid cameras remain', () => {
  assertEqual(
    canCamerasCoverRequirement(
      [{ distance: { min: NaN, max: 10 }, light: { min: 0, max: 100 } }],
      { distance: { min: 0, max: 10 }, light: { min: 0, max: 100 } }
    ),
    false
  );
});

test('skips a camera with invalid light range and uses only valid cameras', () => {
  const cameras: Camera[] = [
    { distance: { min: 0, max: 10 }, light: { min: NaN, max: 100 } },
    { distance: { min: 0, max: 10 }, light: { min: 0, max: 100 } },
  ];
  assertEqual(
    canCamerasCoverRequirement(cameras, { distance: { min: 0, max: 10 }, light: { min: 0, max: 100 } }),
    true
  );
});

// ─── Summary ─────────────────────────────────────────────────────────────────

console.log(`\n${passed + failed} tests: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}

import { canCamerasCoverRequirement, Camera, CameraRequirement } from './camera-coverage';

function assertCoverage(description: string, cameras: Camera[], requirement: CameraRequirement, expected: boolean): void {
  const actual = canCamerasCoverRequirement(cameras, requirement);
  const icon = actual === expected ? '✅' : '❌';
  console.log(`${icon} ${description}: expected=${expected} actual=${actual}`);

  if (actual !== expected) {
    throw new Error(`Test failed: ${description}`);
  }
}

const requirement: CameraRequirement = {
  distance: { min: 1, max: 10 },
  light: { min: 10, max: 40 }
};

assertCoverage('Single camera full coverage', [
  { distance: { min: 1, max: 10 }, light: { min: 10, max: 40 } }
], requirement, true);

assertCoverage('Partial coverage due to missing light range', [
  { distance: { min: 1, max: 10 }, light: { min: 10, max: 30 } }
], requirement, false);

assertCoverage('Partial coverage due to missing distance range', [
  { distance: { min: 1, max: 8 }, light: { min: 10, max: 40 } }
], requirement, false);

assertCoverage('Multiple overlapping cameras cover full requirement', [
  { distance: { min: 1, max: 5 }, light: { min: 10, max: 20 } },
  { distance: { min: 4, max: 10 }, light: { min: 20, max: 40 } },
  { distance: { min: 1, max: 10 }, light: { min: 30, max: 40 } }
], requirement, true);

assertCoverage('Empty camera list', [], requirement, false);

assertCoverage('Missing coverage at a distance segment', [
  { distance: { min: 1, max: 5 }, light: { min: 10, max: 40 } },
  { distance: { min: 6, max: 10 }, light: { min: 10, max: 25 } }
], requirement, false);

console.log('All tests passed.');

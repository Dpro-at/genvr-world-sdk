import { describe, expect, it } from 'vitest';
import { READY_POSES } from '@genvr/contracts';
import { labPoseLimit, labStandPose, labTPose, posedAt, readyPose } from '../src/lab/index.js';

describe('ready poses (board A24)', () => {
  it('every ready pose stays inside the joint law', () => {
    for (const id of READY_POSES) {
      const pose = readyPose(id);
      expect(labPoseLimit(labStandPose(), pose).stopped, id).toEqual([]);
    }
    expect(readyPose('t-pose')).toEqual(labTPose());
    expect(readyPose('wave')['R.arm.up']).toBeGreaterThan(60);
    expect(readyPose('a-pose')['L.arm.up']).toBe(readyPose('a-pose')['R.arm.up']);
  });
  it('strength blends from standing and mirror swaps the sides', () => {
    const wave = readyPose('wave');
    const stand = labStandPose();
    expect(posedAt(wave, 0, false).pose).toEqual(stand);
    expect(posedAt(wave, 1, false).pose).toEqual(wave);
    const half = posedAt(wave, 0.5, false).pose['R.arm.up']!;
    expect(half).toBeCloseTo((stand['R.arm.up']! + wave['R.arm.up']!) / 2, 5);
    const mirrored = posedAt(wave, 1, true).pose;
    expect(mirrored['L.arm.up']).toBeCloseTo(wave['R.arm.up']!, 5);
    expect(mirrored['R.arm.up']).toBeCloseTo(wave['L.arm.up']!, 5);
  });
  it('a strength past 100% stops where a body can go', () => {
    const over = posedAt(readyPose('reach'), 1.5, false);
    expect(over.stopped.length).toBeGreaterThan(0);
    expect(labPoseLimit(labStandPose(), over.pose).stopped).toEqual([]);
  });
});

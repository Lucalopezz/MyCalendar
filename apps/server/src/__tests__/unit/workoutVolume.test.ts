import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Exercise, MuscleGroup, WorkoutPlan } from '@meu-espaco/shared';
import {
  applyVolumeLayersToPlan,
  classifyVolumeStatus,
  computePlanVolume,
} from '../../utils/workoutVolume.js';

const MUSCLES: MuscleGroup[] = [
  { id: 'peito', name: 'Peito', region: 'upper', minSets: 6, maxSets: 14, sortOrder: 0 },
  { id: 'triceps', name: 'Tríceps', region: 'upper', minSets: 4, maxSets: 12, sortOrder: 1 },
  { id: 'deltoide_posterior', name: 'Deltóide Posterior', region: 'upper', minSets: 4, maxSets: 10, sortOrder: 2 },
];

const BENCH: Exercise = {
  id: 'ex_bench',
  name: 'Supino Reto',
  primaryMuscleId: 'peito',
  secondaryMuscles: [{ muscleGroupId: 'triceps', factor: 0.5 }],
  equipment: 'Barra',
  baseLoadKg: null,
  defaultSets: 3,
  repRange: '6-10',
  notes: '',
  performed: true,
  isCustom: false,
};

const FACE_PULL: Exercise = {
  id: 'ex_face_pull',
  name: 'Face Pull',
  primaryMuscleId: 'deltoide_posterior',
  secondaryMuscles: [],
  equipment: 'Cabo',
  baseLoadKg: null,
  defaultSets: 2,
  repRange: '12-15',
  notes: '',
  performed: true,
  isCustom: false,
};

function buildSamplePlan(): WorkoutPlan {
  return {
    id: 'wp_1',
    name: 'Upper / Lower',
    subtitle: '',
    active: true,
    activeLayerId: null,
    folderId: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    weekSchedule: {
      seg: 'ws_u1',
      ter: null,
      qua: null,
      qui: 'ws_u1',
      sex: null,
      sab: null,
      dom: null,
    },
    sessions: [
      {
        id: 'ws_u1',
        planId: 'wp_1',
        name: 'Upper A',
        subtitle: '',
        color: '#1a73e8',
        sortOrder: 0,
        exercises: [
          {
            id: 'wse_1',
            exerciseId: 'ex_bench',
            sets: 3,
            repRange: '6-10',
            baseLoadKg: 80,
            restSeconds: 120,
            notes: '',
            sortOrder: 0,
            exercise: BENCH,
          },
        ],
      },
      {
        id: 'ws_unused',
        planId: 'wp_1',
        name: 'Extra',
        subtitle: '',
        color: '#0b8043',
        sortOrder: 1,
        exercises: [
          {
            id: 'wse_2',
            exerciseId: 'ex_face_pull',
            sets: 4,
            repRange: '12-15',
            baseLoadKg: null,
            restSeconds: 60,
            notes: '',
            sortOrder: 0,
            exercise: FACE_PULL,
          },
        ],
      },
    ],
    layers: [
      {
        id: 'wpl_2',
        planId: 'wp_1',
        name: 'Camada 2',
        description: '',
        sortOrder: 1,
        items: [
          {
            id: 'wli_add_fp',
            sessionId: 'ws_u1',
            action: 'add_exercise',
            sessionExerciseId: null,
            exerciseId: 'ex_face_pull',
            setsDelta: 2,
            repRange: '12-15',
            baseLoadKg: null,
            restSeconds: 60,
            notes: 'Extra ombro',
            insertPosition: 0,
            sortOrder: 0,
            exercise: FACE_PULL,
          },
          {
            id: 'wli_add_bench',
            sessionId: 'ws_u1',
            action: 'add_sets',
            sessionExerciseId: 'wse_1',
            exerciseId: null,
            setsDelta: 1,
            repRange: '6-10',
            baseLoadKg: null,
            restSeconds: 120,
            notes: '',
            insertPosition: null,
            sortOrder: 1,
          },
        ],
      },
      {
        id: 'wpl_3',
        planId: 'wp_1',
        name: 'Camada 3',
        description: '',
        sortOrder: 2,
        items: [
          {
            id: 'wli_stack_fp',
            sessionId: 'ws_u1',
            action: 'add_sets',
            sessionExerciseId: 'wli_add_fp',
            exerciseId: null,
            setsDelta: 1,
            repRange: '12-15',
            baseLoadKg: null,
            restSeconds: 60,
            notes: '',
            insertPosition: null,
            sortOrder: 0,
          },
        ],
      },
    ],
  };
}

describe('Unit — utils/workoutVolume', () => {
  it('classifies muscle volume status against target min/max boundaries', () => {
    assert.equal(classifyVolumeStatus(5.5, 6, 14), 'below');
    assert.equal(classifyVolumeStatus(6, 6, 14), 'optimal');
    assert.equal(classifyVolumeStatus(14, 6, 14), 'optimal');
    assert.equal(classifyVolumeStatus(14.5, 6, 14), 'above');
  });

  it('computes fractional and direct weekly volume ignoring unscheduled sessions', () => {
    const plan = buildSamplePlan();
    const vol = computePlanVolume(plan, MUSCLES);

    // ws_u1 scheduled 2x/week with 3 sets of Bench -> 6 direct Peito, 3 secondary Tríceps
    assert.equal(vol.sessionsPerWeek, 2);
    assert.equal(vol.totalDirectSets, 6);

    const chest = vol.byMuscle.find((m) => m.muscleGroupId === 'peito')!;
    assert.equal(chest.directSets, 6);
    assert.equal(chest.secondarySets, 0);
    assert.equal(chest.totalSets, 6);
    assert.equal(chest.statusDirect, 'optimal');

    const triceps = vol.byMuscle.find((m) => m.muscleGroupId === 'triceps')!;
    assert.equal(triceps.directSets, 0);
    assert.equal(triceps.secondarySets, 3);
    assert.equal(triceps.totalSets, 3);
    assert.equal(triceps.statusTotal, 'below');

    // Unscheduled session has frequencyPerWeek = 0 and contributes 0 to weekly totals
    const unused = vol.bySession.find((s) => s.sessionId === 'ws_unused')!;
    assert.equal(unused.frequencyPerWeek, 0);
    assert.equal(unused.totalSets, 4);
    const rearDelt = vol.byMuscle.find((m) => m.muscleGroupId === 'deltoide_posterior')!;
    assert.equal(rearDelt.directSets, 0);
  });

  it('stacks layers cumulatively, honors insertPosition and supports add_sets on prior-layer exercises', () => {
    const plan = buildSamplePlan();

    // Base (null) returns unmodified sessions
    const base = applyVolumeLayersToPlan(plan, null);
    assert.equal(base.sessions[0].exercises.length, 1);
    assert.equal(base.sessions[0].exercises[0].sets, 3);

    // Layer 2 inserts Face Pull at index 0 (2 sets) and increments Bench to 4 sets
    const layer2 = applyVolumeLayersToPlan(plan, 'wpl_2');
    assert.equal(layer2.sessions[0].exercises.length, 2);
    assert.equal(layer2.sessions[0].exercises[0].id, 'wli_add_fp');
    assert.equal(layer2.sessions[0].exercises[0].sets, 2);
    assert.equal(layer2.sessions[0].exercises[1].sets, 4);

    // Layer 3 builds on Layer 2 and increments Face Pull to 3 sets -> weekly direct = (3+4)*2 = 14
    const layer3 = applyVolumeLayersToPlan(plan, 'wpl_3');
    assert.equal(layer3.sessions[0].exercises[0].sets, 3);
    assert.equal(layer3.sessions[0].exercises[1].sets, 4);

    const vol3 = computePlanVolume(layer3, MUSCLES);
    assert.equal(vol3.totalDirectSets, 14);
    assert.equal(vol3.byMuscle.find((m) => m.muscleGroupId === 'deltoide_posterior')!.directSets, 6);
  });
});

import { describe, expect, it } from 'vitest';
import { analyze, validate } from '../src/decision/analyze';
import { decisionMemo } from '../src/decision/memo';
import type { Experiment } from '../src/decision/types';
import { EXAMPLE_RUNS } from '../src/example/priceDrop';

interface Scenario {
  conversions?: number;
  optOuts?: number;
  users?: number;
  observedDays?: number;
  higherIsBetter?: boolean;
}

/** Control: 40,000 users, 8% conversion, 3% opt-out. Arguments set the treatment arm. */
function experiment({ conversions = 3600, optOuts = 1200, users = 40_000, observedDays = 14, higherIsBetter = true }: Scenario = {}): Experiment {
  return {
    name: 'test',
    alpha: 0.05,
    plannedPerArm: 33_000,
    plannedDays: 14,
    observedDays,
    treatmentShare: 0.5,
    users: { control: 40_000, treatment: users },
    primary: { name: 'conversion', kind: 'proportion', higherIsBetter, mde: 0.006, successes: { control: 3200, treatment: conversions } },
    guardrails: [{ name: 'opt-out', kind: 'proportion', higherIsBetter: false, margin: 0.003, successes: { control: 1200, treatment: optOuts } }],
    secondary: [],
  };
}

const call = (s?: Scenario) => analyze(experiment(s)).call;

describe('decision rules', () => {
  it('ships a significant win with a passing guardrail', () => {
    const a = analyze(experiment());
    expect(a.call).toBe('SHIP');
    expect(a.guardrails[0].status).toBe('passed');
  });
  it('does not ship on a sample ratio mismatch, however good the numbers', () => {
    const a = analyze(experiment({ users: 38_000 }));
    expect(a.srm.mismatch).toBe(true);
    expect(a.call).toBe('ITERATE');
    expect(a.reasons[0]).toMatch(/Sample ratio mismatch/);
  });
  it('refuses an early read', () => {
    const a = analyze(experiment({ observedDays: 6 }));
    expect(a.early).toBe(true);
    expect(a.call).toBe('ITERATE');
  });
  it('iterates on a win that harms a guardrail, stops a harm with no win', () => {
    expect(call({ optOuts: 1600 })).toBe('ITERATE');
    expect(call({ optOuts: 1600, conversions: 3200 })).toBe('STOP');
  });
  it('holds back a win when the guardrail is unresolved', () => {
    const a = analyze(experiment({ optOuts: 1280 }));
    expect(a.guardrails[0].status).toBe('inconclusive');
    expect(a.call).toBe('ITERATE');
  });
  it('stops a significant loss, and a null result that rules out the minimum effect', () => {
    expect(call({ conversions: 2800 })).toBe('STOP');
    expect(call({ conversions: 3200 })).toBe('STOP');
  });
  it('iterates on a null result that could still hide a worthwhile effect', () => {
    expect(call({ conversions: 3320 })).toBe('ITERATE');
  });
  it('respects a lower-is-better primary metric', () => {
    expect(call({ conversions: 2800, higherIsBetter: false })).toBe('SHIP');
    expect(call({ conversions: 3600, higherIsBetter: false })).toBe('STOP');
  });
});

describe('input validation', () => {
  it('rejects impossible counts and blank values', () => {
    expect(validate(experiment({ conversions: 50_000 }))).toHaveLength(1);
    expect(validate(experiment({ users: NaN })).length).toBeGreaterThan(0);
    expect(() => analyze(experiment({ conversions: -1 }))).toThrow(/conversion/);
  });
});

describe('worked example (seeded synthetic data)', () => {
  it('run 1: the crash bug is caught as SRM even though conversion looks great', () => {
    const e = EXAMPLE_RUNS.srm();
    const a = analyze(e);
    expect(a.srm.mismatch).toBe(true);
    expect(a.primary.pValue).toBeLessThan(0.05);
    expect(a.call).toBe('ITERATE');
    expect(decisionMemo(e, a)).toContain('Invalid because of the sample ratio mismatch');
  });
  it('run 2: conversion wins but the opt-out guardrail is harmed', () => {
    const a = analyze(EXAMPLE_RUNS.fixed());
    expect(a.srm.mismatch).toBe(false);
    expect(a.early).toBe(false);
    expect(a.guardrails.map((g) => g.status)).toEqual(['harmed', 'passed']);
    expect(a.call).toBe('ITERATE');
  });
  it('is reproducible', () => {
    expect(EXAMPLE_RUNS.fixed()).toEqual(EXAMPLE_RUNS.fixed());
  });
});

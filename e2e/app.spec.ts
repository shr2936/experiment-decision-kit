import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('planner recalculates as inputs change', async ({ page }) => {
  const perArm = page.getByTestId('per-arm');
  const before = await perArm.textContent();
  await page.getByLabel('Minimum effect (percentage points)').fill('0.4');
  await expect(perArm).not.toHaveText(before!);
});

test('worked example: SRM first, then a harmed guardrail', async ({ page }) => {
  await page.getByRole('button', { name: 'Example: run 1 (crash bug)' }).click();
  await expect(page.getByTestId('call')).toHaveText('ITERATE');
  await expect(page.getByTestId('srm')).toContainText('Sample ratio mismatch');
  await expect(page.getByTestId('memo')).toContainText('Invalid because of the sample ratio mismatch');

  await page.getByRole('button', { name: 'Example: run 2 (fixed)' }).click();
  await expect(page.getByTestId('srm')).toContainText('No sample ratio mismatch');
  await expect(page.getByTestId('reasons')).toContainText('Guardrail harmed: Notification opt-out rate');
});

test('a hand-typed experiment can be analysed, exported and re-imported', async ({ page }) => {
  const fill = (label: string, value: string) => page.getByLabel(label, { exact: true }).fill(value);
  await fill('Experiment name', '<b>Typed</b>');
  await fill('Alpha', '0.05');
  await fill('Planned users per arm', '10000');
  await fill('Planned enrolment days', '14');
  await fill('Enrolment days run', '14');
  await fill('Intended treatment share (%)', '50');
  await fill('Control users', '10000');
  await fill('Treatment users', '10000');
  await fill('Metric name', 'Signups');
  await fill('Minimum effect or margin', '1');
  await fill('Control count or mean', '1000');
  await fill('Treatment count or mean', '1200');
  await page.getByRole('button', { name: 'Analyze' }).click();
  await expect(page.getByTestId('call')).toHaveText('SHIP');
  await expect(page.getByTestId('memo')).toContainText('<b>Typed</b>');

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const path = await (await download).path();
  expect(JSON.parse(readFileSync(path, 'utf8')).primary.successes.treatment).toBe(1200);

  await fill('Treatment count or mean', '1000');
  await expect(page.getByTestId('call')).toBeHidden();
  await page.getByLabel('Import JSON').setInputFiles({ name: 'e.json', mimeType: 'application/json', buffer: readFileSync(path) });
  await expect(page.getByTestId('call')).toHaveText('SHIP');
});

test('invalid input shows an error and no decision', async ({ page }) => {
  await page.getByRole('button', { name: 'Analyze' }).click();
  await expect(page.getByRole('alert')).toContainText('users must be a whole number');
  await expect(page.getByTestId('call')).toBeHidden();
});

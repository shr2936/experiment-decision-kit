// Regenerates docs/examples/ from the seeded synthetic runs.
import { writeFileSync } from 'node:fs';
import { analyze } from '../src/decision/analyze';
import { decisionMemo } from '../src/decision/memo';
import { EXAMPLE_RUNS } from '../src/example/priceDrop';

for (const [id, run] of Object.entries(EXAMPLE_RUNS)) {
  const experiment = run();
  const analysis = analyze(experiment);
  writeFileSync(`docs/examples/memo-${id}.md`, decisionMemo(experiment, analysis));
  writeFileSync(`docs/examples/experiment-${id}.json`, JSON.stringify(experiment, null, 2) + '\n');
  console.log(`${id}: ${analysis.call}`);
}

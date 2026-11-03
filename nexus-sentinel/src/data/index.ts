import { generateDataset } from './generate';
import type { Dataset } from './types';

export type LoadStage = { label: string; progress: number };

export async function loadDataset(onStage: (s: LoadStage) => void, opts: { fail?: boolean } = {}): Promise<Dataset> {
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const stages = [
    'Establishing secure session',
    'Loading asset inventory · 7,000 endpoints',
    'Correlating vulnerability intelligence',
    'Evaluating patch compliance & deployments',
    'Synchronising incident queue (simulated ServiceNow)'
  ];
  onStage({ label: stages[0], progress: 0.08 });
  await wait(260);
  onStage({ label: stages[1], progress: 0.28 });
  await wait(120);
  if (opts.fail) {
    await wait(500);
    throw new Error('Inventory service returned HTTP 503 (simulated failure injected via ?fail=1).');
  }
  const data = generateDataset();
  onStage({ label: stages[2], progress: 0.6 });
  await wait(220);
  onStage({ label: stages[3], progress: 0.8 });
  await wait(200);
  onStage({ label: stages[4], progress: 0.96 });
  await wait(220);
  return data;
}

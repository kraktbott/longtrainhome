import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { CARS } from '../src/content/cars';
import { SPECIALTIES } from '../src/content/specialties';
import { formatNumber } from '../src/core/format';
import { describeTrain, play, type Plan, type Report } from './bots';

const plans: Plan[] = [
  { style: 'optimizer', sessionMinutes: 15, gapHours: 12 },
  { style: 'casual', sessionMinutes: 15, gapHours: 12 },
  { style: 'decorator', sessionMinutes: 15, gapHours: 12 },
  { style: 'hunter', sessionMinutes: 15, gapHours: 12 },
  { style: 'rarely', sessionMinutes: 10, gapHours: 24 },
  // One long sitting, to see pacing without any earnings while away.
  { style: 'casual', sessionMinutes: 999, gapHours: 0 },
];
const SEEDS = [1, 2, 3];
const QUICK = ['casual', 'decorator'];
const label = (p: Plan) => (p.gapHours === 0 ? `${p.style}*` : p.style);

/** Every plan and seed is its own job, shared out over the processor cores. Slow plans go first. */
async function inParallel(): Promise<Report[][]> {
  const results: Report[][] = plans.map(() => []);
  const jobs = plans.flatMap((_, plan) => SEEDS.map((seed, n) => ({ plan, seed, n })))
    .sort((x, y) => Number(QUICK.includes(plans[x.plan]?.style ?? 'casual')) - Number(QUICK.includes(plans[y.plan]?.style ?? 'casual')));
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { plan, seed, n } = job;
      (results[plan] as Report[])[n] = await new Promise<Report>((resolve, reject) => {
        const child = fork(import.meta.filename, [String(plan), String(seed)], { execArgv: process.execArgv });
        child.once('message', (m) => resolve(m as Report));
        child.once('error', reject);
        child.once('exit', (code) => code && reject(new Error(`Simulation ${plan} failed`)));
      });
    }
  };
  await Promise.all(Array.from({ length: availableParallelism() }, worker));
  return results;
}
const only = process.argv[2] === undefined ? undefined : plans[Number(process.argv[2])];
if (only) {
  process.send?.(play(only, Number(process.argv[3])));
} else {
  report(await inParallel());
}

function report(results: Report[][]): void {

const median = (list: number[]): number => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? NaN;
const problems: string[] = [];
const pad = (v: string | number, n: number) => String(v).padStart(n);

console.log('Region 1 with the full rules. Medians of 3 seeds.\n* = one sitting with no time away\n');
console.log('style       session  sessions  minutes  layout value  longest wait      train  types that matter  coins/s at end    won/met  served  finds  charm');
const all: Record<string, Report[]> = {};
plans.forEach((plan, i) => {
  const runs = results[i] ?? [];
  all[label(plan)] = runs;
  const mid = (f: (r: Report) => number) => median(runs.map(f));
  const slowest = runs.reduce((a, b) => (b.longestWait > a.longestWait ? b : a));
  console.log(
    label(plan).padEnd(11), pad(`${plan.sessionMinutes}m`, 7), pad(mid((r) => r.sessions), 9), pad(mid((r) => r.minutes).toFixed(0), 8),
    pad(`${mid((r) => r.layoutValue).toFixed(2)}x`, 13), pad(`${slowest.longestWait}s at ${slowest.longestWaitAt.toFixed(0)}m`, 13),
    pad(mid((r) => r.state.train.length), 10), pad(mid((r) => r.typesThatMatter), 19), pad(formatNumber(mid((r) => r.state.stats.bestRate)), 15),
    pad(`${mid((r) => r.state.stats.encountersWon)}/${mid((r) => r.state.stats.encountersWon + r.state.stats.encountersLost)}`, 10),
    pad(`${mid((r) => r.state.stats.requestsServed)}/${mid((r) => r.asked)}`, 7), pad(mid((r) => r.findsOwned), 6), pad(mid((r) => r.state.stats.bestCharm), 6),
  );
  if (runs.some((r) => !r.finished)) problems.push(`${label(plan)} did not finish region 1`);
  const sessions = mid((r) => r.sessions);
  if (plan.sessionMinutes === 15 && (sessions < 5 || sessions > 8)) problems.push(`${plan.style} took ${sessions} sessions (target 5-8)`);
});

console.log('\nMinute each car was first bought (median)');
console.log('car          stop', ...plans.map((p) => pad(label(p), 10)));
for (const car of CARS.filter((c) => c.base > 0)) {
  const times = plans.map((p) => median((all[label(p)] ?? []).map((r) => r.firstBought[car.kind] ?? NaN)));
  console.log(car.name.padEnd(12), pad(car.unlockStop, 4), ...times.map((t) => pad(Number.isNaN(t) ? '-' : t.toFixed(1), 10)));
}

const strong = all.optimizer ?? [];
const value = median(strong.map((r) => r.layoutValue));
if (value < 1.4 || value > 1.8) problems.push(`strong layout is worth ${value.toFixed(2)}x (target 1.4-1.8x)`);
if (median(strong.map((r) => r.typesThatMatter)) < 6) problems.push('fewer than 6 car types matter in the strongest train');
for (const run of strong) {
  const missing = CARS.filter((c) => c.base > 0 && !run.state.train.some((t) => t.kind === c.kind));
  if (missing.length > 0) problems.push(`strongest train leaves out ${missing.map((c) => c.name).join(', ')}`);
}
// A specialty nobody good at the game ever takes is not a choice.
console.log('\nSpecialties strong players ended with, out of 9 trains (optimizer, hunter, rarely):');
const strongTrains = ['optimizer', 'hunter', 'rarely'].flatMap((s) => (all[s] ?? []).map((r) => r.state.train));
for (const [kind, pair] of Object.entries(SPECIALTIES)) {
  const counts = pair.map((s) => strongTrains.flat().filter((c) => c.specialty === s.id).length);
  console.log(`${kind.padEnd(12)} ${pair.map((s, i) => `${s.name} ${counts[i] ?? 0}`).join(', ')}`);
  if (counts.reduce((a, b) => a + b, 0) >= 6 && Math.min(...counts) === 0) problems.push(`${kind}: strong players never choose ${pair[counts.indexOf(0)]?.name ?? ''}`);
}
console.log('\nOptimizer train at the end (front first):');
if (strong[0]) console.log(describeTrain(strong[0].state));

console.log(problems.length ? `\nMISSED TARGETS\n- ${problems.join('\n- ')}` : '\nAll section 14 balance targets met.');
if (problems.length) process.exitCode = 1;
}

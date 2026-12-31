// Runs the four independent checks at the same time and fails if any of them fails.
import { spawn } from 'node:child_process';
const steps = ['typecheck', 'lint', 'test', 'build'];
const run = (name) =>
  new Promise((resolve) => {
    const started = Date.now();
    let output = '';
    const child = spawn('npm', ['run', '--silent', name], { stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('close', (code) => {
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      console.log(`${output.trimEnd()}\n${code === 0 ? 'PASS' : 'FAIL'} ${name} (${seconds}s)\n`);
      resolve(code ?? 1);
    });
  });
const codes = await Promise.all(steps.map(run));
process.exit(codes.every((c) => c === 0) ? 0 : 1);

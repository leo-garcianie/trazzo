import { fork } from 'node:child_process';

/**
 * Both processes in one server, which is what gets paid for. If one ends, so
 * does the other, and the host starts them again.
 */
const children = ['main.js', 'worker.js'].map((file) =>
  fork(new URL(file, import.meta.url)),
);
let stopping = false;
const stop = () => {
  stopping = true;
  for (const child of children) child.kill('SIGTERM');
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
for (const child of children) {
  child.on('exit', (code) => {
    if (!stopping) process.exitCode = code || 1;
    stop();
  });
}

import { cpSync, mkdirSync, rmSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const source = new URL('frontend/', root);
const output = new URL('dist/', root);
const chart = new URL('node_modules/chart.js/', root);
const vendor = new URL('assets/vendor/', output);

rmSync(output, { recursive: true, force: true });
mkdirSync(vendor, { recursive: true });
cpSync(new URL('index.html', source), new URL('index.html', output));
cpSync(new URL('assets/js/', source), new URL('assets/js/', output), { recursive: true });
cpSync(new URL('dist/chart.umd.min.js', chart), new URL('chart.umd.min.js', vendor));
cpSync(new URL('dist/chart.umd.min.js.map', chart), new URL('chart.umd.min.js.map', vendor));
cpSync(new URL('LICENSE.md', chart), new URL('chart.LICENSE.md', vendor));

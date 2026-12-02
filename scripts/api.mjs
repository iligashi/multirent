// Runs the .NET API (https://github.com/iligashi/multirent-api) for local development:
//
//   node scripts/api.mjs dev       start it with hot reload on http://localhost:5080
//   node scripts/api.mjs migrate   apply the database migrations
//   node scripts/api.mjs seed      load the starter data (owner account, cars, locations, ...)
//
// Settings (DB_*, JWT_*, CLIENT_URL, ...) come from api.env, which `npm run setup` creates.
// An older checkout's server/.env is still read when api.env does not exist yet.
//
// The API checkout is expected next to this repo: ../multirent-api, or ../nexorarent-api for a
// checkout from before the rename. Set API_DIR (or the older DOTNET_API_DIR) to use another location.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const commands = ['dev', 'migrate', 'seed'];
const command = process.argv[2];
if (!commands.includes(command)) {
  console.error(`Usage: node scripts/api.mjs <${commands.join('|')}>`);
  process.exit(2);
}

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envFile = [path.join(repoRoot, 'api.env'), path.join(repoRoot, 'server', '.env')].find(existsSync);
if (envFile) {
  process.loadEnvFile(envFile);
  if (!envFile.endsWith('api.env')) {
    console.warn('[api] Using server/.env from before Express was removed; rename it to api.env.');
  }
} else {
  console.error('[api] api.env not found. Run `npm run setup` first.');
  process.exit(1);
}

const siblingApi = ['multirent-api', 'nexorarent-api'].map((name) => path.join(repoRoot, '..', name)).find((dir) => existsSync(dir));
const apiDir = path.resolve(process.env.API_DIR || process.env.DOTNET_API_DIR || siblingApi || path.join(repoRoot, '..', 'multirent-api'));
const project = path.join(apiDir, 'src', 'NexoraRent.Api');
if (!existsSync(project)) {
  console.error(`[api] .NET API not found at ${apiDir}.`);
  console.error('[api] Clone it next to this repo: git clone https://github.com/iligashi/multirent-api.git ../multirent-api');
  console.error('[api] or set API_DIR to its folder.');
  process.exit(1);
}

const shell = process.platform === 'win32';
if (spawnSync('dotnet', ['--version'], { stdio: 'ignore', shell }).status !== 0) {
  console.error('[api] The .NET 10 SDK is not installed: https://dotnet.microsoft.com/download');
  process.exit(1);
}

const port = process.env.API_PORT || process.env.DOTNET_API_PORT || '5080';
const args = command === 'dev'
  ? ['watch', '--non-interactive', '--project', project, 'run', '--', '--urls', `http://localhost:${port}`]
  : ['run', '--project', project, '--', command];

const child = spawn('dotnet', args, {
  cwd: apiDir,
  stdio: 'inherit',
  shell,
  env: {
    ...process.env,
    ASPNETCORE_ENVIRONMENT: 'Development',
    DOTNET_ENVIRONMENT: 'Development',
    // Local uploads stay in this repo (uploads/), next to the database they belong to.
    UPLOADS_DIR: process.env.UPLOADS_DIR || path.join(repoRoot, 'uploads'),
  },
});

const stop = () => child.kill('SIGINT');
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
child.on('exit', (code) => process.exit(code ?? 0));

// Fallback for Windows environments where the standard Sites helper cannot
// spawn Git. Uses Git's HTTPS protocol without launching subprocesses.
// Credential JSON is read from hidden stdin, never stored or printed.
import fs from 'node:fs';
import { readFile, readdir, mkdir, writeFile, cp } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import git from 'isomorphic-git';
import http from 'isomorphic-git/http/node';
import { create as createTar } from 'tar';
const root = resolve(import.meta.dirname, '..');
let credential;
try {
  console.log('Ready for Site credential JSON on stdin (input is hidden).');
  if (process.stdin.isTTY) process.stdin.setRawMode(true);
  process.stdin.setEncoding('utf8');
  const input = await new Promise((resolveInput, reject) => {
    let buffer = '';
    const onData = (chunk) => {
      for (const character of chunk) {
        if (character === '\u0003') { reject(new Error('Cancelled')); return; }
        if (character === '\r' || character === '\n') {
          process.stdin.off('data', onData);
          if (process.stdin.isTTY) process.stdin.setRawMode(false);
          process.stdin.pause();
          resolveInput(buffer); return;
        }
        if (character === '\u007f' || character === '\b') buffer = buffer.slice(0, -1);
        else buffer += character;
      }
    };
    process.stdin.on('data', onData);
  });
  credential = JSON.parse(input);
  const manifest = JSON.parse(await readFile(resolve(root, '.openai/hosting.json'), 'utf8'));
  const url = new URL(credential.remote_url);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw new Error('Invalid source URL');
  if (credential.auth_mode !== 'http_extra_header' || !credential.token || /[\r\n\0]/.test(credential.token)) throw new Error('Invalid credential');
  if (Date.parse(credential.token_expires_at) <= Date.now()) throw new Error('Credential expired');
  if (!/^[a-zA-Z0-9/_-]+$/.test(credential.branch)) throw new Error('Invalid branch');
  const headers = { Authorization: 'Bearer ' + credential.token };
  const common = { fs, http, dir: root, url: credential.remote_url };
  // The client mutates protocol headers; use fresh headers for each request.
  const remoteRefs = await git.listServerRefs({ ...common, headers: { ...headers }, prefix: 'refs/heads/' });
  const remoteHead = remoteRefs.find((ref) => ref.ref === 'refs/heads/' + credential.branch)?.oid;
  if (!fs.existsSync(resolve(root, '.git'))) await git.init({ fs, dir: root, defaultBranch: credential.branch });
  let localHead;
  try { localHead = await git.resolveRef({ fs, dir: root, ref: 'HEAD' }); } catch { /* New source. */ }
  if (remoteHead && localHead !== remoteHead) throw new Error('Remote history differs; reconcile before publishing.');
  if (process.argv.includes('--check')) {
    console.log(JSON.stringify({ project_id: manifest.project_id, checkout_path: root, commit_sha: localHead, remote_matches: remoteHead === localHead }));
    process.exit(0);
  }
  async function collect(directory) {
    const entries = await readdir(directory, { withFileTypes: true });
    const result = [];
    for (const entry of entries) {
      const path = resolve(directory, entry.name);
      if (entry.isSymbolicLink()) throw new Error('Source must not contain symlinks');
      if (entry.isDirectory()) result.push(...await collect(path));
      else if (entry.isFile()) result.push(relative(root, path).replaceAll('\\', '/'));
    }
    return result;
  }
  const paths = ['.gitignore', '.openai/hosting.json', 'package.json', 'package-lock.json', 'README.md', ...await collect(resolve(root, 'dist')), ...await collect(resolve(root, 'scripts'))];
  for (const filepath of paths) await git.add({ fs, dir: root, filepath });
  const commit = await git.commit({ fs, dir: root, message: 'Build Pitur Split demo website', author: { name: 'Sites', email: 'sites@users.noreply.openai.com' } });
  console.log('Source committed. Uploading verified website source…');
  const push = await git.push({ ...common, headers: { ...headers }, ref: credential.branch, remoteRef: credential.branch, force: false });
  if (!push.ok) throw new Error('Source push was not confirmed');
  const verified = await git.listServerRefs({ ...common, headers: { ...headers }, prefix: 'refs/heads/' });
  if (verified.find((ref) => ref.ref === 'refs/heads/' + credential.branch)?.oid !== commit) throw new Error('Remote verification failed');
  // Package the committed static tree in the same dist/.openai layout as Sites.
  const stage = resolve(root, 'artifacts/package-' + commit.slice(0, 12));
  await mkdir(stage, { recursive: true });
  await cp(resolve(root, 'dist'), resolve(stage, 'dist'), { recursive: true, dereference: false });
  await mkdir(resolve(stage, 'dist/.openai'), { recursive: true });
  await writeFile(resolve(stage, 'dist/.openai/hosting.json'), JSON.stringify(manifest, null, 2) + '\n');
  const archive = resolve(root, '../pitur-split-deploy.tar.gz');
  await createTar({ file: archive, cwd: stage, gzip: true, portable: true }, ['dist']);
  const after = await git.statusMatrix({ fs, dir: root, filepaths: paths });
  if (after.some(([, head, workdir, staged]) => head !== workdir || head !== staged)) throw new Error('Source changed during packaging');
  const result = { project_id: manifest.project_id, checkout_path: root, commit_sha: commit, archive };
  await writeFile(resolve(root, 'artifacts/publish-result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
} catch (error) {
  const message = String(error.stack || error.message || 'Portable publication preparation failed');
  console.error(credential?.token ? message.split(credential.token).join('[redacted]') : message);
  process.exitCode = 1;
} finally {
  if (process.stdin.isTTY && process.stdin.isRaw) process.stdin.setRawMode(false);
  process.stdin.pause();
}

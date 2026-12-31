import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { once } from 'node:events';

const root = dirname(fileURLToPath(import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'wave-test-'));
let child;
async function start() {
  child = spawn(process.execPath, [join(root, 'server.mjs')], {
    env: { ...process.env, PORT: '0', WAVE_DATA_DIR: dir }, stdio: ['ignore', 'pipe', 'pipe']
  });
  return new Promise((resolve, reject) => {
    let output = '';
    child.stdout.on('data', chunk => {
      output += chunk;
      const match = output.match(/http:\/\/127\.0\.0\.1:\d+/);
      if (match) resolve(match[0]);
    });
    child.once('error', reject);
    child.once('exit', code => reject(Error('Server exited: ' + code)));
  });
}
async function stop() {
  if (!child || child.exitCode !== null) return;
  const ended = once(child, 'exit'); child.kill(); await ended;
}
try {
  let base = await start();
  const post = async (path, data) => {
    const res = await fetch(base + '/api/' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    });
    assert.ok(res.ok, path + ': ' + res.status);
    return res.json();
  };
  const get = async id => (await fetch(base + '/api/state?user=' + id)).json();
  const alice = (await post('join', { name: 'Alice' })).me;
  const bob = (await post('join', { name: 'Bob' })).me;
  const carol = (await post('join', { name: 'Carol' })).me;
  const chat = (await post('conversations', { userId: alice.id, peerId: bob.id })).conversation;
  const same = (await post('conversations', { userId: bob.id, peerId: alice.id })).conversation;
  assert.equal(same.id, chat.id);
  const controller = new AbortController();
  const live = await fetch(base + '/api/events', { signal: controller.signal });
  const reader = live.body.getReader();
  await reader.read();
  await post('messages', { userId: alice.id, conversationId: chat.id, text: 'First' });
  const change = await reader.read();
  assert.match(new TextDecoder().decode(change.value), /event: change/);
  controller.abort();
  await post('messages', { userId: alice.id, conversationId: chat.id, text: 'Second' });
  await post('messages', { userId: bob.id, conversationId: chat.id, text: 'Reply' });
  assert.deepEqual((await get(bob.id)).conversations[0].messages.map(m => m.text), ['First', 'Second', 'Reply']);
  assert.equal((await get(carol.id)).conversations.length, 0);
  await stop(); base = await start();
  assert.equal((await get(alice.id)).conversations[0].messages.length, 3);
  assert.equal((await fetch(base + '/')).status, 200);
  console.log('PASS: join, direct chats, multiple messages, replies, persistence and page delivery');
} finally {
  await stop();
  rmSync(dir, { recursive: true, force: true });
}

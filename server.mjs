import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.WAVE_DATA_DIR || join(root, 'data');
const dataFile = join(dataDir, 'store.json');
mkdirSync(dataDir, { recursive: true });
const store = existsSync(dataFile)
  ? JSON.parse(readFileSync(dataFile, 'utf8'))
  : { users: [], conversations: [] };
const streams = new Set();
const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']]
]);
function save() {
  const temporary = dataFile + '.tmp';
  writeFileSync(temporary, JSON.stringify(store, null, 2));
  renameSync(temporary, dataFile);
  for (const stream of streams) stream.write('event: change\ndata: {}\n\n');
}
function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}
async function body(req) {
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (text.length > 20000) throw new Error('Request is too large.');
  }
  return JSON.parse(text || '{}');
}
function user(id) { return store.users.find(item => item.id === id); }
function view(id) {
  return {
    me: user(id),
    users: store.users.filter(item => item.id !== id),
    conversations: store.conversations.filter(item => item.members.includes(id))
  };
}
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/health') return json(res, 200, { status: 'ok' });
    const asset = assets.get(url.pathname);
    if (req.method === 'GET' && asset) {
      res.writeHead(200, { 'Content-Type': asset[1] });
      res.end(readFileSync(join(root, asset[0])));
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
      res.write(': connected\n\n');
      streams.add(res);
      const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), 25000);
      req.on('close', () => { clearInterval(heartbeat); streams.delete(res); });
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/state') {
      const id = url.searchParams.get('user');
      if (!user(id)) return json(res, 404, { error: 'Profile not found.' });
      return json(res, 200, view(id));
    }
    if (req.method !== 'POST') return json(res, 404, { error: 'Not found.' });
    const data = await body(req);
    if (url.pathname === '/api/join') {
      const name = String(data.name || '').trim();
      if (!name || name.length > 40) return json(res, 400, { error: 'Enter a name of 1–40 characters.' });
      const profile = { id: randomUUID(), name, joinedAt: Date.now() };
      store.users.push(profile); save();
      return json(res, 201, view(profile.id));
    }
    const me = user(data.userId);
    if (!me) return json(res, 404, { error: 'Profile not found. Join again.' });
    if (url.pathname === '/api/conversations') {
      const peer = user(data.peerId);
      if (!peer || peer.id === me.id) return json(res, 400, { error: 'Choose another member.' });
      let conversation = store.conversations.find(item => item.members.includes(me.id) && item.members.includes(peer.id));
      if (!conversation) {
        conversation = { id: randomUUID(), members: [me.id, peer.id], messages: [], createdAt: Date.now() };
        store.conversations.push(conversation); save();
      }
      return json(res, 200, { conversation, ...view(me.id) });
    }
    if (url.pathname === '/api/messages') {
      const conversation = store.conversations.find(item => item.id === data.conversationId && item.members.includes(me.id));
      const text = String(data.text || '').trim();
      if (!conversation || !text || text.length > 4000) return json(res, 400, { error: 'Choose a chat and enter up to 4,000 characters.' });
      const message = { id: randomUUID(), senderId: me.id, text, createdAt: Date.now() };
      conversation.messages.push(message); save();
      return json(res, 201, { message, ...view(me.id) });
    }
    return json(res, 404, { error: 'Not found.' });
  } catch (error) {
    if (!res.headersSent) json(res, 400, { error: 'Could not process the request.' });
    else res.end();
  }
});
server.listen(Number(process.env.PORT || 3000), process.env.HOST || '127.0.0.1', () => {
  console.log('Wave Messenger: http://127.0.0.1:' + server.address().port);
});

const $ = selector => document.querySelector(selector);
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
let state = null;
let selected = null;
let events = null;
let refreshRunning = false;
let refreshAgain = false;
let noticeTimer;
const drafts = new Map();
const seen = new Map();
const profileKey = 'wave-profile';
const rememberedKey = 'wave-remembered';
function remembered() {
  try { return JSON.parse(localStorage.getItem(rememberedKey) || '[]'); }
  catch { return []; }
}
function remember(profile) {
  const profiles = remembered().filter(item => item.id !== profile.id);
  profiles.unshift({ id: profile.id, name: profile.name });
  localStorage.setItem(rememberedKey, JSON.stringify(profiles.slice(0, 12)));
}
function savedProfiles() {
  const list = $('#saved-profile-list'), profiles = remembered();
  list.replaceChildren();
  $('#saved-profiles').hidden = !profiles.length;
  for (const profile of profiles) {
    const button = el('button', '', profile.name);
    button.type = 'button';
    button.onclick = async () => {
      button.disabled = true;
      try { enter(await api('state?user=' + encodeURIComponent(profile.id))); }
      catch {
        localStorage.setItem(rememberedKey, JSON.stringify(remembered().filter(p => p.id !== profile.id)));
        savedProfiles(); notice('প্রোফাইলটি পাওয়া যায়নি।');
      }
      finally { button.disabled = false; }
    };
    list.append(button);
  }
}
const currentId = () => state?.me?.id;
const peerOf = chat => state?.users.find(user => chat.members.includes(user.id));
const activeChat = () => state?.conversations.find(chat => chat.id === selected);
const lastMessage = chat => chat.messages.at(-1);
function notice(message) {
  const box = $('#notice');
  box.textContent = message; box.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { box.hidden = true; }, 3500);
}
async function api(path, data) {
  const response = await fetch('/api/' + path, data === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'অনুরোধ সম্পন্ন হয়নি।');
  return result;
}
function avatar(node, person) {
  const name = person?.name || '?';
  node.textContent = Array.from(name.trim())[0]?.toUpperCase() || '?';
  const colors = [
    ['#8474f7', '#5743cf'], ['#38a8ad', '#247587'], ['#df8c63', '#b95a65'],
    ['#668fe5', '#465dbd'], ['#ca78b4', '#9254b8']
  ];
  const index = Array.from(name).reduce((n, c) => n + c.codePointAt(0), 0) % colors.length;
  node.style.background = 'linear-gradient(145deg,' + colors[index].join(',') + ')';
}
function time(timestamp) {
  return new Intl.DateTimeFormat('bn-BD', { hour: 'numeric', minute: '2-digit' }).format(timestamp);
}
function day(timestamp) {
  return new Intl.DateTimeFormat('bn-BD', { dateStyle: 'medium' }).format(timestamp);
}
function setConnection(connected) {
  $('#connection-dot').classList.toggle('offline', !connected);
  $('#connection-text').textContent = connected ? 'সংযুক্ত' : 'সংযোগ বিচ্ছিন্ন';
}
function renderList() {
  const list = $('#chat-list');
  const term = $('#search').value.trim().toLocaleLowerCase();
  const chats = [...state.conversations].sort((a, b) =>
    (lastMessage(b)?.createdAt || b.createdAt) - (lastMessage(a)?.createdAt || a.createdAt));
  list.replaceChildren();
  const matches = chats.filter(chat =>
    ((peerOf(chat)?.name || '') + ' ' + (lastMessage(chat)?.text || '')).toLocaleLowerCase().includes(term));
  for (const chat of matches) {
    const peer = peerOf(chat);
    if (!peer) continue;
    const row = el('button', 'chat-row' + (chat.id === selected ? ' selected' : ''));
    row.type = 'button';
    const face = el('span', 'avatar'); avatar(face, peer);
    const copy = el('span', 'row-copy');
    copy.append(el('strong', '', peer.name), el('span', '', lastMessage(chat)?.text || 'নতুন কথোপকথন'));
    row.append(face, copy);
    const latest = lastMessage(chat);
    if (latest && latest.senderId !== currentId() && seen.get(chat.id) !== latest.id && chat.id !== selected) {
      row.append(el('span', 'unread'));
    }
    row.onclick = () => openChat(chat.id);
    list.append(row);
  }
  if (!matches.length) list.append(el('p', 'list-empty', term ? 'কোনো চ্যাট পাওয়া যায়নি।' : 'এখনও কোনো চ্যাট নেই। + চাপ দিয়ে শুরু করুন।'));
}
function renderMessages(forceBottom = false) {
  const chat = activeChat();
  const box = $('#messages');
  if (!chat) return;
  const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 70;
  const oldTop = box.scrollTop;
  const peer = peerOf(chat);
  $('#peer-name').textContent = peer?.name || 'সদস্য';
  avatar($('#peer-avatar'), peer);
  box.replaceChildren();
  let previousDay = '';
  for (const message of chat.messages) {
    const label = day(message.createdAt);
    if (label !== previousDay) {
      box.append(el('div', 'day-label', label)); previousDay = label;
    }
    const bubble = el('div', 'bubble' + (message.senderId === currentId() ? ' mine' : ''));
    const stamp = el('time', '', time(message.createdAt));
    stamp.dateTime = new Date(message.createdAt).toISOString();
    bubble.append(el('p', '', message.text), stamp);
    box.append(bubble);
  }
  if (!chat.messages.length) box.append(el('p', 'list-empty', 'প্রথম মেসেজটি লিখুন।'));
  if (forceBottom || atBottom) box.scrollTop = box.scrollHeight;
  else box.scrollTop = oldTop;
  if (lastMessage(chat)) seen.set(chat.id, lastMessage(chat).id);
}
function render() {
  if (!state) return;
  $('#my-name').textContent = state.me.name;
  avatar($('#my-avatar'), state.me);
  if (selected && !activeChat()) selected = null;
  $('#empty-chat').hidden = !!selected;
  $('#active-chat').hidden = !selected;
  renderList();
  if (selected) renderMessages();
  if ($('#member-dialog').open) memberList();
}
function openChat(id) {
  if (selected) drafts.set(selected, $('#message').value);
  selected = id;
  $('#workspace').classList.add('chat-open');
  $('#message').value = drafts.get(id) || '';
  $('#emoji-picker').hidden = true;
  render();
  renderMessages(true);
  renderList();
}
async function refresh() {
  if (!currentId()) return;
  if (refreshRunning) { refreshAgain = true; return; }
  refreshRunning = true;
  const id = currentId();
  try {
    const next = await api('state?user=' + encodeURIComponent(id));
    if (currentId() === id) { state = next; render(); }
  } catch { setConnection(false); }
  finally {
    refreshRunning = false;
    if (refreshAgain) { refreshAgain = false; void refresh(); }
  }
}
function connect() {
  events?.close();
  events = new EventSource('/api/events');
  events.onopen = () => { setConnection(true); void refresh(); };
  events.onerror = () => setConnection(false);
  events.addEventListener('change', () => { void refresh(); });
}
function enter(next) {
  state = next; selected = null; drafts.clear(); seen.clear();
  sessionStorage.setItem(profileKey, next.me.id);
  remember(next.me);
  $('#welcome').hidden = true; $('#workspace').hidden = false;
  $('#workspace').classList.remove('chat-open');
  $('#search').value = '';
  render(); connect();
}
function memberList() {
  const list = $('#member-list');
  const term = $('#member-search').value.trim().toLocaleLowerCase();
  const members = state.users.filter(user => user.name.toLocaleLowerCase().includes(term));
  list.replaceChildren();
  for (const user of members) {
    const row = el('button', 'member-row');
    const face = el('span', 'avatar'); avatar(face, user);
    row.append(face, el('strong', '', user.name));
    row.onclick = async () => {
      row.disabled = true;
      try {
        const next = await api('conversations', { userId: currentId(), peerId: user.id });
        state = next; $('#member-dialog').close(); openChat(next.conversation.id);
      } catch { notice('চ্যাট খোলা যায়নি। আবার চেষ্টা করুন।'); }
      finally { row.disabled = false; }
    };
    list.append(row);
  }
  if (!members.length) list.append(el('p', 'list-empty', term ? 'কোনো সদস্য পাওয়া যায়নি।' : 'এখনও অন্য সদস্য নেই। অন্য একটি browser tab থেকে নতুন নাম দিয়ে যোগ দিন।'));
}
function newChat() {
  if (!state) return;
  $('#member-search').value = ''; memberList();
  $('#member-dialog').showModal(); $('#member-search').focus();
}
$('#join-form').onsubmit = async event => {
  event.preventDefault();
  const button = $('#join-form button'); button.disabled = true;
  $('#join-error').textContent = '';
  try { enter(await api('join', { name: $('#name').value })); }
  catch (error) { $('#join-error').textContent = error.message; }
  finally { button.disabled = false; }
};
$('#new-chat').onclick = newChat;
$('#empty-new').onclick = newChat;
$('#close-dialog').onclick = () => $('#member-dialog').close();
$('#member-search').oninput = memberList;
$('#search').oninput = () => { if (state) renderList(); };
$('#back').onclick = () => { $('#workspace').classList.remove('chat-open'); $('#emoji-picker').hidden = true; };
$('#switch-profile').onclick = () => {
  events?.close(); events = null;
  state = null; selected = null; drafts.clear(); seen.clear();
  sessionStorage.removeItem(profileKey);
  $('#workspace').hidden = true; $('#welcome').hidden = false;
  $('#name').value = ''; $('#name').focus();
  savedProfiles();
};
$('#message-form').onsubmit = async event => {
  event.preventDefault();
  const input = $('#message');
  const text = input.value.trim();
  const chatId = selected, userId = currentId();
  if (!text || !chatId || !userId) return;
  input.value = ''; drafts.delete(chatId); $('#emoji-picker').hidden = true;
  try {
    await api('messages', { userId, conversationId: chatId, text });
    await refresh();
    if (selected === chatId) renderMessages(true);
  } catch {
    if (selected === chatId && !input.value) input.value = text;
    else drafts.set(chatId, text + (drafts.get(chatId) ? '\n' + drafts.get(chatId) : ''));
    notice('মেসেজ পাঠানো যায়নি। আবার চেষ্টা করুন।');
  }
};
$('#message').onkeydown = event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault(); $('#message-form').requestSubmit();
  }
};
for (const emoji of ['😊','👋','❤️','👍','😂','😍','🎉','🙏','🔥','💜','🙂','✨','🙌','🥰','😎','🤔','👏','💯']) {
  const button = el('button', '', emoji); button.type = 'button';
  button.onclick = () => {
    const input = $('#message');
    const start = input.selectionStart, end = input.selectionEnd;
    input.setRangeText(emoji, start, end, 'end');
    $('#emoji-picker').hidden = true; input.focus();
  };
  $('#emoji-picker').append(button);
}
$('#emoji-button').onclick = () => { $('#emoji-picker').hidden = !$('#emoji-picker').hidden; };
document.addEventListener('keydown', event => { if (event.key === 'Escape') $('#emoji-picker').hidden = true; });
document.addEventListener('click', event => {
  if (!event.target.closest('.compose-area')) $('#emoji-picker').hidden = true;
});
const saved = sessionStorage.getItem(profileKey);
savedProfiles();
window.addEventListener('storage', () => { if (!$('#welcome').hidden) savedProfiles(); });
if (saved) {
  api('state?user=' + encodeURIComponent(saved)).then(enter).catch(() => sessionStorage.removeItem(profileKey));
}

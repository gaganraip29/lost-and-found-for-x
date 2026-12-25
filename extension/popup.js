const DAY = 24 * 60 * 60 * 1000;
const $ = (id) => document.getElementById(id);

function ago(at) {
  const min = Math.floor((Date.now() - at) / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  return `${Math.floor(min / 60)} hr ago`;
}

function add(parent, tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  parent.append(el);
  return el;
}

function row(post) {
  const li = document.createElement('li');
  const a = add(li, 'a');
  a.href = `https://x.com/${post.handle}/status/${post.id}`;
  a.target = '_blank'; // a new tab, so your place in the feed isn't lost again
  const who = add(a, 'div', 'who');
  add(who, 'b', '', post.name);
  add(who, 'span', 'handle', `@${post.handle}`);
  add(who, 'time', '', ago(post.at));
  const nothing = post.kind === 'video' ? 'Video' : post.kind === 'photo' ? 'Photo' : 'Post without text';
  add(a, 'p', post.text ? 'said' : 'said none', post.text || nothing);
  if (post.pic) {
    const img = add(a, 'img', 'pic');
    img.alt = '';
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    img.onerror = () => img.remove();
    img.src = post.pic;
  }
  return li;
}

async function show() {
  const all = await chrome.storage.local.get(null);
  const posts = Object.entries(all)
    .filter(([key, post]) => key.startsWith('post:') && Date.now() - post.at <= DAY)
    .map(([, post]) => post)
    .sort((a, b) => b.at - a.at);
  $('list').replaceChildren(...posts.map(row));
  $('empty').hidden = posts.length > 0;
  $('clear').disabled = posts.length === 0;
  $('pause').textContent = all.paused ? 'Resume saving' : 'Pause saving';
  $('note').textContent = all.paused
    ? 'Paused. New posts are not being saved.'
    : 'Newest first. Kept on this computer for 24 hours.';
}

$('pause').addEventListener('click', async () => {
  const { paused } = await chrome.storage.local.get('paused');
  await chrome.storage.local.set({ paused: !paused });
  show();
});

// Asks once, on the button itself, because clearing can't be undone.
let sure;
$('clear').addEventListener('click', async () => {
  if (!sure) {
    $('clear').textContent = 'Clear everything?';
    sure = setTimeout(reset, 3000);
    return;
  }
  reset();
  const keys = Object.keys(await chrome.storage.local.get(null)).filter((key) => key.startsWith('post:'));
  await chrome.storage.local.remove(keys);
  show();
});
function reset() {
  clearTimeout(sure);
  sure = undefined;
  $('clear').textContent = 'Clear list';
}

show();

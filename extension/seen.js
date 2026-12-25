// Notes down each post that stays on your screen for about a second.
// It only reads what X has already put on the page, and saves it on this computer.
(() => {
  const EVERY = 700; // ms between looks; a post has to be there for two in a row

  let before = new Set(); // on screen at the last look
  let noted = new Set(); // on screen and already saved
  let paused = false;

  chrome.storage.local.get('paused').then((s) => (paused = !!s.paused));
  chrome.storage.onChanged.addListener((c) => {
    if (c.paused) paused = !!c.paused.newValue;
  });

  // innerText leaves out emoji that X draws as pictures, so read those from their labels.
  function textOf(node) {
    if (!node) return '';
    let out = '';
    for (const n of node.childNodes) {
      if (n.nodeType === Node.TEXT_NODE) out += n.data;
      else if (n.nodeName === 'IMG') out += n.alt.length < 9 ? n.alt : '';
      else if (n.nodeName === 'BR') out += '\n';
      else if (n.nodeType === Node.ELEMENT_NODE) out += textOf(n);
    }
    return out;
  }

  // The post's own link comes first; links to its photos or to a quoted post come later.
  function linkOf(article) {
    for (const a of article.querySelectorAll('a[href*="/status/"]')) {
      const m = a.pathname.match(/^\/(\w+)\/status\/(\d+)$/);
      if (m) return { handle: m[1], id: m[2] };
    }
    return null;
  }

  function nameOf(article, handle) {
    const home = `/${handle}`.toLowerCase();
    for (const a of article.querySelectorAll('a[href]')) {
      if (a.pathname.toLowerCase() !== home) continue;
      const name = textOf(a).trim();
      if (name && !name.startsWith('@')) return name;
    }
    return handle;
  }

  function pictureOf(article) {
    const video = article.querySelector('video');
    const sources = [video?.poster, ...[...article.querySelectorAll('img')].map((i) => i.src)];
    const found = sources.find((s) => /^https:\/\/pbs\.twimg\.com\/(?!profile_|emoji)/.test(s ?? ''));
    if (!found) return { kind: video ? 'video' : '' };
    const url = new URL(found);
    url.searchParams.set('name', 'small');
    return { kind: video ? 'video' : 'photo', pic: url.href };
  }

  function onScreen(article) {
    const r = article.getBoundingClientRect();
    const shown = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
    return shown > 0 && shown >= Math.min(r.height * 0.5, innerHeight * 0.4);
  }

  function look() {
    if (!chrome.runtime?.id) return clearInterval(timer); // the extension was updated or removed
    if (document.hidden || paused) return;

    const now = new Set();
    const fresh = {};
    let order = 0;
    for (const article of document.querySelectorAll('article')) {
      if (!onScreen(article)) continue;
      const link = linkOf(article);
      if (!link || now.has(link.id)) continue;
      now.add(link.id);
      if (!before.has(link.id) || noted.has(link.id)) continue;
      noted.add(link.id);
      fresh[`post:${link.id}`] = {
        ...link,
        name: nameOf(article, link.handle).slice(0, 60),
        text: textOf(article.querySelector('[lang]')).trim().slice(0, 280),
        ...pictureOf(article),
        at: Date.now() + order++, // keeps posts seen together in page order
      };
    }
    before = now;
    for (const id of noted) if (!now.has(id)) noted.delete(id); // scroll back to it and it counts as new
    if (order) chrome.storage.local.set(fresh).catch(() => {});
  }

  const timer = setInterval(look, EVERY);
})();

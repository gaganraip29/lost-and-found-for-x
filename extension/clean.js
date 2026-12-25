// Deletes posts after 24 hours. Checks every hour and whenever the browser starts.
const DAY = 24 * 60 * 60 * 1000;
const MOST = 2000; // enough for a very long day of scrolling

async function clean() {
  const all = await chrome.storage.local.get(null);
  const posts = Object.entries(all)
    .filter(([key]) => key.startsWith('post:'))
    .sort((a, b) => b[1].at - a[1].at);
  const old = posts.filter(([, post], i) => i >= MOST || Date.now() - post.at > DAY);
  if (old.length) await chrome.storage.local.remove(old.map(([key]) => key));
}

function start() {
  chrome.alarms.create('clean', { periodInMinutes: 60 });
  clean();
}

chrome.runtime.onInstalled.addListener(start);
chrome.runtime.onStartup.addListener(start);
chrome.alarms.onAlarm.addListener(clean);

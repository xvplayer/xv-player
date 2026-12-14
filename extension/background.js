// Lets the tabs of each site share found playlists, which the browser keeps in memory and drops when it quits. (Picks are saved on disk.)
// Chrome: 'session' storage, opened up to the pages. Browsers that cannot open it up (Firefox may not) get
// 'local' storage instead, and the plugin wipes those playlists itself when the browser starts or the plugin is installed or reloaded.
const LISTS = 'aks-lists@';
function wipeLists() {
  chrome.storage.local.get(null).then(all => {
    const old = Object.keys(all).filter(k => k.startsWith(LISTS));
    if (old.length) return chrome.storage.local.remove(old);
  }).catch(() => {});
}
let ready;
try {
  ready = chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS' }).then(() => 'session');
} catch (e) { ready = Promise.reject(e); }
ready = ready.catch(() => 'local');
// Not when this script merely wakes up again: Firefox puts it to sleep and back during a session.
const fresh = () => ready.then(area => { if (area === 'local') wipeLists(); });
chrome.runtime.onStartup.addListener(fresh);
chrome.runtime.onInstalled.addListener(fresh);
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg !== 'aks-ready') return;
  ready.then(reply, () => reply(false));
  return true; // the answer comes later
});

// Lets the XVideos tabs share found playlists, which Chrome keeps in memory and drops when it quits. (Picks are saved on disk.)
const ready = chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS' });
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg !== 'aks-ready') return;
  ready.then(() => reply(true), () => reply(false));
  return true; // the answer comes later
});

let justClosed = false;

chrome.tabs.onRemoved.addListener(() => (justClosed = true));

// After a tab closes, resume the YouTube video in the tab Chrome lands on.
// Non-watch tabs have no listener, so their sendMessage rejects: ignored.
chrome.tabs.onActivated.addListener(({ tabId }) => {
  if (justClosed) chrome.tabs.sendMessage(tabId, "play").catch(() => {});
  justClosed = false;
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg === "close") chrome.tabs.remove(sender.tab.id);
});

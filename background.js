let justClosed = false;

chrome.tabs.onRemoved.addListener(() => (justClosed = true));

// After a tab closes, resume the YouTube video in the tab Chrome lands on.
// Non-YouTube tabs have no listener, so their sendMessage rejects: ignored.
chrome.tabs.onActivated.addListener(({ tabId }) => {
  if (justClosed) chrome.tabs.sendMessage(tabId, "play").catch(() => {});
  justClosed = false;
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  const tabId = sender.tab.id;
  if (msg === "close") {
    chrome.tabs.remove(tabId);
  } else {
    chrome.action.setBadgeText({ tabId, text: msg.closing ? "ON" : "OFF" });
    chrome.action.setBadgeBackgroundColor({ tabId, color: msg.closing ? "#d32f2f" : "#757575" });
  }
});

// Toolbar icon: show/hide the panel.
chrome.action.onClicked.addListener((tab) => chrome.tabs.sendMessage(tab.id, "toggle").catch(() => {}));

// Tabs already open at install/reload have no live content script (an old copy's
// chrome.* calls just fail), so put a fresh one in every YouTube tab.
chrome.runtime.onInstalled.addListener(async () => {
  for (const { id: tabId } of await chrome.tabs.query({ url: "*://www.youtube.com/*" })) {
    chrome.scripting.insertCSS({ target: { tabId }, files: ["ui.css"] }).catch(() => {});
    chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] }).catch(() => {}); // discarded tabs
  }
});

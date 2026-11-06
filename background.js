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
chrome.action.onClicked.addListener(async (tab) => {
  if (!/^https:\/\/www\.youtube\.com\//.test(tab.url)) return;
  try {
    await chrome.tabs.sendMessage(tab.id, "toggle");
  } catch {
    // Tab was open before the extension was loaded or reloaded: add the panel now.
    const target = { tabId: tab.id };
    await chrome.scripting.insertCSS({ target, files: ["ui.css"] });
    await chrome.scripting.executeScript({ target, files: ["content.js"] });
    chrome.tabs.sendMessage(tab.id, "toggle");
  }
});

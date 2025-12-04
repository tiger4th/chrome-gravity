console.log("Chrome Gravity: Background script loaded");

chrome.action.onClicked.addListener((tab) => {
    console.log("Chrome Gravity: Extension icon clicked on tab:", tab.id, tab.url);

    if (!tab.id) {
        console.error("Chrome Gravity: No tab ID found");
        return;
    }

    console.log("Chrome Gravity: Injecting scripts...");
    chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['lib/matter.min.js', 'content.js']
    }).then(() => {
        console.log("Chrome Gravity: Scripts injected successfully");
    }).catch((error) => {
        console.error("Chrome Gravity: Error injecting scripts:", error);
    });
});

console.log('Auto NPTEL Content Script Loaded');

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "SCAN_SIDEBAR") {
        const notStartedLinks = document.querySelectorAll('a:has(+ .gcb-progress-icon-holder img[src*="not_started.png"])');

        const urls = Array.from(notStartedLinks)
            .map(a => a.href)
            .filter(href => href.toLowerCase().includes('assessment') || href.toLowerCase().includes('assignment'));
        sendResponse({ urls: urls });
    }
    return true;
});

console.log('Auto NPTEL Content Script Loaded');

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "SCAN_SIDEBAR") {
        const notStartedLinks = document.querySelectorAll('a:has(+ .gcb-progress-icon-holder img[src*="not_started.png"])');

        const candidateLinks = Array.from(notStartedLinks)
            .filter(a => {
                const href = a.href.toLowerCase();
                return href.includes('assessment') || href.includes('assignment');
            });

        // Fetch each link to check due date
        Promise.all(candidateLinks.map(async (a) => {
            try {
                const response = await fetch(a.href);
                const html = await response.text();

                const parser = new DOMParser();
                const doc = parser.parseFromString(html, 'text/html');

                const dueDateEl = doc.querySelector('.gcb-submission-due-date');
                if (dueDateEl) {
                    const dueDateStr = dueDateEl.innerText;
                    // Example string: "Due on 2026-02-11, 23:59 IST"
                    const match = dueDateStr.match(/(\d{4}-\d{2}-\d{2})(?:,\s*(\d{2}:\d{2}))?/);
                    if (match) {
                        // Create a date object interpreting as IST timezone (+05:30)
                        const dueTime = new Date(`${match[1]}T${match[2] || '23:59'}:00+05:30`);
                        if (Date.now() > dueTime.getTime()) {
                            // Date has passed, exclude this link!
                            return null;
                        }
                    }
                }

                // If the due date hasn't passed, or if there's no due date div, include it
                return a.href;
            } catch (error) {
                console.error("Error fetching assessment:", error);
                return null; // Exclude on error to be safe
            }
        })).then(results => {
            const validUrls = results.filter(url => url !== null);
            sendResponse({ urls: validUrls });
        });

        return true; // Keep the message port open for async response
    }
    return true;
});

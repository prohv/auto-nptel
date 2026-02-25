chrome.runtime.onInstalled.addListener(() => {
    console.log('Auto NPTEL extension installed.');
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'GET_API_KEY') {
        chrome.storage.local.get(['gemini_api_key'], (result) => {
            sendResponse({ apiKey: result.gemini_api_key });
        });
        return true; 
    }
});

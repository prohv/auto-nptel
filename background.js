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

    if (request.action === 'QUIZ_DATA_EXTRACTED') {
        chrome.storage.local.set({ app_status: "Opening connection to Gemini AI..." });

        chrome.storage.local.get(['gemini_api_key'], async (result) => {
            if (!result.gemini_api_key) {
                chrome.storage.local.set({ app_status: "Error: No Gemini API key found." });
                sendResponse({ error: "Missing API key" });
                return;
            }

            chrome.storage.local.set({ app_status: "Generating prompt parameters..." });
            const prompt = `You are an expert. I will provide a JSON list of questions and options. Return ONLY a raw JSON array of integers representing the 0-based index of the correct answer. Example: [1, 0, 3]. Data: ${JSON.stringify(request.data)}`;

            try {
                let response;
                let data;
                let maxRetries = 3;
                let attempt = 0;

                while (attempt < maxRetries) {
                    chrome.storage.local.set({ app_status: "Waiting for response from Gemini (This may take ~10 seconds)..." });

                    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=${result.gemini_api_key}`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            contents: [{ parts: [{ text: prompt }] }],
                            generationConfig: {
                                responseMimeType: "application/json"
                            }
                        })
                    });

                    if (response.status === 429) {
                        attempt++;
                        if (attempt >= maxRetries) {
                            throw new Error(`API error: 429 - Rate limit reached after ${maxRetries} attempts. Slow down!`);
                        }
                        chrome.storage.local.set({ app_status: `Rate limited (429)! Waiting 5 seconds before retry ${attempt}/${maxRetries}...` });
                        await new Promise(res => setTimeout(res, 5000));
                        continue;
                    }

                    if (!response.ok) {
                        throw new Error(`API error: ${response.status} - Could be an invalid API Key or blocked region.`);
                    }

                    data = await response.json();
                    break;
                }

                let replyText = data.candidates?.[0]?.content?.parts?.[0]?.text;

                if (replyText) {
                    chrome.storage.local.set({ app_status: "Answers secured! Auto-filling...", is_processing: false });
                    replyText = replyText.replace(/```json/g, '').replace(/```/g, '').trim();
                    const answerArray = JSON.parse(replyText);
                    console.log("Answers from Gemini:", answerArray);

                    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                        if (tabs.length > 0) {
                            chrome.tabs.sendMessage(tabs[0].id, {
                                action: "SET_ANSWERS",
                                answers: answerArray
                            });
                        }
                    });

                    sendResponse({ answers: answerArray });
                } else {
                    chrome.storage.local.set({ is_processing: false });
                    sendResponse({ error: "No content returned from Gemini" });
                }
            } catch (err) {
                console.error("Gemini API call failed:", err);
                chrome.storage.local.set({ app_status: "Error: " + err.message, is_processing: false });
                sendResponse({ error: err.message });
            }
        });

        return true;
    }
});

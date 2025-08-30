/* import { ChatGPTAPI } from "chatgpt";
import { HttpsProxyAgent } from "https-proxy-agent";
import nodeFetch from "node-fetch"; */

const initAPI = async () => {
    const { ChatGPTAPI } = await import("chatgpt");
    const { HttpsProxyAgent } = await import("https-proxy-agent");
    const nodeFetch = await import("node-fetch");
    const apiKey = process.env.OPENAI_API_KEY;
    const api = new ChatGPTAPI({
        apiKey: apiKey || "",
        completionParams: {
            model: 'gpt-4',
            temperature: 2,
            top_p: 0.8,
        },
        fetch: (url, options = {}) => {
            const defaultOptions = {
                agent: new HttpsProxyAgent("http://127.0.0.1:4780"),
            };

            const mergedOptions = {
                ...defaultOptions,
                ...options,
            };

            return nodeFetch.default(url, mergedOptions);
        }
    });
    // console.log(api)
    /* let res = await GPTApi.sendMessage("What's your name!", {
        // print the partial response as the AI is "typing"
        //onProgress: (partialResponse) => console.log(partialResponse.text),
        timeoutMs: 2 * 60 * 1000,
        systemMessage: `You are my English Teacher`
    }); */
    //console.log(res.text);
    return api;

};
// 导出函数使用
module.exports = initAPI;

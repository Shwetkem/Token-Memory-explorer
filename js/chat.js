/**
 * Manages the conversation messages array, payload construction,
 * running token stats, and calls to the Gemini OpenAI-compatible endpoint.
 */

import { countMessagesTokens } from "./tokenizer.js";

export const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/";
export const DEFAULT_MODEL = "gemini-2.5-flash-lite";
export const DEFAULT_SYSTEM_PROMPT = "You are a helpful assistant.";

/**
 * Creates a chat controller with isolated in-memory state.
 */
export function createChatController() {
  const state = {
    systemPrompt: DEFAULT_SYSTEM_PROMPT,
    /** @type {Array<{role: "user" | "assistant", content: string}>} */
    history: [],
    sendHistory: true,
    /** @type {Array<{role: string, content: string}> | null} */
    lastSentMessages: null,
    lastTurnTokens: 0,
    totalSentTokens: 0,
    /** @type {number[]} */
    turnTokens: [],
  };

  /**
   * Builds the messages array to send for a given user prompt.
   * @param {string} userText
   * @returns {Array<{role: string, content: string}>}
   */
  function buildPayloadMessages(userText) {
    const messages = [
      { role: "system", content: state.systemPrompt },
    ];

    if (state.sendHistory) {
      for (const msg of state.history) {
        messages.push({ role: msg.role, content: msg.content });
      }
    }

    if (typeof userText === "string" && userText.length > 0) {
      messages.push({ role: "user", content: userText });
    }

    return messages;
  }

  /**
   * Returns the messages array currently displayed in the JSON inspector.
   * Before the first API call, previews the initial system message array.
   * @returns {Array<{role: string, content: string}>}
   */
  function getInspectorMessages() {
    if (state.lastSentMessages) {
      return state.lastSentMessages;
    }
    return [{ role: "system", content: state.systemPrompt }];
  }

  function setSystemPrompt(prompt) {
    state.systemPrompt = prompt;
  }

  function setSendHistory(enabled) {
    state.sendHistory = Boolean(enabled);
  }

  function reset() {
    state.history = [];
    state.lastSentMessages = null;
    state.lastTurnTokens = 0;
    state.totalSentTokens = 0;
    state.turnTokens = [];
  }

  /**
   * Sends a user message to the Gemini OpenAI-compatible chat/completions API.
   * @param {{ apiKey: string, model: string, userText: string }} params
   * @returns {Promise<{ reply: string, sentMessages: Array<{role: string, content: string}>, turnTokenCount: number }>}
   */
  async function sendMessage({ apiKey, model, userText }) {
    const trimmedKey = String(apiKey ?? "").trim();
    const trimmedModel = String(model ?? "").trim() || DEFAULT_MODEL;
    const trimmedText = String(userText ?? "").trim();

    if (!trimmedKey) {
      throw new Error("Please enter your Gemini API key before sending a message.");
    }
    if (!trimmedText) {
      throw new Error("Please enter a message before sending.");
    }

    const payloadMessages = buildPayloadMessages(trimmedText);
    const { tokens: turnTokenCount } = countMessagesTokens(payloadMessages);

    // Record the payload sent on this attempt so the inspector reflects it immediately
    state.lastSentMessages = payloadMessages;

    let response;
    try {
      response = await fetch(`${GEMINI_BASE_URL}chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${trimmedKey}`,
        },
        body: JSON.stringify({
          model: trimmedModel,
          messages: payloadMessages,
        }),
      });
    } catch {
      throw new Error(
        "Network error: Could not reach the Gemini API. Check your internet connection or browser extensions and try again."
      );
    }

    if (!response.ok) {
      throw new Error(await formatHttpError(response, trimmedModel));
    }

    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error("Received an invalid JSON response from the API.");
    }

    const assistantContent = data?.choices?.[0]?.message?.content;
    if (typeof assistantContent !== "string") {
      throw new Error("The API response did not include an assistant message.");
    }

    // Record token cost and append turns once the API call succeeds
    state.lastTurnTokens = turnTokenCount;
    state.totalSentTokens += turnTokenCount;
    state.turnTokens.push(turnTokenCount);
    state.history.push(
      { role: "user", content: trimmedText },
      { role: "assistant", content: assistantContent }
    );

    return {
      reply: assistantContent,
      sentMessages: payloadMessages,
      turnTokenCount,
    };
  }

  return {
    state,
    setSystemPrompt,
    setSendHistory,
    getInspectorMessages,
    reset,
    sendMessage,
  };
}

/**
 * Converts HTTP error statuses (400, 404, 429, etc.) into plain-language messages.
 * @param {Response} response
 * @param {string} model
 * @returns {Promise<string>}
 */
async function formatHttpError(response, model) {
  let detail = "";
  try {
    const body = await response.json();
    detail = body?.error?.message || body?.[0]?.error?.message || "";
  } catch {
    // Ignore unparseable error bodies
  }

  const suffix = detail ? ` (${detail})` : "";

  switch (response.status) {
    case 400:
      return `Bad request (400): Your API key may be invalid or the request was rejected.${suffix}`;
    case 401:
    case 403:
      return `Authentication error (${response.status}): Please check that your Gemini API key is valid and has access.${suffix}`;
    case 404:
      return `Model not found (404): "${model}" was not found. Pick a model listed by the Gemini models endpoint.${suffix}`;
    case 429:
      return `Rate limit exceeded (429): Too many requests or quota exhausted. Wait a moment and try again.${suffix}`;
    default:
      return `API error (${response.status}): Request failed.${suffix}`;
  }
}

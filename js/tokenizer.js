/**
 * Wrapper around js-tiktoken (o200k_base) for encoding, decoding,
 * visible token formatting, and approximate chat payload token counting.
 */

const JS_TIKTOKEN_CDN = "https://cdn.jsdelivr.net/npm/js-tiktoken@1/dist/index.min.js";
const JS_TIKTOKEN_ESM_FALLBACK = "https://cdn.jsdelivr.net/npm/js-tiktoken@1/+esm";
const ENCODING_NAME = "o200k_base";

let encoder = null;
let loadPromise = null;

/**
 * Loads js-tiktoken from jsDelivr and initializes the o200k_base encoding.
 * @returns {Promise<void>}
 */
export async function initTokenizer() {
  if (encoder) return;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    let mod;
    try {
      mod = await import(JS_TIKTOKEN_CDN);
    } catch {
      mod = await import(JS_TIKTOKEN_ESM_FALLBACK);
    }
    if (typeof mod.getEncoding !== "function") {
      throw new Error("js-tiktoken did not export getEncoding.");
    }
    encoder = mod.getEncoding(ENCODING_NAME);
  })();

  try {
    await loadPromise;
  } catch (err) {
    loadPromise = null;
    throw err;
  }
}

/**
 * @returns {boolean} True when the o200k_base encoder is ready.
 */
export function isTokenizerReady() {
  return encoder !== null;
}

/**
 * Converts spaces and newlines into visible markers so tokens are readable.
 * @param {string} text
 * @returns {string}
 */
export function formatVisibleText(text) {
  return String(text)
    .replace(/\r\n/g, "⏎")
    .replace(/\n/g, "⏎")
    .replace(/\r/g, "⏎")
    .replace(/ /g, "·");
}

/**
 * Encodes text into an array of numeric token IDs.
 * @param {string} text
 * @returns {number[]}
 */
export function encode(text) {
  if (!encoder) {
    throw new Error("Tokenizer is still loading.");
  }
  if (!text) return [];
  return Array.from(encoder.encode(text));
}

/**
 * Decodes an array of numeric token IDs back into text.
 * @param {number[]} ids
 * @returns {string}
 */
export function decode(ids) {
  if (!encoder) {
    throw new Error("Tokenizer is still loading.");
  }
  if (!ids || ids.length === 0) return "";
  return encoder.decode(ids);
}

/**
 * Tokenizes text and decodes each token individually for chip & line views.
 * @param {string} text
 * @returns {{ tokens: Array<{id: number, text: string, visibleText: string}>, tokenCount: number, charCount: number, ratio: number | null }}
 */
export function tokenizeDetailed(text) {
  const safeText = text ?? "";
  const ids = encode(safeText);
  const tokens = ids.map((id) => {
    const decoded = decode([id]);
    return {
      id,
      text: decoded,
      visibleText: formatVisibleText(decoded),
    };
  });

  const charCount = safeText.length;
  const tokenCount = tokens.length;
  const ratio = charCount > 0 ? tokenCount / charCount : null;

  return { tokens, tokenCount, charCount, ratio };
}

/**
 * Parses a comma-separated list of non-negative integer token IDs.
 * @param {string} raw
 * @returns {{ ids: number[], error: string | null }}
 */
export function parseIdList(raw) {
  const trimmed = String(raw ?? "").trim().replace(/^\[|\]$/g, "").trim();
  if (!trimmed) {
    return { ids: [], error: null };
  }

  const parts = trimmed.split(",").map((part) => part.trim());
  const ids = [];

  for (const part of parts) {
    if (!/^\d+$/.test(part)) {
      return {
        ids: [],
        error: `Invalid token ID "${part}". Enter non-negative integers separated by commas.`,
      };
    }
    const num = Number(part);
    if (!Number.isSafeInteger(num)) {
      return {
        ids: [],
        error: `Token ID "${part}" is too large.`,
      };
    }
    ids.push(num);
  }

  return { ids, error: null };
}

/**
 * Approximates input tokens for an OpenAI-style messages array using o200k_base.
 * Falls back to a ~4 chars/token estimate only if the tokenizer has not finished loading.
 * @param {Array<{role: string, content: string}>} messages
 * @returns {{ tokens: number, approximate: boolean }}
 */
export function countMessagesTokens(messages) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return { tokens: 0, approximate: false };
  }

  if (!encoder) {
    const chars = messages.reduce(
      (sum, msg) => sum + (msg.role?.length || 0) + (msg.content?.length || 0) + 12,
      0
    );
    return { tokens: Math.ceil(chars / 4), approximate: true };
  }

  // Standard chat-completion framing estimate: role + content + ~3 wrapper tokens per message + 2 reply primer
  let total = 2;
  for (const msg of messages) {
    total += 3;
    total += encode(msg.role || "").length;
    total += encode(msg.content || "").length;
  }
  return { tokens: total, approximate: false };
}

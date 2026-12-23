/**
 * Application entry point: wires tokenizer, chat controller, and UI events.
 */

import {
  initTokenizer,
  isTokenizerReady,
  tokenizeDetailed,
  decode,
  formatVisibleText,
  parseIdList,
} from "./tokenizer.js";
import { createChatController, DEFAULT_SYSTEM_PROMPT } from "./chat.js";
import {
  getElements,
  renderTheme,
  renderActiveTab,
  renderTokenizerStatus,
  renderTokenizerLoadingState,
  renderTokenizerResult,
  renderSelectedChip,
  renderDecodeIds,
  renderChatMessages,
  renderInspector,
  setChatLoading,
  showChatError,
  clearChatError,
} from "./ui.js";

const DEFAULT_TOKENIZER_TEXT = "Hi my name is Shwetkem Bajpai";
const THEME_STORAGE_KEY = "tme-theme";
const DEBOUNCE_MS = 200;

const els = getElements();
const chat = createChatController();

let currentTokens = [];
let selectedChipIndex = null;
let tokenizeTimer = null;

function initTheme() {
  let saved = null;
  try {
    saved = localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    saved = null;
  }
  const prefersDark =
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  const initialTheme = saved === "dark" || saved === "light"
    ? saved
    : prefersDark
      ? "dark"
      : "light";

  renderTheme(els, initialTheme);

  els.themeToggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";
    renderTheme(els, next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  });
}

function initTabs() {
  els.tabButtons.forEach((btn, idx) => {
    btn.addEventListener("click", () => {
      renderActiveTab(els, btn.dataset.tab);
    });

    btn.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      const dir = event.key === "ArrowRight" ? 1 : -1;
      const nextBtn = els.tabButtons[(idx + dir + els.tabButtons.length) % els.tabButtons.length];
      renderActiveTab(els, nextBtn.dataset.tab);
      nextBtn.focus();
    });
  });
}

function runTokenize() {
  const text = els.tokenizerInput.value;
  if (!isTokenizerReady()) {
    renderTokenizerLoadingState(els, text.length);
    return;
  }

  const result = tokenizeDetailed(text);
  currentTokens = result.tokens;
  selectedChipIndex = null;
  renderSelectedChip(els, null);
  renderTokenizerResult(els, result, selectedChipIndex);
}

function scheduleTokenize() {
  clearTimeout(tokenizeTimer);
  tokenizeTimer = setTimeout(runTokenize, DEBOUNCE_MS);
}

function runDecodeIds() {
  if (!isTokenizerReady()) {
    renderDecodeIds(els, { error: "Tokenizer is still loading. Please wait a moment." });
    return;
  }

  const { ids, error } = parseIdList(els.decodeIdsInput.value);
  if (error) {
    renderDecodeIds(els, { error });
    return;
  }

  if (ids.length === 0) {
    renderDecodeIds(els, { text: "" });
    return;
  }

  try {
    const decoded = decode(ids);
    renderDecodeIds(els, { text: decoded });
  } catch (err) {
    renderDecodeIds(els, {
      error: `Could not decode one or more token IDs (${err.message || "out of range"}).`,
    });
  }
}

function initTokenizerEvents() {
  els.tokenizerInput.addEventListener("input", scheduleTokenize);

  els.tokenizerResetBtn.addEventListener("click", () => {
    els.tokenizerInput.value = DEFAULT_TOKENIZER_TEXT;
    runTokenize();
  });

  els.tokenizerClearBtn.addEventListener("click", () => {
    els.tokenizerInput.value = "";
    runTokenize();
    els.tokenizerInput.focus();
  });

  els.tokenChips.addEventListener("click", (event) => {
    const chip = event.target.closest(".token-chip");
    if (!chip || !isTokenizerReady()) return;

    const index = Number(chip.dataset.index);
    const token = currentTokens[index];
    if (!token) return;

    selectedChipIndex = index;
    const rawText = decode([token.id]);
    renderTokenizerResult(
      els,
      {
        tokens: currentTokens,
        tokenCount: currentTokens.length,
        charCount: els.tokenizerInput.value.length,
        ratio: els.tokenizerInput.value.length > 0
          ? currentTokens.length / els.tokenizerInput.value.length
          : null,
      },
      selectedChipIndex
    );
    renderSelectedChip(els, {
      id: token.id,
      rawText,
      visibleText: formatVisibleText(rawText),
    });
  });

  els.decodeIdsBtn.addEventListener("click", runDecodeIds);
  els.decodeIdsInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      runDecodeIds();
    }
  });
}

function syncChatUI(pendingUserText = null) {
  renderChatMessages(els, chat.state.history, pendingUserText);
  renderInspector(els, {
    messages: chat.getInspectorMessages(),
    sendHistory: chat.state.sendHistory,
    lastTurnTokens: chat.state.lastTurnTokens,
    totalSentTokens: chat.state.totalSentTokens,
    turnTokens: chat.state.turnTokens,
  });
}

async function handleSendTurn(userText, loadingLabel = "Waiting for model response…") {
  clearChatError(els);
  const trimmed = String(userText ?? "").trim();
  if (!trimmed) {
    showChatError(els, "Please enter a message before sending.");
    return false;
  }
  if (!els.apiKeyInput.value.trim()) {
    showChatError(els, "Please enter your Gemini API key before sending a message.");
    els.apiKeyInput.focus();
    return false;
  }

  setChatLoading(els, true, loadingLabel);
  syncChatUI(trimmed);

  try {
    await chat.sendMessage({
      apiKey: els.apiKeyInput.value,
      model: els.modelInput.value,
      userText: trimmed,
    });
    syncChatUI(null);
    return true;
  } catch (err) {
    syncChatUI(null);
    showChatError(els, err.message || "Failed to get a response from the model.");
    return false;
  } finally {
    setChatLoading(els, false);
  }
}

async function runMemoryTest() {
  clearChatError(els);
  if (!els.apiKeyInput.value.trim()) {
    showChatError(els, "Please enter your Gemini API key to run the memory test.");
    els.apiKeyInput.focus();
    return;
  }

  chat.reset();
  syncChatUI();

  const step1Ok = await handleSendTurn(
    "Hi! I'm Shwetkem!",
    "Running memory test (1/2): introducing Shwetkem…"
  );
  if (!step1Ok) return;

  await handleSendTurn(
    "What's my name?",
    "Running memory test (2/2): asking for my name…"
  );
}

function initChatEvents() {
  els.toggleKeyVisibility.addEventListener("click", () => {
    const isPassword = els.apiKeyInput.type === "password";
    els.apiKeyInput.type = isPassword ? "text" : "password";
    els.toggleKeyVisibility.textContent = isPassword ? "Hide" : "Show";
    els.toggleKeyVisibility.setAttribute("aria-pressed", String(isPassword));
    els.toggleKeyVisibility.setAttribute(
      "aria-label",
      isPassword ? "Hide API key" : "Show API key"
    );
  });

  els.systemPromptInput.addEventListener("input", () => {
    chat.setSystemPrompt(els.systemPromptInput.value);
    if (!chat.state.lastSentMessages) {
      syncChatUI();
    }
  });

  els.sendHistoryToggle.addEventListener("change", () => {
    chat.setSendHistory(els.sendHistoryToggle.checked);
    syncChatUI();
  });

  els.resetChatBtn.addEventListener("click", () => {
    clearChatError(els);
    chat.reset();
    if (!els.systemPromptInput.value.trim()) {
      els.systemPromptInput.value = DEFAULT_SYSTEM_PROMPT;
      chat.setSystemPrompt(DEFAULT_SYSTEM_PROMPT);
    }
    syncChatUI();
  });

  els.memoryTestBtn.addEventListener("click", runMemoryTest);
  els.chatErrorDismiss.addEventListener("click", () => clearChatError(els));

  els.chatForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const text = els.chatInput.value;
    if (!text.trim()) {
      showChatError(els, "Please enter a message before sending.");
      return;
    }
    const ok = await handleSendTurn(text);
    if (ok) {
      els.chatInput.value = "";
      els.chatInput.focus();
    }
  });

  els.chatInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      els.chatForm.requestSubmit();
    }
  });
}

async function boot() {
  initTheme();
  initTabs();
  initTokenizerEvents();
  initChatEvents();

  renderTokenizerLoadingState(els, els.tokenizerInput.value.length);
  renderTokenizerStatus(els, "loading");
  syncChatUI();

  try {
    await initTokenizer();
    renderTokenizerStatus(els, "ready");
    runTokenize();
    runDecodeIds();
  } catch (err) {
    renderTokenizerStatus(
      els,
      "error",
      `Could not load o200k_base tokenizer from jsDelivr CDN (${err.message || "network error"}).`
    );
  }
}

boot();

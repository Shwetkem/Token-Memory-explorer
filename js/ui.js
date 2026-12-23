/**
 * Handles all DOM rendering and UI state presentation for Tokenizer, Chat, and Theme.
 */

export function getElements() {
  return {
    themeToggle: document.getElementById("theme-toggle"),
    themeIcon: document.getElementById("theme-icon"),
    themeLabel: document.getElementById("theme-label"),

    tokenizerStatus: document.getElementById("tokenizer-status"),
    tokenizerLoadingBanner: document.getElementById("tokenizer-loading-banner"),
    tokenizerErrorBanner: document.getElementById("tokenizer-error-banner"),

    tabButtons: Array.from(document.querySelectorAll(".tab-btn")),
    tabPanels: {
      tokenizer: document.getElementById("panel-tokenizer"),
      chat: document.getElementById("panel-chat"),
    },

    tokenizerInput: document.getElementById("tokenizer-input"),
    tokenizerResetBtn: document.getElementById("tokenizer-reset-btn"),
    tokenizerClearBtn: document.getElementById("tokenizer-clear-btn"),
    statTokenCount: document.getElementById("stat-token-count"),
    statCharCount: document.getElementById("stat-char-count"),
    statRatio: document.getElementById("stat-ratio"),
    tokenChips: document.getElementById("token-chips"),
    chipInspect: document.getElementById("chip-inspect"),
    chipInspectCall: document.getElementById("chip-inspect-call"),
    chipInspectVisible: document.getElementById("chip-inspect-visible"),
    chipInspectRaw: document.getElementById("chip-inspect-raw"),
    tokenLines: document.getElementById("token-lines"),

    decodeIdsInput: document.getElementById("decode-ids-input"),
    decodeIdsBtn: document.getElementById("decode-ids-btn"),
    decodeIdsError: document.getElementById("decode-ids-error"),
    decodeIdsOutput: document.getElementById("decode-ids-output"),

    apiKeyInput: document.getElementById("api-key-input"),
    toggleKeyVisibility: document.getElementById("toggle-key-visibility"),
    modelInput: document.getElementById("model-input"),
    systemPromptInput: document.getElementById("system-prompt-input"),
    sendHistoryToggle: document.getElementById("send-history-toggle"),
    memoryTestBtn: document.getElementById("memory-test-btn"),
    resetChatBtn: document.getElementById("reset-chat-btn"),

    chatErrorBanner: document.getElementById("chat-error-banner"),
    chatErrorText: document.getElementById("chat-error-text"),
    chatErrorDismiss: document.getElementById("chat-error-dismiss"),
    chatMessages: document.getElementById("chat-messages"),
    chatLoading: document.getElementById("chat-loading"),
    chatLoadingText: document.getElementById("chat-loading-text"),
    chatForm: document.getElementById("chat-form"),
    chatInput: document.getElementById("chat-input"),
    chatSendBtn: document.getElementById("chat-send-btn"),

    payloadModeBadge: document.getElementById("payload-mode-badge"),
    lastTurnTokens: document.getElementById("last-turn-tokens"),
    totalSentTokens: document.getElementById("total-sent-tokens"),
    turnCount: document.getElementById("turn-count"),
    turnBreakdown: document.getElementById("turn-breakdown"),
    payloadJson: document.getElementById("payload-json"),
  };
}

export function renderTheme(els, theme) {
  const isDark = theme === "dark";
  document.documentElement.setAttribute("data-theme", theme);
  els.themeIcon.textContent = isDark ? "☀️" : "🌙";
  els.themeLabel.textContent = isDark ? "Light" : "Dark";
  els.themeToggle.setAttribute(
    "aria-label",
    isDark ? "Switch to light theme" : "Switch to dark theme"
  );
}

export function renderActiveTab(els, activeTab) {
  for (const btn of els.tabButtons) {
    const isSelected = btn.dataset.tab === activeTab;
    btn.classList.toggle("active", isSelected);
    btn.setAttribute("aria-selected", String(isSelected));
    btn.setAttribute("tabindex", isSelected ? "0" : "-1");
  }

  for (const [name, panel] of Object.entries(els.tabPanels)) {
    const isCurrent = name === activeTab;
    panel.classList.toggle("active", isCurrent);
    panel.hidden = !isCurrent;
  }
}

export function renderTokenizerStatus(els, status, detail = "") {
  const pill = els.tokenizerStatus;
  pill.classList.remove("status-loading", "status-ready", "status-error");
  const textEl = pill.querySelector(".status-text");

  if (status === "ready") {
    pill.classList.add("status-ready");
    textEl.textContent = "o200k_base ready";
    els.tokenizerLoadingBanner.classList.add("hidden");
    els.tokenizerErrorBanner.classList.add("hidden");
  } else if (status === "error") {
    pill.classList.add("status-error");
    textEl.textContent = "Tokenizer error";
    els.tokenizerLoadingBanner.classList.add("hidden");
    els.tokenizerErrorBanner.textContent = detail || "Failed to load o200k_base tokenizer.";
    els.tokenizerErrorBanner.classList.remove("hidden");
  } else {
    pill.classList.add("status-loading");
    textEl.textContent = "Loading o200k_base…";
    els.tokenizerLoadingBanner.classList.remove("hidden");
    els.tokenizerErrorBanner.classList.add("hidden");
  }
}

export function renderTokenizerLoadingState(els, charCount) {
  els.statTokenCount.textContent = "…";
  els.statCharCount.textContent = String(charCount);
  els.statRatio.textContent = "…";
  els.tokenChips.innerHTML = "";
  const msg = document.createElement("p");
  msg.className = "empty-hint";
  msg.textContent = "Waiting for o200k_base tokenizer to load…";
  els.tokenChips.appendChild(msg);
  els.tokenLines.textContent = "Loading…";
}

export function renderTokenizerResult(els, result, selectedIndex = null) {
  els.statTokenCount.textContent = String(result.tokenCount);
  els.statCharCount.textContent = String(result.charCount);
  els.statRatio.textContent =
    result.ratio !== null ? result.ratio.toFixed(2) : "—";

  els.tokenChips.innerHTML = "";
  if (result.tokens.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-hint";
    empty.textContent = "No tokens yet — enter some text above.";
    els.tokenChips.appendChild(empty);
    els.tokenLines.textContent = "(empty)";
    return;
  }

  const fragment = document.createDocumentFragment();
  const lines = [];

  result.tokens.forEach((tok, idx) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = `token-chip tok-color-${idx % 8}`;
    if (idx === selectedIndex) {
      chip.classList.add("selected");
    }
    chip.dataset.index = String(idx);
    chip.setAttribute(
      "aria-label",
      `Token ${tok.id}, decoded text ${tok.visibleText}`
    );

    const textSpan = document.createElement("span");
    textSpan.className = "token-chip-text";
    textSpan.textContent = tok.visibleText;

    const idSpan = document.createElement("span");
    idSpan.className = "token-chip-id";
    idSpan.textContent = String(tok.id);

    chip.append(textSpan, idSpan);
    fragment.appendChild(chip);

    lines.push(`${tok.id} = ${tok.visibleText}`);
  });

  els.tokenChips.appendChild(fragment);
  els.tokenLines.textContent = lines.join("\n");
}

export function renderSelectedChip(els, info) {
  if (!info) {
    els.chipInspect.classList.add("hidden");
    return;
  }
  els.chipInspectCall.textContent = `encoding.decode([${info.id}])`;
  els.chipInspectVisible.textContent = info.visibleText;
  els.chipInspectRaw.textContent = JSON.stringify(info.rawText);
  els.chipInspect.classList.remove("hidden");
}

export function renderDecodeIds(els, { text = "", error = null }) {
  if (error) {
    els.decodeIdsError.textContent = error;
    els.decodeIdsError.classList.remove("hidden");
    els.decodeIdsOutput.textContent = "";
    return;
  }
  els.decodeIdsError.classList.add("hidden");
  els.decodeIdsOutput.textContent = text || "(empty)";
}

export function renderChatMessages(els, history, pendingUserText = null) {
  els.chatMessages.innerHTML = "";

  const items = [...history];
  if (pendingUserText) {
    items.push({ role: "user", content: pendingUserText });
  }

  if (items.length === 0) {
    const empty = document.createElement("div");
    empty.className = "chat-empty";
    empty.innerHTML = `
      <p>Enter your Gemini API key above, then send a message or click <strong>Try the memory test</strong>.</p>
      <p class="field-hint">Try toggling <strong>Send history</strong> off to watch the model forget your name on the next turn.</p>
    `;
    els.chatMessages.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  for (const msg of items) {
    const bubble = document.createElement("div");
    bubble.className = `chat-bubble role-${msg.role}`;

    const roleLabel = document.createElement("span");
    roleLabel.className = "chat-bubble-role";
    roleLabel.textContent = msg.role;

    const body = document.createElement("div");
    body.textContent = msg.content;

    bubble.append(roleLabel, body);
    fragment.appendChild(bubble);
  }

  els.chatMessages.appendChild(fragment);
  els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
}

export function renderInspector(els, { messages, sendHistory, lastTurnTokens, totalSentTokens, turnTokens }) {
  els.payloadModeBadge.textContent = sendHistory ? "Full history" : "Latest only";
  els.payloadModeBadge.classList.toggle("mode-full", sendHistory);
  els.payloadModeBadge.classList.toggle("mode-stateless", !sendHistory);

  els.lastTurnTokens.textContent = `~${lastTurnTokens} tokens`;
  els.totalSentTokens.textContent = `~${totalSentTokens} tokens`;
  els.turnCount.textContent = String(turnTokens.length);

  els.turnBreakdown.innerHTML = "";
  if (turnTokens.length > 0) {
    els.turnBreakdown.classList.remove("hidden");
    turnTokens.forEach((count, idx) => {
      const pill = document.createElement("span");
      pill.className = "turn-pill";
      pill.textContent = `Turn ${idx + 1}: ~${count}`;
      els.turnBreakdown.appendChild(pill);
    });
  } else {
    els.turnBreakdown.classList.add("hidden");
  }

  els.payloadJson.textContent = JSON.stringify(messages, null, 2);
}

export function setChatLoading(els, isLoading, text = "Waiting for model response…") {
  els.chatLoading.classList.toggle("hidden", !isLoading);
  els.chatLoadingText.textContent = text;
  els.chatSendBtn.disabled = isLoading;
  els.memoryTestBtn.disabled = isLoading;
  els.resetChatBtn.disabled = isLoading;
}

export function showChatError(els, message) {
  els.chatErrorText.textContent = message;
  els.chatErrorBanner.classList.remove("hidden");
}

export function clearChatError(els) {
  els.chatErrorText.textContent = "";
  els.chatErrorBanner.classList.add("hidden");
}

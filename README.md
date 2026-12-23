# Token & Memory Explorer

An interactive, static single-page web app that turns a Python notebook on **BPE tokenization** and **stateless LLM memory** into a browser-based teaching demo. Built with vanilla HTML, CSS, and ES modules — no build step required.

## What It Does

### 1. Tokenizer Tab
Demonstrates how text is split into subword tokens using `js-tiktoken` (`o200k_base` encoding):
- **Live tokenization** (debounced ~200 ms) with default sample text (`"Hi my name is Shwetkem Bajpai"`).
- **Color-coded token chips** showing each token's decoded text (with visible spaces `·` and newlines `⏎`) and numeric token ID.
- **Notebook-style output** listing every token as `ID = text` (mirroring `encoding.decode([token_id])`).
- **Metrics**: total token count, character count, and tokens-per-character ratio.
- **Click-to-decode**: click any token chip to inspect `encoding.decode([id])` for that single token.
- **Decode IDs**: enter comma-separated token IDs (e.g. `12194, 922, 1308`) to decode them back to text.

### 2. Chat Tab ("The Illusion of Memory")
Demonstrates why LLM APIs are stateless and how chat history creates the illusion of memory:
- **OpenAI-compatible `messages` array**: editable system prompt (`messages[0]`), plus user/assistant turns.
- **Live payload inspector ("What the model actually receives")**: prints the formatted JSON `messages` array sent to the Google Gemini OpenAI-compatible endpoint on every turn.
- **Token cost tracker**: uses the `o200k_base` tokenizer to show approximate input tokens sent per turn and a cumulative running total across turns.
- **"Send history" toggle**: on by default so the entire conversation is resent each turn. Turn it **off** to send only the latest user message and watch the model immediately forget prior context.
- **"Try the memory test"**: automatically runs the two-turn sequence (`"Hi! I'm Shwetkem!"` followed by `"What's my name?"`) so you can compare behavior with history on vs. off.

## Project Structure

```text
token-memory-explorer/
├── index.html
├── style.css
├── README.md
└── js/
    ├── tokenizer.js   # js-tiktoken (o200k_base) encode/decode wrapper & token counting
    ├── chat.js        # messages array state & Gemini OpenAI-compatible API calls
    ├── ui.js          # DOM rendering, theme & tab state, accessible UI helpers
    └── app.js         # Event wiring and application bootstrap
```

## Security Warning (Client-Side API Key)

> **Important:** Your Gemini API key is entered in the browser and kept **in memory only** (never saved to `localStorage` or `sessionStorage`). However, because API requests are sent directly from your browser to `https://generativelanguage.googleapis.com/v1beta/openai/chat/completions`, your API key is visible in browser DevTools (Network tab) and could be exposed if you share or host a pre-filled version.
>
> **Never hardcode an API key in source files.** Use this app for **local or personal testing only**, and consider using a restricted or temporary key.

## Run Locally

Because the app uses native ES modules (`<script type="module">`), serve it over HTTP rather than opening `index.html` via `file://`:

```bash
cd token-memory-explorer
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

*(On Windows, if `python` is mapped to `py`, you can also run `py -m http.server 8000`.)*

## Deploy to GitHub Pages

1. Create a new repository on GitHub and push the project files (`index.html`, `style.css`, `js/`, `README.md`) to the `main` branch.
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **Deploy from a branch**.
4. Select the **`main`** branch and **`/ (root)`** folder, then click **Save**.
5. Wait a minute for GitHub Actions/Pages to publish your site, then open the URL shown at the top of the Pages settings page (e.g. `https://<username>.github.io/<repo-name>/`).

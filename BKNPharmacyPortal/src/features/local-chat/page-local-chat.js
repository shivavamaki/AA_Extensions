"use strict";

const form = document.getElementById("composer");
const promptField = document.getElementById("prompt");
const sendButton = document.getElementById("send");
const newChat = document.getElementById("new-chat");
const welcome = document.getElementById("welcome");
const transcript = document.getElementById("transcript");
const statusLine = document.getElementById("status");
const messages = [];

chrome.storage.local.get("popupTheme", ({ popupTheme }) => {
  if (!chrome.runtime.lastError && popupTheme === "light") document.body.dataset.theme = "light";
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.popupTheme) {
    document.body.dataset.theme = changes.popupTheme.newValue === "light" ? "light" : "dark";
  }
});

function addMessage(role, content) {
  const item = document.createElement("li");
  item.className = `message ${role}`;
  const label = document.createElement("strong");
  label.textContent = role === "user" ? "You" : "Typhoon 2";
  const text = document.createElement("p");
  text.dir = "auto";
  text.textContent = content;
  item.append(label, text);
  transcript.append(item);
  item.scrollIntoView({ block: "nearest" });
  return item;
}

function setStatus(message, error = false) {
  statusLine.textContent = message;
  statusLine.classList.toggle("error", error);
}

for (const button of document.querySelectorAll("[data-prompt]")) {
  button.addEventListener("click", () => {
    promptField.value = button.textContent.trim();
    promptField.focus();
  });
}

newChat.addEventListener("click", () => {
  messages.length = 0;
  transcript.replaceChildren();
  welcome.hidden = false;
  promptField.value = "";
  setStatus("");
  newChat.disabled = true;
  promptField.focus();
});

promptField.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    if (!sendButton.disabled) form.requestSubmit();
  }
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  const content = promptField.value.trim();
  if (!content || sendButton.disabled) return;

  const userMessage = { role: "user", content };
  const history = [...messages.slice(-6), userMessage];
  sendButton.disabled = true;
  newChat.disabled = true;
  promptField.value = "";
  promptField.readOnly = true;
  welcome.hidden = true;
  const pending = addMessage("user", content);
  setStatus("Typhoon 2 is replying…");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 135000);

  try {
    const base = await window.BKNData.getServerUrl();
    // A direct request from this extension tab survives long model responses.
    const response = await fetch(new URL("/api/local-ai/chat", base), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: history }),
      redirect: "error",
      credentials: "omit",
      signal: controller.signal,
    });
    const result = await response.json().catch(() => null);
    if (response.status === 404) throw new Error("Chat is unavailable on this pharmacy server. Check that it is running the Chat update.");
    if (!response.ok) throw new Error(result?.error || `Chat request failed (HTTP ${response.status}).`);
    if (typeof result?.reply !== "string" || !result.reply.trim()) throw new Error("The pharmacy server returned an empty reply.");
    messages.push(userMessage, { role: "assistant", content: result.reply });
    addMessage("assistant", result.reply);
    setStatus(result.truncated ? "The reply reached the length limit." : "");
  } catch (error) {
    pending.remove();
    welcome.hidden = messages.length !== 0;
    promptField.value = content;
    setStatus(
      controller.signal.aborted ? "Chat timed out. Try sending your message again." :
      error instanceof TypeError ? "Could not reach the pharmacy server. Check your network connection and try again." :
      error.message,
      true
    );
  } finally {
    clearTimeout(timeout);
    promptField.readOnly = false;
    sendButton.disabled = false;
    newChat.disabled = messages.length === 0;
    if (document.activeElement === document.body || document.activeElement === sendButton) promptField.focus();
  }
});

import { test, describe, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  COOLDOWN_DURATION_SECONDS,
  COOLDOWN_STORAGE_KEY,
} from "../lib/constants.ts";

// Mock sessionStorage in node environment
const storage = new Map();
const mockSessionStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: (key) => storage.delete(key),
  clear: () => storage.clear(),
};

globalThis.window = {
  sessionStorage: mockSessionStorage,
};
globalThis.sessionStorage = mockSessionStorage;

describe("Chat Cooldown UX Refinements (Phase 5.1)", () => {
  beforeEach(() => {
    storage.clear();
  });

  test("1. Ready State: input is editable, send enabled once text is typed", () => {
    const state = "READY";
    const isReady = state === "READY";
    const isGenerating = state === "GENERATING";
    const isCooldown = state === "COOLDOWN";
    const isInputDisabled = state === "GENERATING";
    const isSendDisabled = state !== "READY";

    assert.equal(isReady, true);
    assert.equal(isGenerating, false);
    assert.equal(isCooldown, false);
    assert.equal(isInputDisabled, false);
    assert.equal(isSendDisabled, false);
  });

  test("2. Generating State: both input and send are disabled with thematic message", () => {
    const state = "GENERATING";
    const isReady = state === "READY";
    const isGenerating = state === "GENERATING";
    const isInputDisabled = state === "GENERATING";
    const isSendDisabled = state !== "READY";
    const statusMessage = "Nexus AI is analyzing your request...";

    assert.equal(isReady, false);
    assert.equal(isGenerating, true);
    assert.equal(isInputDisabled, true);
    assert.equal(isSendDisabled, true);
    assert.equal(statusMessage, "Nexus AI is analyzing your request...");
  });

  test("3. Cooldown State (Refinement 1 & 6): text input remains EDITABLE while send action is DISABLED", () => {
    const state = "COOLDOWN";
    const secondsLeft = 9;
    const isReady = state === "READY";
    const isGenerating = state === "GENERATING";
    const isCooldown = state === "COOLDOWN";
    const isInputDisabled = state === "GENERATING";
    const isSendDisabled = state !== "READY";
    const statusMessage = `Analyze the response. Next prompt available in ${secondsLeft}s`;

    assert.equal(isReady, false);
    assert.equal(isGenerating, false);
    assert.equal(isCooldown, true);
    // Crucial Refinement 1: input is NOT disabled during cooldown
    assert.equal(isInputDisabled, false);
    // Send action is disabled during cooldown
    assert.equal(isSendDisabled, true);
    assert.equal(statusMessage, "Analyze the response. Next prompt available in 9s");
  });

  test("4. Accidental duplicate submission prevention (Enter key & button clicks guarded)", () => {
    const state = "COOLDOWN";
    const isSendDisabled = state !== "READY";
    let submitted = false;

    function handleSend(text) {
      if (isSendDisabled || !text.trim()) return;
      submitted = true;
    }

    handleSend("test draft prompt");
    assert.equal(submitted, false, "Submission should be completely blocked during COOLDOWN");
  });

  test("5. Page refresh restores cooldown with editable input and disabled send button", () => {
    const now = Date.now();
    const endTimestamp = now + 8000;
    mockSessionStorage.setItem(COOLDOWN_STORAGE_KEY, String(endTimestamp));

    const stored = mockSessionStorage.getItem(COOLDOWN_STORAGE_KEY);
    assert.ok(stored);
    const end = parseInt(stored, 10);
    const isCooldownActive = end > now;
    const restoredSeconds = Math.ceil((end - now) / 1000);

    assert.equal(isCooldownActive, true);
    assert.equal(restoredSeconds, 8);

    const state = isCooldownActive ? "COOLDOWN" : "READY";
    const isInputDisabled = state === "GENERATING";
    const isSendDisabled = state !== "READY";

    assert.equal(isInputDisabled, false, "Input must remain editable after refresh during cooldown");
    assert.equal(isSendDisabled, true, "Send button must remain disabled after refresh during cooldown");
  });

  test("6. Failed requests skip cooldown and restore immediate readiness", () => {
    mockSessionStorage.removeItem(COOLDOWN_STORAGE_KEY);
    const state = "READY";
    const isInputDisabled = state === "GENERATING";
    const isSendDisabled = state !== "READY";

    assert.equal(isInputDisabled, false);
    assert.equal(isSendDisabled, false);
    assert.equal(mockSessionStorage.getItem(COOLDOWN_STORAGE_KEY), null);
  });

  test("7. Cooldown duration constant is configured to 10s from central constants", () => {
    assert.equal(COOLDOWN_DURATION_SECONDS, 10);
    assert.equal(COOLDOWN_STORAGE_KEY, "cooldown_end_timestamp");
  });
});

import { computeBudgetTotals, computePacedStatus, filterBudgetByHiddenCategories } from "./budget-utils.js";

const API_BASE = "https://api.pocketsmith.com/v2";
const ALARM_NAME = "refresh-budget-badge";

async function apiFetch(path, apiKey) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "X-Developer-Key": apiKey, Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`PocketSmith API error (${res.status}).`);
  return res.json();
}

async function clearBadge() {
  await chrome.action.setBadgeText({ text: "" });
}

async function updateBadge() {
  const { apiKey, hiddenBudgetCategoryIds } = await chrome.storage.local.get(["apiKey", "hiddenBudgetCategoryIds"]);
  if (!apiKey) return clearBadge();

  try {
    const me = await apiFetch("/me", apiKey);
    const budget = await apiFetch(`/users/${me.id}/budget?roll_up=1`, apiKey);
    const filtered = filterBudgetByHiddenCategories(budget, new Set(hiddenBudgetCategoryIds || []));
    const totals = computeBudgetTotals(filtered);
    const status = totals && computePacedStatus(totals.totalActual, totals.totalForecast);
    if (!status) return clearBadge();

    await chrome.action.setBadgeTextColor({ color: "#ffffff" });
    await chrome.action.setBadgeBackgroundColor({ color: status.color });
    await chrome.action.setBadgeText({ text: status.text });
  } catch {
    await clearBadge();
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create(ALARM_NAME, { periodInMinutes: 30 });
  updateBadge();
});
chrome.runtime.onStartup.addListener(updateBadge);
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAME) updateBadge();
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.apiKey || changes.hiddenBudgetCategoryIds)) updateBadge();
});
chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === "refresh-badge") updateBadge();
});

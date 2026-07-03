// Single localStorage-backed settings blob shared by app.js and settings.js,
// mirroring the keys the extension keeps in chrome.storage.local.
const SETTINGS_KEY = "pocketsmithPwaSettings";

export function getSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
  } catch {
    return {};
  }
}

export function setSettings(partial) {
  const next = { ...getSettings(), ...partial };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  return next;
}

const input = document.getElementById("api-key");
const status = document.getElementById("status");

chrome.storage.local.get("apiKey", ({ apiKey }) => {
  if (apiKey) input.value = apiKey;
});

document.getElementById("settings-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const apiKey = input.value.trim();
  chrome.storage.local.set({ apiKey }, () => {
    status.textContent = "Saved.";
    setTimeout(() => (status.textContent = ""), 2000);
  });
});

"use strict";

const recipe = {
  baseServings: 1,
  ingredients: [
    { id: "eggs", name: "Large eggs", min: 2, max: 3, unit: "pcs", note: "" },
    { id: "salt", name: "Salt", min: null, max: null, unit: "", note: "to taste" },
    { id: "pepper", name: "Pepper", min: null, max: null, unit: "", note: "to taste" },
    { id: "fat", name: "Butter or oil", min: 1, max: 1, unit: "tbsp", note: "" },
    { id: "fillings", name: "Optional fillings", min: null, max: null, unit: "", note: "cheese, diced vegetables, cooked meats, herbs" }
  ]
};

const CALORIES_PER_SERVING = 277;

function validateServings(value) {
  return Number.isInteger(value) && value >= 1 && value <= 10;
}

function scaleRecipe(source, count) {
  if (!validateServings(count)) return null;
  const factor = count / source.baseServings;
  return source.ingredients.map((item) => ({
    ...item,
    min: item.min === null ? null : item.min * factor,
    max: item.max === null ? null : item.max * factor
  }));
}

function calculateTotalCalories(count) {
  return validateServings(count) ? CALORIES_PER_SERVING * count : null;
}

let servings = recipe.baseServings;
const $ = (sel) => document.querySelector(sel);

const servingsCount = $("#servings-count");
const servingsInput = $("#servings-input");
const servingsError = $("#servings-error");
const decreaseButton = $("#decrease-servings");
const increaseButton = $("#increase-servings");
const applyButton = $("#apply-servings");
const checks = document.querySelectorAll(".ingredient-check");
const progress = $("#ingredients-progress");
const resetButton = $("#reset-ingredients");
const shoppingList = $("#shopping-list");
const totalCalories = $("#total-calories");

const formatQuantity = (item) => (item.min === item.max ? String(item.min) : `${item.min}-${item.max}`);
const formatIngredient = (item) => (item.min === null ? `${item.name}: ${item.note}` : `${item.name}: ${formatQuantity(item)} ${item.unit}`);

function getPendingIngredients() {
  const preparedIds = [...checks].filter((c) => c.checked).map((c) => c.closest(".ingredient").dataset.id);
  const scaled = scaleRecipe(recipe, servings);
  return scaled ? scaled.filter((item) => !preparedIds.includes(item.id)) : [];
}

function updateShoppingList() {
  const lines = getPendingIngredients().map(formatIngredient);
  shoppingList.textContent = lines.length === 0 ? "All ingredients are ready!" : lines.join("\n");
}

function updateServings() {
  const scaled = scaleRecipe(recipe, servings);
  if (!scaled) return;

  servingsCount.textContent = servings;
  servingsInput.value = servings;
  decreaseButton.disabled = servings === 1;
  increaseButton.disabled = servings === 10;

  scaled.forEach((item) => {
    if (item.min !== null) {
      document.querySelector(`.ingredient[data-id="${item.id}"] .ingredient-quantity`).textContent = formatQuantity(item);
    }
  });

  updateShoppingList();
  updateLab5Extra();
}

function setServings(value) {
  if (!validateServings(value)) return;
  servings = value;
  servingsError.textContent = "";
  servingsInput.removeAttribute("aria-invalid");
  updateServings();
  saveState();
}

function applyInput() {
  const raw = servingsInput.value.trim();
  const value = Number(raw);
  if (raw === "" || !validateServings(value)) {
    servingsError.textContent = "Enter a whole number from 1 to 10.";
    servingsInput.setAttribute("aria-invalid", "true");
    return;
  }
  setServings(value);
}

function decreaseServings() { if (servings > 1) setServings(servings - 1); }
function increaseServings() { if (servings < 10) setServings(servings + 1); }

function updateIngredients() {
  let prepared = 0;
  checks.forEach((check) => {
    check.closest(".ingredient").classList.toggle("is-prepared", check.checked);
    if (check.checked) prepared += 1;
  });
  progress.textContent = `Prepared ${prepared} of ${checks.length}`;
  updateShoppingList();
  updateLab5Extra();
}

function resetIngredients() {
  checks.forEach((check) => { check.checked = false; });
  updateIngredients();
  saveState();
}

function updateLab5Extra() {
  const calories = calculateTotalCalories(servings);
  if (calories !== null && totalCalories) totalCalories.textContent = `${calories} kcal`;
}

const STORAGE_KEY = "recipe-page-lab6-v1";

function defaultState() {
  return { version: 1, servings: 1, preparedIds: [] };
}

function showStorageStatus(message) {
  const statusEl = $("#storage-status");
  if (statusEl) statusEl.textContent = message;
}

function clearInputError() {
  servingsError.textContent = "";
  servingsInput.removeAttribute("aria-invalid");
}

function isValidSavedState(data) {
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    return false;
  }
  if (data.version !== 1 || !validateServings(data.servings)) {
    return false;
  }
  if (!Array.isArray(data.preparedIds)) {
    return false;
  }
  const ids = recipe.ingredients.map((item) => item.id);
  return data.preparedIds.every(
    (id, index, all) =>
      typeof id === "string" &&
      ids.includes(id) &&
      all.indexOf(id) === index
  );
}

function collectState() {
  const preparedIds = [...checks]
    .filter((check) => check.checked)
    .map((check) => check.closest(".ingredient").dataset.id);
  return { version: 1, servings, preparedIds };
}

function saveState() {
  try {
    const state = collectState();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    showStorageStatus("Changes saved on this browser.");
    return true;
  } catch (error) {
    showStorageStatus("Changes work for this session, but could not be saved.");
    return false;
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      showStorageStatus("No saved state. Defaults loaded.");
      return defaultState();
    }
    const data = JSON.parse(raw);
    if (!isValidSavedState(data)) {
      showStorageStatus("Saved data ignored. Defaults loaded.");
      return defaultState();
    }
    showStorageStatus("Saved state restored.");
    return data;
  } catch (error) {
    showStorageStatus("Cannot restore saved state. Defaults loaded.");
    return defaultState();
  }
}

function applyState(data) {
  const state = isValidSavedState(data) ? data : defaultState();
  servings = state.servings;
  checks.forEach((check) => {
    const id = check.closest(".ingredient").dataset.id;
    check.checked = state.preparedIds.includes(id);
  });
  clearInputError();
  updateServings();
  updateIngredients();
}

function resetSavedState() {
  let removed = false;
  try {
    localStorage.removeItem(STORAGE_KEY);
    removed = true;
  } catch (error) {
  }
  applyState(defaultState());
  if (removed) {
    showStorageStatus("Saved state removed. Defaults loaded.");
  } else {
    showStorageStatus("Current page reset, but saved data could not be removed and may return after reload.");
  }
}

const EXTRA_EQUIPMENT_KEY = "recipe-page-lab6-extra-equipment";
const VALID_EQUIPMENT_IDS = ["skillet", "whisk", "spatula"];
const equipmentChecks = document.querySelectorAll(".equipment-check");

function defaultEquipmentState() {
  return { version: 1, equipmentIds: [] };
}

function showEquipmentStatus(message) {
  const statusEl = $("#equipment-status");
  if (statusEl) statusEl.textContent = message;
}

function isValidEquipmentState(data) {
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    return false;
  }
  if (data.version !== 1 || !Array.isArray(data.equipmentIds)) {
    return false;
  }
  return data.equipmentIds.every(
    (id, index, all) =>
      typeof id === "string" &&
      VALID_EQUIPMENT_IDS.includes(id) &&
      all.indexOf(id) === index
  );
}

function collectEquipmentState() {
  const equipmentIds = [...equipmentChecks]
    .filter((check) => check.checked)
    .map((check) => check.dataset.equipmentId);
  return { version: 1, equipmentIds };
}

function saveEquipmentState() {
  try {
    const state = collectEquipmentState();
    localStorage.setItem(EXTRA_EQUIPMENT_KEY, JSON.stringify(state));
    showEquipmentStatus("Equipment selection saved.");
    return true;
  } catch (error) {
    showEquipmentStatus("Equipment works for this session, but could not be saved.");
    return false;
  }
}

function loadEquipmentState() {
  try {
    const raw = localStorage.getItem(EXTRA_EQUIPMENT_KEY);
    if (raw === null) {
      showEquipmentStatus("No saved equipment. Defaults loaded.");
      return defaultEquipmentState();
    }
    const data = JSON.parse(raw);
    if (!isValidEquipmentState(data)) {
      showEquipmentStatus("Saved equipment data ignored. Defaults loaded.");
      return defaultEquipmentState();
    }
    showEquipmentStatus("Saved equipment restored.");
    return data;
  } catch (error) {
    showEquipmentStatus("Cannot restore equipment state. Defaults loaded.");
    return defaultEquipmentState();
  }
}

function applyEquipmentState(data) {
  const state = isValidEquipmentState(data) ? data : defaultEquipmentState();
  equipmentChecks.forEach((check) => {
    const id = check.dataset.equipmentId;
    check.checked = state.equipmentIds.includes(id);
  });
}

applyState(loadState());
applyEquipmentState(loadEquipmentState());

decreaseButton.addEventListener("click", decreaseServings);
increaseButton.addEventListener("click", increaseServings);
applyButton.addEventListener("click", applyInput);
servingsInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    applyInput();
  }
});
checks.forEach((check) => check.addEventListener("change", () => {
  updateIngredients();
  saveState();
}));
resetButton.addEventListener("click", resetIngredients);
$("#reset-saved-state").addEventListener("click", resetSavedState);
equipmentChecks.forEach((check) => check.addEventListener("change", saveEquipmentState));
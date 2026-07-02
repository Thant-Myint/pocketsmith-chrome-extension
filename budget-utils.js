// Shared budget math used by both popup.js (rendering) and background.js (badge).

// Splits a `/budget` (or reconstructed past-month) response into the
// non-transfer, actually-budgeted income and expense entries — i.e. exactly
// what's rendered and totalled. Shared so popup.js's list and options.js's
// category picker classify categories identically.
export function partitionBudgetItems(budget) {
  const incomes = [];
  const expenses = [];
  for (const item of budget) {
    if (item.is_transfer) continue;
    if (item.expense && item.expense.total_forecast_amount !== 0) {
      expenses.push({ item, analysis: item.expense, isIncome: false });
    } else if (item.income && item.income.total_forecast_amount !== 0) {
      incomes.push({ item, analysis: item.income, isIncome: true });
    }
  }
  return { incomes, expenses };
}

// Excludes budget items whose category is in hiddenCategoryIds (a Set of
// stringified category IDs), so a user's dashboard category picks apply
// consistently to the rendered list, its totals, and the toolbar badge.
export function filterBudgetByHiddenCategories(budget, hiddenCategoryIds) {
  if (!hiddenCategoryIds || !hiddenCategoryIds.size) return budget;
  return budget.filter((item) => !hiddenCategoryIds.has(String(item.category.id)));
}

// Net totals across all budgeted categories for a `/budget` response.
// Expenses add to net spend; income subtracts from it (mirrors renderBudgetForecast).
export function computeBudgetTotals(budget) {
  const { incomes, expenses } = partitionBudgetItems(budget);
  const budgeted = [...incomes, ...expenses];
  if (!budgeted.length) return null;

  const totalActual = budgeted.reduce((sum, { analysis, isIncome }) =>
    sum + (isIncome ? -Math.abs(analysis.total_actual_amount) : Math.abs(analysis.total_actual_amount)), 0);
  const totalForecast = budgeted.reduce((sum, { analysis, isIncome }) =>
    sum + (isIncome ? -Math.abs(analysis.total_forecast_amount) : Math.abs(analysis.total_forecast_amount)), 0);

  return { totalActual, totalForecast };
}

const COLOR_ON_TRACK = "#22875a";
const COLOR_WATCH = "#f2994a";
const COLOR_OVER = "#eb5757";

// Pace-adjusted on-track status for the current point in the month.
// Compares actual (or received, for a net-surplus month) against a target
// pro-rated by how far through the month we are, not the full month's figure.
export function computePacedStatus(totalActual, totalForecast, now = new Date()) {
  if (!totalForecast) return null;

  const isSurplus = totalForecast < 0;
  const displayActual = Math.abs(totalActual);
  const displayForecast = Math.abs(totalForecast);

  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dayOfMonth = now.getDate();
  const pacedTarget = displayForecast * (dayOfMonth / daysInMonth);

  const paceRatio = pacedTarget > 0 ? displayActual / pacedTarget : (displayActual > 0 ? Infinity : 0);
  // For a surplus month, falling behind pace is bad; invert so >1 always means "bad" below.
  const effectiveRatio = isSurplus ? (paceRatio > 0 ? 1 / paceRatio : Infinity) : paceRatio;

  const color = effectiveRatio <= 1 ? COLOR_ON_TRACK : effectiveRatio <= 1.15 ? COLOR_WATCH : COLOR_OVER;
  const percent = Math.round((displayActual / displayForecast) * 100);

  return { text: `${Math.min(percent, 999)}%`, color, onTrack: effectiveRatio <= 1.15 };
}

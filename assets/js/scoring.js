const STORAGE_KEY = 'tien_len_scores_v1';

// Điểm vui vẻ cơ bản theo thứ tự về đích
const RANK_POINTS = [2, 1, -1, -2];

export function loadScores() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}

export function saveScores(scores) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
}

export function applyRoundPoints(scores, finishOrder) {
  const updated = { ...scores };
  finishOrder.forEach((player, idx) => {
    const delta = RANK_POINTS[idx] ?? 0;
    updated[player.name] = (updated[player.name] || 0) + delta;
  });
  saveScores(updated);
  return updated;
}
import { sortCards } from './cards.js';

/**
 * Phân loại bộ bài đánh ra:
 * single | pair | triple | four_of_a_kind | straight | pair_straight | invalid
 */
export function analyzeCombo(rawCards) {
  const cards = sortCards(rawCards);
  const n = cards.length;
  if (n === 0) return { type: 'invalid' };

  const highCard = cards[n - 1];
  const allSameRank = cards.every((c) => c.rankValue === cards[0].rankValue);

  if (n === 1) return { type: 'single', len: 1, high: highCard, cards };
  if (n === 2 && allSameRank) return { type: 'pair', len: 2, high: highCard, cards };
  if (n === 3 && allSameRank) return { type: 'triple', len: 3, high: highCard, cards };
  if (n === 4 && allSameRank) return { type: 'four_of_a_kind', len: 4, high: highCard, cards };

  // Không được chứa heo (2) trong sảnh hoặc đôi thông
  const hasTwo = cards.some((c) => c.rankValue === 15);
  if (hasTwo) return { type: 'invalid' };

  // Sảnh (từ 3 lá liên tiếp)
  if (n >= 3) {
    let isStraight = true;
    for (let i = 1; i < n; i++) {
      if (cards[i].rankValue !== cards[i - 1].rankValue + 1) {
        isStraight = false;
        break;
      }
    }
    if (isStraight) return { type: 'straight', len: n, high: highCard, cards };
  }

  // Đôi thông (từ 3 đôi liên tiếp: 6, 8, 10 lá)
  if (n >= 6 && n % 2 === 0) {
    let isPairStraight = true;
    for (let i = 0; i < n; i += 2) {
      if (cards[i].rankValue !== cards[i + 1].rankValue) {
        isPairStraight = false;
        break;
      }
      if (i > 0 && cards[i].rankValue !== cards[i - 2].rankValue + 1) {
        isPairStraight = false;
        break;
      }
    }
    if (isPairStraight) return { type: 'pair_straight', len: n / 2, high: highCard, cards };
  }

  return { type: 'invalid' };
}

/**
 * Kiểm tra combo mới (nextCards) có chặt/đè được combo hiện tại (prevCombo) không
 */
export function canBeat(prevCombo, nextCards) {
  const next = analyzeCombo(nextCards);
  if (next.type === 'invalid') return { ok: false, combo: next };

  // Đánh mới khi bàn trống
  if (!prevCombo) return { ok: true, combo: next };

  // Cùng loại, cùng độ dài -> so lá cao nhất
  if (next.type === prevCombo.type && next.len === prevCombo.len) {
    return { ok: next.high.power > prevCombo.high.power, combo: next };
  }

  // Luật chặt cơ bản của Tiến Lên Miền Nam
  const isPrevSingleTwo = prevCombo.type === 'single' && prevCombo.high.rankValue === 15;
  const isPrevPairTwo = prevCombo.type === 'pair' && prevCombo.high.rankValue === 15;

  if (isPrevSingleTwo) {
    if (next.type === 'pair_straight' && next.len >= 3) return { ok: true, combo: next };
    if (next.type === 'four_of_a_kind') return { ok: true, combo: next };
  }

  if (isPrevPairTwo) {
    if (next.type === 'four_of_a_kind') return { ok: true, combo: next };
    if (next.type === 'pair_straight' && next.len >= 4) return { ok: true, combo: next };
  }

  if (prevCombo.type === 'four_of_a_kind' && next.type === 'pair_straight' && next.len >= 4) {
    return { ok: true, combo: next };
  }

  return { ok: false, combo: next };
}
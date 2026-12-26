// Chất bài theo thứ tự Tiến Lên Miền Nam: Bích < Chuồn < Rô < Cơ
export const SUITS = [
  { code: 'spades', value: 0, symbol: '♠' },
  { code: 'clubs', value: 1, symbol: '♣' },
  { code: 'diamonds', value: 2, symbol: '♦' },
  { code: 'hearts', value: 3, symbol: '♥' },
];

// Giá trị số: 3 (nhỏ nhất) -> 2 (lớn nhất)
export const RANKS = [
  { label: '3', value: 3, fileKey: '03' },
  { label: '4', value: 4, fileKey: '04' },
  { label: '5', value: 5, fileKey: '05' },
  { label: '6', value: 6, fileKey: '06' },
  { label: '7', value: 7, fileKey: '07' },
  { label: '8', value: 8, fileKey: '08' },
  { label: '9', value: 9, fileKey: '09' },
  { label: '10', value: 10, fileKey: '10' },
  { label: 'J', value: 11, fileKey: 'J' },
  { label: 'Q', value: 12, fileKey: 'Q' },
  { label: 'K', value: 13, fileKey: 'K' },
  { label: 'A', value: 14, fileKey: 'A' },
  { label: '2', value: 15, fileKey: '02' },
];

/**
 * Map từ object lá bài sang đường dẫn ảnh trong assets/media/cards/
 * Nếu file trong máy bạn là dạng cardSpadesA.png thì sửa dòng return tại đây.
 */
export function getCardImagePath(card) {
  return `./assets/media/cards/card_${card.suit}_${card.fileKey}.png`;
}

export function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        id: `${suit.code}_${rank.label}`,
        suit: suit.code,
        suitValue: suit.value,
        rankLabel: rank.label,
        rankValue: rank.value,
        fileKey: rank.fileKey,
        // Điểm mạnh duy nhất để so sánh 2 lá bài bất kỳ
        power: rank.value * 4 + suit.value,
      });
    }
  }
  return deck;
}

export function shuffleDeck(deck) {
  const arr = [...deck];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function sortCards(cards) {
  return [...cards].sort((a, b) => a.power - b.power);
}

export const SORT_MODES = {
  POWER_ASC: 'power-asc',
  POWER_DESC: 'power-desc',
  SUIT_ASC: 'suit-asc',
  SUIT_DESC: 'suit-desc',
  GROUP: 'group',
};

export function sortCardsByMode(cards, mode = SORT_MODES.POWER_ASC) {
  const list = [...cards];

  switch (mode) {
    case SORT_MODES.POWER_DESC:
      return list.sort((a, b) => b.power - a.power);

    case SORT_MODES.SUIT_ASC:
      return list.sort((a, b) => (a.suitValue - b.suitValue) || (a.rankValue - b.rankValue));

    case SORT_MODES.SUIT_DESC:
      return list.sort((a, b) => (b.suitValue - a.suitValue) || (b.rankValue - a.rankValue));

    case SORT_MODES.GROUP: {
      const counts = new Map();
      for (const c of list) counts.set(c.rankValue, (counts.get(c.rankValue) || 0) + 1);
      return list.sort((a, b) => {
        const ca = counts.get(a.rankValue) || 0;
        const cb = counts.get(b.rankValue) || 0;
        if (cb !== ca) return cb - ca; // Tứ quý -> sám -> đôi -> rác
        return a.power - b.power;
      });
    }

    case SORT_MODES.POWER_ASC:
    default:
      return list.sort((a, b) => a.power - b.power);
  }
}
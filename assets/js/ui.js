import { getCardImagePath } from './cards.js';
import { canBeat } from './rules.js';

export const els = {
  toastContainer: document.getElementById('toast-container'),
  lobbyScreen: document.getElementById('lobby-screen'),
  gameScreen: document.getElementById('game-screen'),
  playerName: document.getElementById('player-name'),
  roomCodeInput: document.getElementById('room-code-input'),
  btnCreate: document.getElementById('btn-create-room'),
  btnJoin: document.getElementById('btn-join-room'),
  lobbyStatus: document.getElementById('lobby-status'),

  displayRoomId: document.getElementById('display-room-id'),
  btnCopyLink: document.getElementById('btn-copy-link'),
  btnSoundToggle: document.getElementById('btn-sound-toggle'),
  gameStatusText: document.getElementById('game-status-text'),
  opponentsArea: document.getElementById('opponents-area'),
  centerPile: document.getElementById('center-pile'),
  hostControls: document.getElementById('host-controls'),
  btnStartGame: document.getElementById('btn-start-game'),

  myNameLabel: document.getElementById('my-name-label'),
  myScoreLabel: document.getElementById('my-score-label'),
  myHand: document.getElementById('my-hand'),
  btnPass: document.getElementById('btn-pass'),
  btnSort: document.getElementById('btn-sort'),
  btnPlay: document.getElementById('btn-play'),

  roundModal: document.getElementById('round-modal'),
  modalTitle: document.getElementById('modal-title'),
  modalSubtitle: document.getElementById('modal-subtitle'),
  scoreboardList: document.getElementById('scoreboard-list'),
  btnModalStop: document.getElementById('btn-modal-stop'),
  btnModalContinue: document.getElementById('btn-modal-continue'),
  btnSort: document.getElementById('btn-sort'),
  sortMenu: document.getElementById('sort-menu'),
};

export function showToast(message, type = 'info') {
  const div = document.createElement('div');
  div.className = `toast ${type}`;
  div.textContent = message;
  els.toastContainer.appendChild(div);
  setTimeout(() => div.remove(), 2600);
}

export function showGameScreen(roomId, isHost) {
  els.lobbyScreen.classList.remove('active');
  els.gameScreen.classList.add('active');
  els.displayRoomId.textContent = roomId;
  els.btnStartGame.textContent = 'Chia bài';
}

export function renderRoundModal(summary, isHost) {
  if (!summary) {
    els.roundModal.classList.add('hidden');
    return;
  }

  els.roundModal.classList.remove('hidden');
  els.modalTitle.textContent = `Nhất ván: ${summary.winnerName}`;
  els.modalSubtitle.textContent = `Ván sau: ${summary.nextStarterName} đi trước`;

  els.scoreboardList.innerHTML = summary.scoreboard
    .map(
      (row, i) => `
      <div class="score-row ${i === 0 ? 'top-1' : ''}">
        <span>#${i + 1} ${row.name}</span>
        <strong>${row.score} điểm</strong>
      </div>
    `
    )
    .join('');

  els.btnModalContinue.classList.toggle('hidden', !isHost);
}

export function renderState(state, selectedIds, isHost, onToggleCard, currentSortMode = 'power-asc') {
  const me = state.players.find((p) => p.id === state.myId);
  if (me) {
    els.myNameLabel.textContent = me.name;
    els.myScoreLabel.textContent = `${me.score} điểm`;
  }

  // Nút Host chỉ hiện khi CHƯA vào trận
  els.hostControls.classList.toggle('hidden', !isHost || state.started || Boolean(state.roundSummary));

  if (!state.started) {
    els.gameStatusText.textContent = `Đang chờ (${state.players.length}/4 người)`;
  } else {
    const turnPlayer = state.players[state.turnIndex];
    els.gameStatusText.textContent =
      turnPlayer?.id === state.myId ? 'Đến lượt bạn!' : `Lượt của ${turnPlayer?.name || '...'}`;
  }

  els.opponentsArea.innerHTML = '';
  state.players
    .filter((p) => p.id !== state.myId)
    .forEach((p) => {
      const div = document.createElement('div');
      const isTurn = state.started && state.players[state.turnIndex]?.id === p.id;
      div.className = `opponent-card ${isTurn ? 'is-turn' : ''}`;
      div.innerHTML = `
        <div class="opponent-name">${p.name}</div>
        <div class="opponent-meta">${p.cardCount} lá • ${p.score}đ</div>
      `;
      els.opponentsArea.appendChild(div);
    });

  els.centerPile.innerHTML = '';
  if (!state.lastCombo?.cards?.length) {
    els.centerPile.innerHTML = '<span class="empty-hint">Bàn trống</span>';
  } else {
    state.lastCombo.cards.forEach((card) => {
      const img = document.createElement('img');
      img.className = 'card-img';
      img.src = getCardImagePath(card);
      img.alt = card.id;
      els.centerPile.appendChild(img);
    });
  }

  const hand = state.myHand || [];
  const total = hand.length;
  const mid = (total - 1) / 2;
  const maxSpreadDeg = Math.min(22, total * 1.9);
  const overlapPx = total > 10 ? -42 : -34;

  els.myHand.innerHTML = '';
  hand.forEach((card, idx) => {
    const offset = total > 1 ? (idx - mid) / mid : 0;
    const angle = (offset * maxSpreadDeg).toFixed(2);
    const arcY = (Math.abs(offset) ** 1.6 * 12).toFixed(1);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `card-btn ${selectedIds.has(card.id) ? 'selected' : ''}`;
    btn.style.setProperty('--fan-angle', `${angle}deg`);
    btn.style.setProperty('--fan-y', `${arcY}px`);
    btn.style.setProperty('--card-z', String(idx + 1));
    btn.style.setProperty('--card-overlap', `${overlapPx}px`);
    btn.innerHTML = `<img class="card-img" src="${getCardImagePath(card)}" alt="${card.id}" />`;
    btn.addEventListener('click', () => onToggleCard(card.id));
    els.myHand.appendChild(btn);
  });

  els.sortMenu?.querySelectorAll('.sort-option').forEach((opt) => {
    opt.classList.toggle('active', opt.dataset.sort === currentSortMode);
  });

  // Nút Đánh bài chỉ hiện khi đúng lượt VÀ bộ đang chọn hợp lệ (bao gồm luật 3 bích đầu ván)
  const isMyTurn = state.started && state.players[state.turnIndex]?.id === state.myId;
  const chosenCards = hand.filter((c) => selectedIds.has(c.id));
  const check = isMyTurn && chosenCards.length > 0 ? canBeat(state.lastCombo, chosenCards) : { ok: false };
  const mustInclude3Spades = state.require3Spades && state.players[state.turnIndex]?.id === state.myId;
  const has3Spades = chosenCards.some((c) => c.id === 'spades_3');
  const canPlayNow = isMyTurn && check.ok && (!mustInclude3Spades || has3Spades);

  els.btnPlay.classList.remove('hidden');
  els.btnPlay.disabled = !canPlayNow;
  els.btnPass.disabled = !isMyTurn || !state.lastCombo || mustInclude3Spades;

  renderRoundModal(state.roundSummary, isHost);
}
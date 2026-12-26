import { createDeck, shuffleDeck, sortCards, SORT_MODES, sortCardsByMode } from './cards.js';
import { canBeat } from './rules.js';
import { loadScores, applyRoundPoints } from './scoring.js';
import { P2PNetwork } from './network.js';
import { sound } from './sound.js';
import { els, showGameScreen, renderState, showToast } from './ui.js';


let currentSortMode = SORT_MODES.POWER_ASC;
let myId = '';
let selectedIds = new Set();
let lastClientState = null;

const hostState = {
  players: [],
  started: false,
  turnIndex: 0,
  lastCombo: null,
  lastPlayerId: null,
  finishOrder: [],
  scores: loadScores(),
  roundSummary: null,
  isFirstOrJoinedRound: true,
  require3Spades: false,
  lastWinnerId: null,
};

const net = new P2PNetwork({
  onStatus: (msg) => {
    els.lobbyStatus.textContent = msg;
    showToast(msg, 'error');
  },
  onHostData: (peerId, data) => handleHostMessage(peerId, data),
  onClientData: (data) => {
    if (data.type === 'STATE') {
      const prevComboLen = lastClientState?.lastCombo?.cards?.length || 0;
      const nextComboLen = data.payload.lastCombo?.cards?.length || 0;
      if (nextComboLen > prevComboLen) sound.playCard();
      if (data.payload.roundSummary && !lastClientState?.roundSummary) sound.win();

      lastClientState = data.payload;
      selectedIds.clear();
      renderCurrent();
    } else if (data.type === 'TOAST') {
      showToast(data.message, data.variant || 'info');
    }
  },
});

const urlRoom = new URLSearchParams(window.location.search).get('room');
if (urlRoom) els.roomCodeInput.value = urlRoom.toUpperCase();

function getPlayerName() {
  return els.playerName.value.trim() || 'Người chơi';
}

function buildScoreboard() {
  return Object.entries(hostState.scores)
    .map(([name, score]) => ({ name, score }))
    .sort((a, b) => b.score - a.score);
}

function buildPublicState(forPlayerId) {
  const me = hostState.players.find((p) => p.id === forPlayerId);
  return {
    myId: forPlayerId,
    started: hostState.started,
    turnIndex: hostState.turnIndex,
    lastCombo: hostState.lastCombo,
    require3Spades: hostState.require3Spades,
    roundSummary: hostState.roundSummary,
    myHand: me ? me.hand : [],
    players: hostState.players.map((p) => ({
      id: p.id,
      name: p.name,
      cardCount: p.hand.length,
      score: hostState.scores[p.name] || 0,
    })),
  };
}

function broadcastState() {
  if (!net.isHost) return;
  hostState.players.forEach((p) => {
    if (p.id === myId) {
      lastClientState = buildPublicState(myId);
      renderCurrent();
    } else {
      net.sendToClient(p.id, { type: 'STATE', payload: buildPublicState(p.id) });
    }
  });
}

function notifyPlayer(playerId, message, variant = 'info') {
  if (playerId === myId) showToast(message, variant);
  else net.sendToClient(playerId, { type: 'TOAST', message, variant });
}

function handleHostMessage(peerId, data) {
  if (data.type === 'JOIN') {
    if (hostState.players.length >= 4) {
      net.sendToClient(peerId, { type: 'TOAST', message: 'Phòng đã đủ 4 người!', variant: 'error' });
      return;
    }
    hostState.players.push({ id: peerId, name: data.name, hand: [], passed: false });
    hostState.isFirstOrJoinedRound = true; // Có người mới -> ván kế áp dụng luật 3 bích
    showToast(`${data.name} đã vào phòng`, 'success');
    broadcastState();
  } else if (data.type === 'DISCONNECT') {
    const left = hostState.players.find((p) => p.id === peerId);
    hostState.players = hostState.players.filter((p) => p.id !== peerId);
    if (left) showToast(`${left.name} đã rời phòng`, 'info');
    broadcastState();
  } else if (data.type === 'PLAY') {
    processPlay(peerId, data.cardIds);
  } else if (data.type === 'PASS') {
    processPass(peerId);
  }
}

function startNewRound() {
  if (!net.isHost || hostState.players.length < 2) {
    showToast('Cần ít nhất 2 người chơi để chia bài.', 'error');
    return;
  }

  const deck = shuffleDeck(createDeck());
  hostState.players.forEach((p, idx) => {
    p.hand = sortCards(deck.slice(idx * 13, (idx + 1) * 13));
    p.passed = false;
  });

  hostState.started = true;
  hostState.roundSummary = null;
  hostState.lastCombo = null;
  hostState.lastPlayerId = null;
  hostState.finishOrder = [];
  selectedIds.clear();

  if (hostState.isFirstOrJoinedRound) {
    const idx3Spades = hostState.players.findIndex((p) => p.hand.some((c) => c.id === 'spades_3'));
    hostState.turnIndex = idx3Spades >= 0 ? idx3Spades : 0;
    hostState.require3Spades = idx3Spades >= 0;
    showToast(`Ván đầu: ${hostState.players[hostState.turnIndex].name} cầm 3 Bích đi trước!`, 'info');
  } else {
    const idxWinner = hostState.players.findIndex((p) => p.id === hostState.lastWinnerId);
    hostState.turnIndex = idxWinner >= 0 ? idxWinner : 0;
    hostState.require3Spades = false;
    showToast(`Nhất ván trước: ${hostState.players[hostState.turnIndex].name} đi trước!`, 'info');
  }

  sound.playCard();
  broadcastState();
}

function advanceTurn() {
  const n = hostState.players.length;
  for (let i = 1; i <= n; i++) {
    const nextIdx = (hostState.turnIndex + i) % n;
    const candidate = hostState.players[nextIdx];
    if (candidate.hand.length > 0 && !candidate.passed) {
      hostState.turnIndex = nextIdx;
      return;
    }
  }
}

function processPlay(playerId, cardIds) {
  const current = hostState.players[hostState.turnIndex];
  if (!current || current.id !== playerId || !hostState.started) return;

  const chosenCards = current.hand.filter((c) => cardIds.includes(c.id));
  const check = canBeat(hostState.lastCombo, chosenCards);
  if (!check.ok) {
    notifyPlayer(playerId, 'Bộ bài chưa hợp lệ hoặc nhỏ hơn bàn.', 'error');
    return;
  }

  if (hostState.require3Spades && !chosenCards.some((c) => c.id === 'spades_3')) {
    notifyPlayer(playerId, 'Ván này phải đánh lá 3 Bích trước!', 'error');
    return;
  }

  const wasChop =
    hostState.lastCombo &&
    hostState.lastCombo.type !== check.combo.type &&
    (check.combo.type === 'four_of_a_kind' || check.combo.type === 'pair_straight');

  current.hand = current.hand.filter((c) => !cardIds.includes(c.id));
  hostState.lastCombo = check.combo;
  hostState.lastPlayerId = playerId;
  hostState.require3Spades = false;

  if (wasChop) sound.chop();
  else sound.playCard();

  if (current.hand.length === 0) {
    hostState.finishOrder.push({ id: current.id, name: current.name });
    const remaining = hostState.players.filter((p) => p.hand.length > 0);
    if (remaining.length <= 1) {
      if (remaining[0]) hostState.finishOrder.push({ id: remaining[0].id, name: remaining[0].name });

      hostState.scores = applyRoundPoints(hostState.scores, hostState.finishOrder);
      const winner = hostState.finishOrder[0];
      hostState.lastWinnerId = winner.id;
      hostState.isFirstOrJoinedRound = false;
      hostState.started = false;
      hostState.roundSummary = {
        winnerName: winner.name,
        nextStarterName: winner.name,
        scoreboard: buildScoreboard(),
      };
      sound.win();
      broadcastState();
      return;
    }
  }

  advanceTurn();
  broadcastState();
}

function processPass(playerId) {
  const current = hostState.players[hostState.turnIndex];
  if (!current || current.id !== playerId || !hostState.lastCombo) return;

  current.passed = true;
  sound.pass();
  const active = hostState.players.filter((p) => p.hand.length > 0 && !p.passed);

  if (active.length <= 1) {
    hostState.players.forEach((p) => (p.passed = false));
    hostState.lastCombo = null;
    hostState.turnIndex = hostState.players.findIndex((p) => p.id === hostState.lastPlayerId);
    if (hostState.turnIndex < 0) hostState.turnIndex = 0;
  } else {
    advanceTurn();
  }
  broadcastState();
}

function renderCurrent() {
  if (!lastClientState) return;
  renderState(
    lastClientState,
    selectedIds,
    net.isHost,
    (cardId) => {
      if (selectedIds.has(cardId)) selectedIds.delete(cardId);
      else selectedIds.add(cardId);
      sound.select();
      renderCurrent();
    },
    currentSortMode
  );
}

els.btnSort.addEventListener('click', (e) => {
  e.stopPropagation();
  els.sortMenu.classList.toggle('hidden');
});

els.sortMenu?.querySelectorAll('.sort-option').forEach((opt) => {
  opt.addEventListener('click', () => {
    currentSortMode = opt.dataset.sort;
    els.sortMenu.classList.add('hidden');
    if (lastClientState?.myHand) {
      lastClientState.myHand = sortCardsByMode(lastClientState.myHand, currentSortMode);
      sound.select();
      renderCurrent();
    }
  });
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('.sort-wrapper')) {
    els.sortMenu?.classList.add('hidden');
  }
});

els.btnCreate.addEventListener('click', () => {
  els.lobbyStatus.textContent = 'Đang tạo phòng P2P...';
  net.createRoom((roomId) => {
    myId = roomId;
    hostState.players = [{ id: myId, name: getPlayerName(), hand: [], passed: false }];
    hostState.isFirstOrJoinedRound = true;
    showGameScreen(roomId, true);
    broadcastState();
  });
});

els.btnJoin.addEventListener('click', () => {
  const code = els.roomCodeInput.value.trim().toUpperCase();
  if (!code) return showToast('Vui lòng nhập mã phòng.', 'error');
  net.joinRoom(code, getPlayerName(), (clientId) => {
    myId = clientId;
    showGameScreen(code, false);
  });
});

els.btnCopyLink.addEventListener('click', () => {
  const link = `${window.location.origin}${window.location.pathname}?room=${net.roomId}`;
  navigator.clipboard.writeText(link);
  showToast('Đã copy link mời bạn bè!', 'success');
});

els.btnSoundToggle.addEventListener('click', () => {
  sound.enabled = !sound.enabled;
  els.btnSoundToggle.textContent = sound.enabled ? '🔊' : '🔇';
  showToast(sound.enabled ? 'Đã bật âm thanh' : 'Đã tắt âm thanh');
});

els.btnStartGame.addEventListener('click', startNewRound);
els.btnModalContinue.addEventListener('click', startNewRound);
els.btnModalStop.addEventListener('click', () => {
  window.location.href = `${window.location.origin}${window.location.pathname}`;
});

els.btnPlay.addEventListener('click', () => {
  const cardIds = Array.from(selectedIds);
  if (net.isHost) processPlay(myId, cardIds);
  else net.sendToHost({ type: 'PLAY', cardIds });
  selectedIds.clear();
});

els.btnPass.addEventListener('click', () => {
  if (net.isHost) processPass(myId);
  else net.sendToHost({ type: 'PASS' });
});
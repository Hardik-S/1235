const ADVENTURE = {
  password: 'atlas',
  allWords: ['Arbre', 'Nazareth', 'Nodal', 'Alea', 'Ymagier', 'Anchor', 'Pencil', 'Heater', 'Moon', 'Siella', 'Lingerie', 'Western'],
  targetSequence: ['Arbre', 'Nazareth', 'Alea', 'Nodal', 'Ymagier', 'Anchor'],
  maxHints: 2,
  defaultDurationHint: 0,
};

const STAGE_KEYS = {
  state: 'legacy1235-modern-state',
  journal: 'legacy1235-modern-journal',
};

const MAX_MOVE_TRAY_ENTRIES = 6;

const DEFAULT_STATE = {
  gateUnlocked: false,
  activeView: 'landing',
  puzzleSolved: false,
  rewardUnlocked: false,
  hintsUsed: 0,
  sequence: Array(ADVENTURE.targetSequence.length).fill(null),
  usedIds: [],
  startedAt: null,
  clueMoves: 0,
  rewardAttempts: 0,
  hasStoredOpenChest: false,
  deckSeed: Date.now(),
  moveHistory: [],
};

let searchFilter = '';

const normalizeWord = (value = '') =>
  String(value)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase();

const getWordValue = (word) => {
  const normalized = normalizeWord(word);
  let total = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    const code = normalized.charCodeAt(i);
    if (code >= 97 && code <= 122) {
      total += code - 96;
    }
  }
  return total;
};

const isValidTreasureValue = (value) => {
  if (typeof value !== 'string') {
    return false;
  }
  const trimmed = value.trim();
  return /^\d+$/.test(trimmed);
};

const nowIso = () => new Date().toISOString();
const elapsedMinutes = (startedAt) => Math.max(0, Date.now() - startedAt) / 60000;
const TARGET_NORMALIZED = ADVENTURE.targetSequence.map(normalizeWord);
const MAX_UNDO_STEPS = 10;

function createMoveSnapshot(reason = 'manual') {
  return {
    reason,
    sequenceSlots: sequenceSlots.map((entry) => (entry ? { ...entry } : null)),
    usedIds: Array.from(usedWordIds),
    clueMoves: appState.clueMoves,
    rewardAttempts: appState.rewardAttempts,
    hintsUsed: appState.hintsUsed,
    puzzleSolved: appState.puzzleSolved,
    rewardUnlocked: appState.rewardUnlocked,
    hasStoredOpenChest: appState.hasStoredOpenChest,
    timestamp: nowIso(),
  };
}

function clampMoveHistory(history = []) {
  return history.slice(-MAX_UNDO_STEPS);
}

function syncMoveHistory() {
  appState.moveHistory = clampMoveHistory(Array.isArray(appState.moveHistory) ? appState.moveHistory : []);
  if (elements.undoSequence) {
    elements.undoSequence.disabled = appState.moveHistory.length === 0;
  }
  if (elements.undoBadge) {
    elements.undoBadge.textContent = `Undo: ${appState.moveHistory.length}`;
  }
  renderMoveTrail();
}

function renderMoveTrail() {
  if (!elements.moveTrail) {
    return;
  }
  elements.moveTrail.textContent = '';
  const recent = appState.moveHistory.slice(-MAX_MOVE_TRAY_ENTRIES).reverse();
  if (recent.length === 0) {
    const none = document.createElement('li');
    none.textContent = 'No sequence edits yet.';
    none.className = 'move-empty';
    elements.moveTrail.appendChild(none);
    return;
  }
  recent.forEach((snapshot) => {
    const item = document.createElement('li');
    const label = snapshot?.reason ? String(snapshot.reason) : 'sequence change';
    const time = snapshot?.timestamp ? new Date(snapshot.timestamp).toLocaleTimeString() : '';
    item.textContent = time ? `${time} - ${label}` : label;
    elements.moveTrail.appendChild(item);
  });
}

function applyMoveSnapshot(snapshot = {}) {
  const nextSequence = Array.isArray(snapshot.sequenceSlots)
    ? snapshot.sequenceSlots.map((entry) => (entry ? { ...entry } : null))
    : Array(ADVENTURE.targetSequence.length).fill(null);

  sequenceSlots = nextSequence;
  usedWordIds = new Set(Array.isArray(snapshot.usedIds) ? snapshot.usedIds : []);
  appState.clueMoves = Number.isInteger(snapshot.clueMoves) ? snapshot.clueMoves : appState.clueMoves;
  appState.rewardAttempts = Number.isInteger(snapshot.rewardAttempts) ? snapshot.rewardAttempts : appState.rewardAttempts;
  appState.hintsUsed = Number.isInteger(snapshot.hintsUsed) ? snapshot.hintsUsed : appState.hintsUsed;
  appState.puzzleSolved = !!snapshot.puzzleSolved;
  appState.rewardUnlocked = !!snapshot.rewardUnlocked;
  appState.hasStoredOpenChest = !!snapshot.hasStoredOpenChest;
  appState.sequence = nextSequence.map((entry) => (entry ? { ...entry } : null));
}

let appState = { ...DEFAULT_STATE };
let wordPool = [];
let sequenceSlots = Array(ADVENTURE.targetSequence.length).fill(null);
let usedWordIds = new Set();

const elements = {
  gateForm: document.getElementById('gateForm'),
  passwordInput: document.getElementById('passwordInput'),
  gateMessage: document.getElementById('gateMessage'),
  progressGate: document.getElementById('progressGate'),
  progressMap: document.getElementById('progressMap'),
  progressSequence: document.getElementById('progressSequence'),
  progressReward: document.getElementById('progressReward'),
  navigation: Array.from(document.querySelectorAll('.step-nav__button')),
  views: {
    landing: document.getElementById('landing'),
    map: document.getElementById('map'),
    clue: document.getElementById('clue'),
    reward: document.getElementById('reward'),
  },
  journal: document.getElementById('journal'),
  moveTrail: document.getElementById('moveTrail'),
  clueDeck: document.getElementById('clueDeck'),
  sequenceSlots: document.getElementById('sequenceSlots'),
  sequenceMessage: document.getElementById('sequenceMessage'),
  sequenceStatus: document.getElementById('sequenceStatus'),
  clueSearch: document.getElementById('clueSearch'),
  targetSlot: document.getElementById('targetSlot'),
  clearClueSearch: document.getElementById('clearClueSearch'),
  undoSequence: document.getElementById('undoMove'),
  undoBadge: document.getElementById('undoBadge'),
  hintButton: document.getElementById('hintButton'),
  hintBadge: document.getElementById('hintBadge'),
  sequenceReset: document.getElementById('sequenceReset'),
  rewardPanel: document.getElementById('rewardPanel'),
  rewardSequence: document.getElementById('rewardSequence'),
  rewardForm: document.getElementById('rewardForm'),
  rewardInputs: document.getElementById('rewardInputs'),
  rewardMessage: document.getElementById('treasureMessage'),
  rewardReset: document.getElementById('rewardReset'),
  rewardSubmit: document.getElementById('rewardSubmit'),
  journeyMetrics: document.getElementById('journeyMetrics'),
};

const VIEW_ORDER = ['landing', 'map', 'clue', 'reward'];

function shuffle(values) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const swap = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[swap]] = [copy[swap], copy[i]];
  }
  return copy;
}

function saveState() {
  try {
    localStorage.setItem(
      STAGE_KEYS.state,
      JSON.stringify({
        ...appState,
        usedIds: Array.from(usedWordIds),
        sequence: sequenceSlots,
      }),
    );
  } catch (error) {
    // localStorage may be blocked; continue with non-persistent flow
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STAGE_KEYS.state);
    if (!raw) {
      return;
    }
    const parsed = JSON.parse(raw);
    appState = {
      ...DEFAULT_STATE,
      ...parsed,
      sequence: Array.isArray(parsed.sequence) ? parsed.sequence : DEFAULT_STATE.sequence,
      usedIds: Array.isArray(parsed.usedIds) ? parsed.usedIds : [],
      moveHistory: Array.isArray(parsed.moveHistory) ? parsed.moveHistory : [],
    };
  } catch (error) {
    appState = { ...DEFAULT_STATE };
  }
}

function appendJournal(text) {
  if (!elements.journal) {
    return;
  }
  const existing = elements.journal.innerHTML;
  const item = `<li>${text}</li>`;
  elements.journal.innerHTML = item + existing;
  const children = Array.from(elements.journal.children);
  while (children.length > 8) {
    children.pop()?.remove();
  }
  try {
    const entries = Array.from(elements.journal.children).map((li) => li.textContent);
    localStorage.setItem(STAGE_KEYS.journal, JSON.stringify(entries));
  } catch (error) {
    // ignore persistence errors
  }
}

function loadJournal() {
  if (!elements.journal) {
    return;
  }
  try {
    const raw = localStorage.getItem(STAGE_KEYS.journal);
    if (!raw) {
      return;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return;
    }
    parsed.slice(0, 8).forEach((item) => {
      const li = document.createElement('li');
      li.textContent = item;
      elements.journal.appendChild(li);
    });
  } catch (error) {
    // ignore
  }
}

function canAccess(view) {
  if (view === 'landing') {
    return true;
  }
  if (!appState.gateUnlocked) {
    return false;
  }
  if (view === 'map' || view === 'clue') {
    return true;
  }
  if (view === 'reward') {
    return appState.puzzleSolved;
  }
  return false;
}

function getTargetSlotIndex() {
  if (!elements.targetSlot) {
    return null;
  }
  const raw = elements.targetSlot.value;
  if (!raw || raw === 'auto') {
    return null;
  }
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > ADVENTURE.targetSequence.length) {
    return null;
  }
  return parsed - 1;
}

function getCluePoolForRender() {
  const query = normalizeWord(searchFilter).trim();
  if (!query) {
    return wordPool;
  }
  return wordPool.filter((entry) => normalizeWord(entry.word).includes(query));
}

function resetClueFilter({ silent = false } = {}) {
  searchFilter = '';
  if (elements.clueSearch) {
    elements.clueSearch.value = '';
  }
  if (!silent) {
    renderDeck();
  }
}

function setActiveView(view, { store = true } = {}) {
  if (!canAccess(view)) {
    return false;
  }
  Object.entries(elements.views).forEach(([key, node]) => {
    if (!node) {
      return;
    }
    const isActive = key === view;
    node.hidden = !isActive;
    node.classList.toggle('view--active', isActive);
  });
  appState.activeView = view;
  if (store) {
    saveState();
  }
  renderNavigation();
  return true;
}

function renderNavigation() {
  elements.navigation.forEach((button) => {
    const target = button.dataset.step;
    button.disabled = !canAccess(target);
    button.setAttribute('aria-current', appState.activeView === target ? 'page' : 'false');
  });
}

function renderProgress() {
  elements.progressGate.textContent = appState.gateUnlocked ? 'Gate: open' : 'Gate: locked';
  elements.progressGate.className = appState.gateUnlocked ? 'chip chip--success' : 'chip chip--neutral';

  elements.progressMap.textContent = appState.gateUnlocked ? 'Map: ready' : 'Map: locked';
  elements.progressMap.className = appState.gateUnlocked ? 'chip chip--success' : 'chip chip--neutral';

  if (appState.puzzleSolved) {
    elements.progressSequence.className = 'chip chip--success';
    elements.progressSequence.textContent = 'Sequence: complete';
  } else if (sequenceSlots.some((entry) => entry !== null)) {
    elements.progressSequence.className = 'chip chip--warning';
    elements.progressSequence.textContent = 'Sequence: in progress';
  } else {
    elements.progressSequence.className = 'chip chip--neutral';
    elements.progressSequence.textContent = 'Sequence: not started';
  }

  if (appState.rewardUnlocked) {
    elements.progressReward.className = 'chip chip--success';
    elements.progressReward.textContent = 'Cache: open';
  } else if (appState.puzzleSolved) {
    elements.progressReward.className = 'chip chip--warning';
    elements.progressReward.textContent = 'Cache: challenge ready';
  } else {
    elements.progressReward.className = 'chip chip--neutral';
    elements.progressReward.textContent = 'Cache: sealed';
  }

  elements.hintBadge.textContent = `Hints used: ${appState.hintsUsed} / ${ADVENTURE.maxHints}`;
}

function setGateMessage(message, type = 'default') {
  if (!elements.gateMessage) {
    return;
  }
  elements.gateMessage.textContent = message;
  elements.gateMessage.className = `status status--${type}`;
}

function setSequenceMessage(message, type = 'default') {
  elements.sequenceMessage.textContent = message;
  elements.sequenceMessage.className = `status status--${type}`;
}

function setRewardMessage(message, type = 'default') {
  elements.rewardMessage.textContent = message;
  elements.rewardMessage.className = `status status--${type}`;
}

function buildWordPool() {
  const normalizedUsed = new Set();
  const source = shuffle(ADVENTURE.allWords);
  wordPool = source.map((word, index) => {
    const normalized = normalizeWord(word);
    let safeId = `w-${index}-${normalized}`;
    while (normalizedUsed.has(safeId)) {
      safeId = `${safeId}-${Math.random().toString(36).slice(2, 6)}`;
    }
    normalizedUsed.add(safeId);
    return { id: safeId, word, normalized };
  });
}

function renderDeck() {
  elements.clueDeck.textContent = '';
  const displayPool = getCluePoolForRender();
  if (displayPool.length === 0) {
    const li = document.createElement('li');
    const p = document.createElement('p');
    p.className = 'body-copy move-empty';
    p.textContent = searchFilter
      ? 'No clues match your filter. Try a simpler term or clear search.'
      : 'No clues available right now.';
    li.appendChild(p);
    elements.clueDeck.appendChild(li);
    return;
  }

  displayPool.forEach((entry) => {
    const li = document.createElement('li');
    const button = document.createElement('button');
    const placed = usedWordIds.has(entry.id);
    button.type = 'button';
    button.className = 'clue-button';
    button.disabled = appState.puzzleSolved || placed;
    button.textContent = entry.word;
    button.setAttribute('aria-pressed', placed ? 'true' : 'false');
    button.setAttribute('aria-label', placed ? `${entry.word} already used` : `Add ${entry.word} to sequence`);
    button.addEventListener('click', () => {
      if (appState.puzzleSolved || placed) return;
      let targetSlot = getTargetSlotIndex();
      if (targetSlot === null) {
        targetSlot = sequenceSlots.findIndex((value) => value === null);
      }
      if (targetSlot === -1) {
        setSequenceMessage('All slots are full. Clear one before adding.', 'error');
        return;
      }
      if (sequenceSlots[targetSlot]) {
        const displaced = sequenceSlots[targetSlot];
        appState.moveHistory.push(createMoveSnapshot(`Replaced slot ${targetSlot + 1}: ${displaced?.word || 'item'} -> ${entry.word}`));
        usedWordIds.delete(displaced.id);
        addJournal(`Replaced ${displaced?.word || 'item'} in slot ${targetSlot + 1} with ${entry.word}.`);
      } else {
        appState.moveHistory.push(createMoveSnapshot(`Added ${entry.word} to slot ${targetSlot + 1}`));
        addJournal(`Added ${entry.word} to slot ${targetSlot + 1}.`);
      }
      syncMoveHistory();
      sequenceSlots[targetSlot] = { ...entry };
      usedWordIds.add(entry.id);
      appState.clueMoves += 1;
      saveState();
      updatePuzzleState();
    });
    li.appendChild(button);
    elements.clueDeck.appendChild(li);
  });
}

function renderSequence() {
  elements.sequenceSlots.textContent = '';
  for (let index = 0; index < sequenceSlots.length; index += 1) {
    const entry = sequenceSlots[index];
    const li = document.createElement('li');
    li.className = 'sequence-slot';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'slot-button';
    button.disabled = appState.puzzleSolved;
    button.textContent = entry ? entry.word : `Sequence slot ${index + 1}`;
    button.setAttribute('aria-label', entry ? `Remove ${entry.word} from slot ${index + 1}` : `Empty slot ${index + 1}`);
    button.addEventListener('click', () => {
      if (!entry || appState.puzzleSolved) {
        return;
      }
      appState.moveHistory.push(createMoveSnapshot(`Removed ${entry.word}`));
      syncMoveHistory();
      usedWordIds.delete(entry.id);
      sequenceSlots[index] = null;
      addJournal(`Removed ${entry.word} from slot ${index + 1}.`);
      appState.clueMoves += 1;
      saveState();
      updatePuzzleState();
    });
    li.appendChild(button);
    elements.sequenceSlots.appendChild(li);
  }
}

function evaluateSequence({ silent = false } = {}) {
  const filled = sequenceSlots.filter((item) => item !== null).length;
  const allFilled = filled === ADVENTURE.targetSequence.length;
  if (!allFilled) {
    setSequenceMessage(`Fill ${ADVENTURE.targetSequence.length - filled} more clues.`, 'default');
    elements.sequenceStatus.textContent = 'Select clues in the right order.';
    if (!silent) {
      appState.puzzleSolved = false;
      appState.rewardUnlocked = false;
    }
    renderProgress();
    return;
  }

  const mismatches = [];
  const exactMatches = sequenceSlots.map((entry, index) => entry && entry.normalized === TARGET_NORMALIZED[index]);
  exactMatches.forEach((match, index) => {
    if (!match) {
      mismatches.push(index);
    }
  });

  if (mismatches.length === 0) {
    if (!appState.puzzleSolved) {
      appState.puzzleSolved = true;
      appState.rewardUnlocked = true;
      appState.hasStoredOpenChest = false;
      appendJournal('Celebration sequence aligned; cache unlock challenge unlocked.');
    }
    setSequenceMessage('Sequence complete. Move to treasure cache to enter values.', 'success');
    elements.sequenceStatus.textContent = 'Alignment complete.';
  } else {
    if (!silent) {
      appState.rewardUnlocked = false;
      setSequenceMessage('Not aligned yet. Try rearranging the timeline.', 'error');
      addJournal('Current sequence order was incorrect.');
    }
    elements.sequenceStatus.textContent = `${mismatches.length} slot${
      mismatches.length === 1 ? '' : 's'
    } need adjustment.`;
  }
  renderProgress();
  saveState();
}

function renderRewardList() {
  const treasureValues = ADVENTURE.targetSequence.map(getWordValue);
  elements.rewardSequence.textContent = '';
  ADVENTURE.targetSequence.forEach((word, index) => {
    const item = document.createElement('li');
    item.className = 'reward-item';
    const label = document.createElement('span');
    const value = document.createElement('span');
    label.textContent = `${index + 1}. ${word}`;
    value.textContent = appState.puzzleSolved ? String(treasureValues[index]) : '✶';
    item.append(label, value);
    elements.rewardSequence.appendChild(item);
  });
}

function createRewardInputs() {
  elements.rewardInputs.textContent = '';
  for (let index = 0; index < ADVENTURE.targetSequence.length; index += 1) {
    const field = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'number';
    input.inputMode = 'numeric';
    input.id = `rewardInput${index}`;
    input.required = true;
    input.autocomplete = 'off';
    input.setAttribute('aria-label', `Treasure value ${index + 1}`);
    field.className = 'reward-field';
    field.textContent = `${index + 1}`;
    field.appendChild(input);
    elements.rewardInputs.appendChild(field);
  }
}

function updateRewardState() {
  if (!appState.rewardUnlocked) {
    if (!appState.puzzleSolved) {
      elements.rewardPanel.setAttribute('aria-hidden', 'true');
      elements.rewardSubmit.disabled = true;
      elements.rewardInputs.querySelectorAll('input').forEach((input) => {
        input.disabled = true;
      });
      setRewardMessage('Solve the sequence first to unlock cache values.');
    }
    return;
  }
  elements.rewardPanel.removeAttribute('aria-hidden');
  elements.rewardInputs.querySelectorAll('input').forEach((input) => {
    input.disabled = false;
    if (appState.hasStoredOpenChest) {
      input.disabled = true;
    }
  });
  elements.rewardSubmit.disabled = appState.hasStoredOpenChest;
}

function resetPuzzle({ persist = true } = {}) {
  sequenceSlots = Array(ADVENTURE.targetSequence.length).fill(null);
  usedWordIds = new Set();
  appState.puzzleSolved = false;
  appState.rewardUnlocked = false;
  appState.hasStoredOpenChest = false;
  appState.moveHistory = [];
  appState.clueMoves = 0;
  resetClueFilter({ silent: true });
  buildWordPool();
  renderDeck();
  renderSequence();
  renderProgress();
  setSequenceMessage('Sequence reset. Start with a fresh arrangement.', 'default');
  if (persist) {
    saveState();
    appendJournal('Adventure puzzle reset.');
  }
  updateRewardState();
}

function undoLastMove() {
  if (!Array.isArray(appState.moveHistory) || appState.moveHistory.length === 0) {
    setSequenceMessage('No moves to undo.', 'default');
    return;
  }

  const lastMove = appState.moveHistory[appState.moveHistory.length - 1];
  appState.moveHistory = appState.moveHistory.slice(0, -1);
  applyMoveSnapshot(lastMove);
  saveState();
  updatePuzzleState();
  updateRewardState();
  syncJourney();
  syncMoveHistory();
  appendJournal(`Undid move: ${lastMove?.reason || 'sequence change'}.`);
  setSequenceMessage('Undo applied to last sequence action.', 'success');
}

function useHint() {
  if (!appState.gateUnlocked || appState.puzzleSolved) {
    setSequenceMessage('Hints are not available yet.', 'default');
    return;
  }
  if (appState.hintsUsed >= ADVENTURE.maxHints) {
    setSequenceMessage('Hint limit reached for this run.', 'error');
    return;
  }

  const nextEmptyIndex = sequenceSlots.findIndex((entry) => entry === null);
  const targetWord = ADVENTURE.targetSequence[nextEmptyIndex];
  if (!targetWord) {
    setSequenceMessage('Sequence is full. Remove one and try again.', 'error');
    return;
  }

  appState.hintsUsed += 1;
  renderProgress();
  setSequenceMessage(`Hint: slot ${nextEmptyIndex + 1} belongs to "${targetWord}" (${getWordValue(targetWord)}).`, 'success');
  appendJournal(`Hint used for slot ${nextEmptyIndex + 1}.`);
  saveState();
}

function handleGateSubmit(event) {
  event.preventDefault();
  const input = elements.passwordInput?.value ?? '';
  const normalized = normalizeWord(input);
  if (!normalized) {
    setGateMessage('A password is required to begin.', 'error');
    if (elements.passwordInput) {
      elements.passwordInput.focus({ preventScroll: true });
    }
    return;
  }
  if (normalized !== ADVENTURE.password) {
    appState.gateUnlocked = false;
    setGateMessage('Wrong password. Share the true moonlit password.', 'error');
    appendJournal('Invalid password entered.');
    saveState();
    return;
  }

  appState.gateUnlocked = true;
  if (!appState.startedAt) {
    appState.startedAt = nowIso();
  }
  if (elements.passwordInput) {
    elements.passwordInput.value = '';
  }
  if (!sequenceSlots.some((entry) => entry !== null) && !appState.puzzleSolved) {
    setActiveView('map');
  }
  setGateMessage('Moon gate opened. Continue to map and sequence steps.', 'success');
  appendJournal('Gate opened with correct password.');
  renderProgress();
  updateRewardState();
  saveState();
}

function handleRewardSubmit(event) {
  event.preventDefault();
  if (!appState.rewardUnlocked) {
    setRewardMessage('Sequence must be solved first.', 'error');
    return;
  }
  if (appState.hasStoredOpenChest) {
    setRewardMessage('Treasure cache already open in this session.', 'success');
    return;
  }

  const inputs = Array.from(elements.rewardInputs.querySelectorAll('input'));
  const values = [];
  let missing = -1;
  inputs.forEach((input, index) => {
    if (input.value === '') {
      if (missing === -1) {
        missing = index;
      }
      input.setAttribute('aria-invalid', 'true');
      return;
    }
    input.removeAttribute('aria-invalid');
    if (!isValidTreasureValue(input.value)) {
      input.setAttribute('aria-invalid', 'true');
      if (missing === -1) {
        missing = index;
      }
      return;
    }
    values.push(Number.parseInt(input.value, 10));
  });

  if (missing !== -1) {
    appState.rewardAttempts += 1;
    setRewardMessage('Every slot needs a whole numeric value.', 'error');
    inputs[missing]?.focus({ preventScroll: true });
    return;
  }

  const expectedValues = ADVENTURE.targetSequence.map(getWordValue);
  const mismatches = values.findIndex((value, index) => value !== expectedValues[index]);
  if (mismatches === -1) {
    appState.hasStoredOpenChest = true;
    appState.rewardAttempts += 1;
    setRewardMessage('Treasure cache opened. Celebration unlocked.', 'success');
    setSequenceMessage('All legacy steps preserved. Cache is open.', 'success');
    appendJournal('Treasure values submitted correctly.');
    elements.rewardPanel.classList.add('reward-panel--open');
    updateRewardState();
    saveState();
    return;
  }
  appState.rewardAttempts += 1;
  setRewardMessage(`Value at position ${mismatches + 1} is incorrect.`, 'error');
  inputs[mismatches]?.setAttribute('aria-invalid', 'true');
  inputs[mismatches]?.focus({ preventScroll: true });
  appendJournal('Treasure attempt rejected.');
  saveState();
}

function renderMetrics() {
  const started = appState.startedAt ? new Date(appState.startedAt).getTime() : null;
  const elapsed = started ? `${Math.max(1, Math.ceil(elapsedMinutes(started) * 10) / 10)} min` : 'not started';
  const lines = [
    `Started: ${appState.startedAt ? new Date(appState.startedAt).toLocaleString() : 'Not started yet'}`,
    `Clue placements: ${appState.clueMoves}`,
    `Hint usage: ${appState.hintsUsed}/${ADVENTURE.maxHints}`,
    `Treasure attempts: ${appState.rewardAttempts}`,
    `Elapsed time: ${elapsed}`,
  ];
  elements.journeyMetrics.textContent = '';
  lines.forEach((line) => {
    const item = document.createElement('li');
    item.textContent = line;
    elements.journeyMetrics.appendChild(item);
  });
}

function syncJourney() {
  renderMetrics();
}

function initializePuzzleState() {
  sequenceSlots = appState.sequence.map((entry) =>
    entry && typeof entry === 'object' ? { ...entry } : null,
  );
  usedWordIds = new Set(Array.isArray(appState.usedIds) ? appState.usedIds : []);
  appState.moveHistory = clampMoveHistory(Array.isArray(appState.moveHistory) ? appState.moveHistory : []);

  if (!Array.isArray(appState.sequence) || appState.sequence.length !== ADVENTURE.targetSequence.length) {
    sequenceSlots = Array(ADVENTURE.targetSequence.length).fill(null);
    usedWordIds.clear();
  }
  if (appState.puzzleSolved) {
    const solved = [];
    const mapByNormalized = new Map();
    const source = ADVENTURE.allWords.map((word, index) => ({ id: `w-solved-${index}`, word, normalized: normalizeWord(word) }));
    source.forEach((entry) => mapByNormalized.set(entry.normalized, entry));
    TARGET_NORMALIZED.forEach((normalizedWord, index) => {
      const match = mapByNormalized.get(normalizedWord);
      solved[index] = match ? { ...match } : null;
      if (match) {
        usedWordIds.add(match.id);
      }
    });
    sequenceSlots = solved;
  }
  buildWordPool();
  renderDeck();
  renderSequence();
  evaluateSequence({ silent: true });
}

function bindEvents() {
  if (elements.gateForm) {
    elements.gateForm.addEventListener('submit', handleGateSubmit);
  }
  elements.clueSearch?.addEventListener('input', (event) => {
    searchFilter = String(event.target?.value || '');
    renderDeck();
  });
  elements.clearClueSearch?.addEventListener('click', () => {
    resetClueFilter();
  });
  elements.targetSlot?.addEventListener('change', () => {
    if (searchFilter) {
      return;
    }
    renderDeck();
  });
  elements.navigation.forEach((button) => {
    button.addEventListener('click', () => {
      const target = button.dataset.step;
      if (!canAccess(target)) {
        return;
      }
      setActiveView(target);
      const heading = document.getElementById(target === 'landing' ? 'passwordInput' : `${target}Status`); // fallback for focus
      if (heading) {
        heading.focus?.({ preventScroll: true });
      }
    });
  });
  elements.hintButton?.addEventListener('click', useHint);
  elements.undoSequence?.addEventListener('click', undoLastMove);
  elements.sequenceReset?.addEventListener('click', () => resetPuzzle());
  elements.rewardReset?.addEventListener('click', () => {
    localStorage.removeItem(STAGE_KEYS.state);
    localStorage.removeItem(STAGE_KEYS.journal);
    appState = { ...DEFAULT_STATE, sequence: Array(ADVENTURE.targetSequence.length).fill(null) };
    appState.moveHistory = [];
    resetClueFilter({ silent: true });
    initializePuzzleState();
    setActiveView('landing', { store: false });
    setGateMessage('Adventure reset. Enter password to begin again.');
    setSequenceMessage('Sequence reset.');
    setRewardMessage('Trace the star chart ledger and enter each value.');
    updateRewardState();
    syncMoveHistory();
    renderProgress();
    saveState();
    appendJournal('Full adventure reset.');
  });
  elements.rewardForm?.addEventListener('submit', handleRewardSubmit);
}

function updatePuzzleState() {
  buildWordPool();
  renderDeck();
  renderSequence();
  evaluateSequence();
  syncMoveHistory();
}

function bootstrap() {
  loadState();
  loadJournal();
  initializePuzzleState();
  syncMoveHistory();
  renderRewardList();
  createRewardInputs();
  renderProgress();
  bindEvents();

  if (appState.puzzleSolved) {
    appState.rewardUnlocked = true;
  }
  updateRewardState();
  syncJourney();
  setGateMessage(
    appState.gateUnlocked ? 'Gate is open from your saved progress.' : 'Offer your moonlit password to begin your half-birthday adventure.',
    appState.gateUnlocked ? 'success' : 'default',
  );
  if (!appState.gateUnlocked) {
    setActiveView('landing', { store: false });
  } else if (appState.rewardUnlocked) {
    setActiveView('reward', { store: false });
  } else if (appState.puzzleSolved) {
    setActiveView('clue', { store: false });
  } else if (appState.sequence.some((entry) => entry !== null)) {
    setActiveView('clue', { store: false });
  } else {
    setActiveView('map', { store: false });
  }
  renderProgress();
}

bootstrap();
setInterval(() => {
  if (appState.startedAt) {
    syncJourney();
  }
}, 10000);

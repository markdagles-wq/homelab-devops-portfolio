document.addEventListener("DOMContentLoaded", function () {
    const STORAGE_KEY_BEST_LEVEL = "arctic_gelato_mobile_best_level_v1";

    const CARD_BANK = [
        { id: "eskimo_bar", name: "Eskimo Bar", symbol: "🍫" },
        { id: "waffle_cone", name: "Waffle Cone", symbol: "🍦" },
        { id: "pink_scoop", name: "Rose Scoop", symbol: "🍨" },
        { id: "ice_pop", name: "Ice Pop", symbol: "🍧" },
        { id: "scoop_spoon", name: "Scoop Spoon", symbol: "🥄" },
        { id: "strawberry", name: "Strawberry", symbol: "🍓" },
        { id: "lemon_sorbet", name: "Lemon Sorbet", symbol: "🍋" },
        { id: "mint_ice", name: "Arctic Mint", symbol: "🌿" },
        { id: "blueberry", name: "Glacier Berry", symbol: "🫐" },
        { id: "glacier_cube", name: "Ice Block", symbol: "🧊" },
        { id: "cherry_swirl", name: "Cherry Swirl", symbol: "🍒" },
        { id: "coconut_snow", name: "Snow Coconut", symbol: "🥥" },
        { id: "mango_frost", name: "Mango Frost", symbol: "🥭" },
        { id: "peach_cream", name: "Peach Cream", symbol: "🍑" },
        { id: "matcha_ice", name: "Matcha Ice", symbol: "🍵" },
        { id: "honey_cone", name: "Honey Cone", symbol: "🍯" },
        { id: "berry_cup", name: "Berry Cup", symbol: "🧁" },
        { id: "cookie_frost", name: "Cookie Frost", symbol: "🍪" },
        { id: "melon_pop", name: "Melon Pop", symbol: "🍈" },
        { id: "kiwi_freeze", name: "Kiwi Freeze", symbol: "🥝" },
        { id: "banana_split", name: "Banana Split", symbol: "🍌" },
        { id: "polar_wave", name: "Polar Wave", symbol: "🌊" },
        { id: "snow_peak", name: "Snow Peak", symbol: "🏔️" },
        { id: "igloo_treat", name: "Igloo Treat", symbol: "🏠" }
    ];

    function loadBestLevel() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY_BEST_LEVEL);
            const parsed = Number.parseInt(raw || "1", 10);
            return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
        } catch (err) {
            return 1;
        }
    }

    function saveBestLevel(level) {
        try {
            localStorage.setItem(STORAGE_KEY_BEST_LEVEL, String(level));
        } catch (err) {
            // Ignore storage quota errors
        }
    }

    let currentLevel = 1;
    let bestLevel = loadBestLevel();
    let currentCols = 4;
    let currentRows = 4;
    let pairCount = 8;

    let deck = [];
    let flippedIndices = [];
    let mismatchIndices = [];
    let matchedIds = new Set();
    let moves = 0;
    let lockBoard = false;
    let levelFinished = false;
    let isPaused = false;
    let timeLimit = 60;
    let timeLeft = 60;
    let tickMs = 1000;
    let timerId = null;

    const gridEl = document.getElementById("memoryGrid");
    const levelBadgeEl = document.getElementById("levelBadge");
    const bestBadgeEl = document.getElementById("bestBadge");
    const timerBadgeEl = document.getElementById("timerBadge");
    const movesBadgeEl = document.getElementById("movesBadge");
    const timerFillEl = document.getElementById("timerFill");
    const levelControlsEl = document.getElementById("levelControls");
    const nextLevelBtn = document.getElementById("nextLevelBtn");
    const retryLevelBtn = document.getElementById("retryLevelBtn");
    const pauseBtn = document.getElementById("pauseBtn");
    const restartBtn = document.getElementById("restartBtn");
    const newGameBtn = document.getElementById("newGameBtn");

    function syncBestLevel() {
        if (currentLevel > bestLevel) {
            bestLevel = currentLevel;
            saveBestLevel(bestLevel);
        }
        if (bestBadgeEl) {
            bestBadgeEl.textContent = "Best: Level " + bestLevel;
        }
    }

    function getMobileLevelConfig(level) {
        if (level >= 3 && CARD_BANK.length >= 18) {
            const extra = level - 3;
            return {
                cols: 6,
                rows: 6,
                pairCount: 18,
                timeLimit: Math.max(55, 130 - extra * 10),
                tickMs: Math.max(600, 1000 - extra * 50)
            };
        }

        return {
            cols: 4,
            rows: 4,
            pairCount: 8,
            timeLimit: Math.max(20, 60 - (level - 1) * 6),
            tickMs: Math.max(520, 1000 - (level - 1) * 75)
        };
    }

    function shuffleArray(items) {
        const copy = items.slice();
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = copy[i];
            copy[i] = copy[j];
            copy[j] = tmp;
        }
        return copy;
    }

    function stopTimer() {
        if (timerId !== null) {
            clearInterval(timerId);
            timerId = null;
        }
    }

    function updateTimerUI() {
        if (timerBadgeEl) {
            const pace = tickMs < 950 ? " ⚡" : "";
            timerBadgeEl.textContent = timeLeft + " s" + pace;
            timerBadgeEl.classList.toggle("is-warning", timeLeft <= 15 && timeLeft > 7);
            timerBadgeEl.classList.toggle("is-danger", timeLeft <= 7);
        }
        if (timerFillEl) {
            const ratio = Math.max(0, Math.min(100, (timeLeft / Math.max(1, timeLimit)) * 100));
            timerFillEl.style.width = ratio + "%";
            timerFillEl.classList.toggle("is-danger", timeLeft <= 7);
        }
    }

    function startTimer() {
        stopTimer();
        updateTimerUI();
        timerId = setInterval(function () {
            if (levelFinished || isPaused) {
                return;
            }
            timeLeft -= 1;
            updateTimerUI();

            if (timeLeft <= 0) {
                timeLeft = 0;
                updateTimerUI();
                levelFinished = true;
                lockBoard = true;
                stopTimer();
                if (levelControlsEl) levelControlsEl.classList.remove("is-hidden");
                if (nextLevelBtn) nextLevelBtn.classList.add("is-hidden");
                if (retryLevelBtn) retryLevelBtn.classList.remove("is-hidden");
            }
        }, tickMs);
    }

    function updatePauseUI() {
        if (pauseBtn) {
            pauseBtn.textContent = isPaused ? "Resume" : "Pause";
        }
        if (gridEl) {
            gridEl.classList.toggle("is-paused", isPaused);
        }
    }

    function togglePause() {
        if (levelFinished) return;
        isPaused = !isPaused;
        updatePauseUI();
        if (isPaused) {
            stopTimer();
        } else {
            startTimer();
        }
    }

    function updateHud() {
        if (levelBadgeEl) {
            levelBadgeEl.textContent = "Level " + currentLevel + " • " + currentCols + "x" + currentRows;
        }
        if (movesBadgeEl) movesBadgeEl.textContent = "Moves: " + moves;
        syncBestLevel();
    }

    function applySquareGrid() {
        if (!gridEl) return;
        gridEl.dataset.cols = String(currentCols);
        gridEl.style.gridTemplateColumns = "repeat(" + currentCols + ", minmax(0, 1fr))";
        gridEl.style.gridTemplateRows = "repeat(" + currentRows + ", minmax(0, 1fr))";
    }

    function renderCardFace(btn, symbol, label) {
        btn.innerHTML = "";
        const sym = document.createElement("span");
        sym.className = "mem-symbol";
        sym.textContent = symbol;
        btn.appendChild(sym);

        const txt = document.createElement("span");
        txt.className = "mem-label";
        txt.textContent = label;
        btn.appendChild(txt);
    }

    function renderGrid() {
        if (!gridEl) return;
        gridEl.innerHTML = "";
        applySquareGrid();

        deck.forEach(function (card, idx) {
            const isFlipped = flippedIndices.includes(idx);
            const isMatched = matchedIds.has(card.pairId);
            const isMismatch = mismatchIndices.includes(idx);

            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "mem-card";
            btn.disabled = isPaused;
            if (isMatched) btn.classList.add("is-matched");
            else if (isMismatch) btn.classList.add("is-mismatch");
            else if (isFlipped) btn.classList.add("is-flipped");

            if (isPaused) {
                renderCardFace(btn, "⏸️", "");
            } else if (isFlipped || isMatched || isMismatch) {
                renderCardFace(btn, card.symbol, card.name);
            } else {
                renderCardFace(btn, "❄️", "?");
            }

            btn.addEventListener("click", function () {
                if (isPaused || lockBoard || levelFinished || isFlipped || isMatched) return;

                flippedIndices.push(idx);
                renderGrid();

                if (flippedIndices.length === 2) {
                    moves += 1;
                    updateHud();

                    const firstIdx = flippedIndices[0];
                    const secondIdx = flippedIndices[1];
                    const first = deck[firstIdx];
                    const second = deck[secondIdx];

                    if (first.pairId === second.pairId) {
                        matchedIds.add(first.pairId);
                        flippedIndices = [];
                        renderGrid();

                        if (matchedIds.size === pairCount) {
                            levelFinished = true;
                            stopTimer();
                            if (levelControlsEl) levelControlsEl.classList.remove("is-hidden");
                            if (nextLevelBtn) nextLevelBtn.classList.remove("is-hidden");
                            if (retryLevelBtn) retryLevelBtn.classList.add("is-hidden");
                        }
                    } else {
                        lockBoard = true;
                        mismatchIndices = [firstIdx, secondIdx];
                        renderGrid();
                        setTimeout(function () {
                            flippedIndices = [];
                            mismatchIndices = [];
                            lockBoard = false;
                            renderGrid();
                        }, 650);
                    }
                }
            });

            gridEl.appendChild(btn);
        });
    }

    function setupLevel() {
        const cfg = getMobileLevelConfig(currentLevel);
        currentCols = cfg.cols;
        currentRows = cfg.rows;
        pairCount = cfg.pairCount;

        const chosen = shuffleArray(CARD_BANK).slice(0, pairCount);
        const cards = [];

        chosen.forEach(function (entry) {
            cards.push({ pairId: entry.id, name: entry.name, symbol: entry.symbol });
            cards.push({ pairId: entry.id, name: entry.name, symbol: entry.symbol });
        });

        deck = shuffleArray(cards);
        flippedIndices = [];
        mismatchIndices = [];
        matchedIds = new Set();
        moves = 0;
        lockBoard = false;
        levelFinished = false;
        isPaused = false;
        timeLimit = cfg.timeLimit;
        timeLeft = cfg.timeLimit;
        tickMs = cfg.tickMs;

        if (levelControlsEl) levelControlsEl.classList.add("is-hidden");

        updatePauseUI();
        updateHud();
        renderGrid();
        startTimer();
    }

    if (pauseBtn) pauseBtn.addEventListener("click", togglePause);
    if (restartBtn) restartBtn.addEventListener("click", setupLevel);
    if (newGameBtn) {
        newGameBtn.addEventListener("click", function () {
            currentLevel = 1;
            setupLevel();
        });
    }
    if (retryLevelBtn) retryLevelBtn.addEventListener("click", setupLevel);
    if (nextLevelBtn) {
        nextLevelBtn.addEventListener("click", function () {
            currentLevel += 1;
            setupLevel();
        });
    }

    setupLevel();
});

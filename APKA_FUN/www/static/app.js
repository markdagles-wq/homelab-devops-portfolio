document.addEventListener("DOMContentLoaded", function () {
    const BEST_STORAGE_KEY = "undersea_bubble_hunt_best_v2";
    const MAX_STORED_SCORE = 99999999;
    const GOLD_DURATION_SECONDS = 60;

    const localCanvas = document.getElementById("bubbleHuntCanvas");
    const backdropCanvas = document.getElementById("backdropCanvas");
    const scoreEl = document.getElementById("huntScore");
    const bestScoreEl = document.getElementById("bestScore");
    const waveLevelEl = document.getElementById("waveLevel");
    const comboBadgeEl = document.getElementById("comboBadge");
    const shieldBadgeEl = document.getElementById("shieldBadge");
    const resetHuntBtn = document.getElementById("resetHuntBtn");

    const goldHudBar = document.getElementById("goldHudBar");
    const goldTimerEl = document.getElementById("goldTimerValue");
    const hudScoreEl = document.getElementById("hudScoreValue");
    const hudComboEl = document.getElementById("hudComboValue");
    const endGoldModeBtn = document.getElementById("endGoldModeBtn");

    if (!localCanvas) return;

    const localCtx = localCanvas.getContext("2d");
    const backdropCtx = backdropCanvas ? backdropCanvas.getContext("2d") : null;

    let score = 0;
    let bestScore = loadBestScore();
    let wave = 1;
    let comboCount = 0;
    let comboDecayTimer = 0;
    let shieldTimer = 0;

    let shakeTimer = 0;
    let urchinCooldown = 0;
    let sharkCooldown = 0;
    let popups = [];
    let items = [];
    let urchins = [];
    let goldenFish = null;
    let goldenSpawnTimer = 340;

    let goldModeActive = false;
    let goldTimeRemaining = GOLD_DURATION_SECONDS;
    let goldCountdownInterval = null;

    let sandCrab = null;
    let crabSpawnTimer = 110;

    const fish = {
        x: 110,
        y: 210,
        r: 17,
        speed: 4.4,
        targetX: 110,
        targetY: 210,
        angle: 0
    };

    const patrolShark = {
        x: -80,
        y: 190,
        r: 23,
        vx: 2.2,
        dir: 1,
        wobble: 0
    };

    function loadBestScore() {
        try {
            const saved = localStorage.getItem(BEST_STORAGE_KEY);
            if (!saved || !/^\d+$/.test(saved)) return 0;
            const parsed = Number(saved);
            if (!Number.isSafeInteger(parsed) || parsed < 0) return 0;
            return Math.min(parsed, MAX_STORED_SCORE);
        } catch (_err) {
            return 0;
        }
    }

    function saveBestScore(value) {
        try {
            const safeVal = Math.max(0, Math.min(MAX_STORED_SCORE, Math.floor(Number(value) || 0)));
            localStorage.setItem(BEST_STORAGE_KEY, String(safeVal));
        } catch (_err) {
            // ignore
        }
    }

    function getComboMultiplier() {
        if (comboCount >= 12) return 3;
        if (comboCount >= 6) return 2;
        if (comboCount >= 3) return 1.5;
        return 1;
    }

    function updateWave() {
        wave = Math.max(1, Math.floor(score / 35) + 1);
    }

    function syncHud() {
        updateWave();
        if (score > bestScore) {
            bestScore = score;
            saveBestScore(bestScore);
        }
        const mult = getComboMultiplier();
        const multLabel = "x" + (Number.isInteger(mult) ? String(mult) : mult.toFixed(1));

        if (scoreEl) scoreEl.textContent = String(score);
        if (bestScoreEl) bestScoreEl.textContent = String(bestScore);
        if (hudScoreEl) hudScoreEl.textContent = String(score);
        if (waveLevelEl) waveLevelEl.textContent = String(wave);
        if (comboBadgeEl) comboBadgeEl.textContent = "Combo " + multLabel;
        if (hudComboEl) hudComboEl.textContent = multLabel;
        if (shieldBadgeEl) {
            if (shieldTimer > 0) {
                shieldBadgeEl.classList.remove("is-hidden");
                shieldBadgeEl.textContent = "Shield " + Math.ceil(shieldTimer / 60) + "s";
            } else {
                shieldBadgeEl.classList.add("is-hidden");
            }
        }
    }

    function getActiveCanvas() {
        return goldModeActive && backdropCanvas ? backdropCanvas : localCanvas;
    }

    function getActiveContext() {
        return goldModeActive && backdropCtx ? backdropCtx : localCtx;
    }

    function resizeBackdropCanvas() {
        if (!backdropCanvas) return;
        backdropCanvas.width = Math.max(320, window.innerWidth);
        backdropCanvas.height = Math.max(240, window.innerHeight);
    }

    window.addEventListener("resize", function () {
        if (goldModeActive) {
            resizeBackdropCanvas();
            clampEntitiesToBounds(backdropCanvas.width, backdropCanvas.height);
        }
    });

    function clampEntitiesToBounds(width, height) {
        fish.x = Math.max(26, Math.min(width - 26, fish.x));
        fish.y = Math.max(26, Math.min(height - 46, fish.y));
        fish.targetX = Math.max(26, Math.min(width - 26, fish.targetX));
        fish.targetY = Math.max(26, Math.min(height - 46, fish.targetY));
        patrolShark.y = Math.max(60, Math.min(height - 95, patrolShark.y));
        urchins.forEach(function (u) {
            u.x = Math.max(20, Math.min(width - 20, u.x));
            u.y = Math.max(20, Math.min(height - 45, u.y));
        });
    }

    function randomRange(min, max) {
        return min + Math.random() * (max - min);
    }

    function addPopup(x, y, text, color) {
        popups.push({
            x: x,
            y: y,
            text: text,
            color: color,
            life: 40
        });
    }

    function getWaveSpeedScale() {
        return 1 + Math.min(0.65, (wave - 1) * 0.08);
    }

    function createLootItem(forcedKind, width, height) {
        let kind = forcedKind;
        if (!kind) {
            const roll = Math.random();
            if (goldModeActive) {
                if (roll < 0.30) kind = "bubble";
                else if (roll < 0.54) kind = "fake_bubble";
                else if (roll < 0.74) kind = "kelp";
                else if (roll < 0.88) kind = "treasure";
                else if (roll < 0.96) kind = "star";
                else kind = "shield";
            } else {
                if (roll < 0.38) kind = "bubble";
                else if (roll < 0.62) kind = "kelp";
                else if (roll < 0.82) kind = "treasure";
                else if (roll < 0.94) kind = "star";
                else kind = "shield";
            }
        }

        const fallsDown = kind === "kelp" || kind === "star" || kind === "shield";
        const speedMult = (goldModeActive ? 1.5 : 1.0) * getWaveSpeedScale();
        const isFake = kind === "fake_bubble";

        return {
            kind: kind,
            x: randomRange(42, Math.max(80, width - 42)),
            y: fallsDown ? -24 : height + randomRange(10, 60),
            r: kind === "treasure" || kind === "shield" ? 14 : (isFake ? randomRange(10, 15) : 12),
            vy: (fallsDown ? randomRange(1.25, 1.9) : randomRange(1.35, 2.15)) * speedMult * (isFake ? 1.25 : 1.0),
            wobblePhase: randomRange(0, Math.PI * 2)
        };
    }

    function createUrchin(width, height) {
        const speedMult = (goldModeActive ? 1.45 : 1.0) * getWaveSpeedScale();
        const vxBase = randomRange(-1.3, 1.3) || 1.0;
        const vyBase = randomRange(-1.1, 1.1) || -0.9;
        return {
            x: randomRange(Math.min(180, width * 0.35), Math.max(220, width - 70)),
            y: randomRange(45, Math.max(90, height - 70)),
            r: 13,
            vx: vxBase * speedMult,
            vy: vyBase * speedMult
        };
    }

    function spawnGoldenFish(width, height) {
        const fromLeft = Math.random() < 0.5;
        goldenFish = {
            x: fromLeft ? -45 : width + 45,
            y: randomRange(60, Math.max(120, height - 90)),
            r: 18,
            vx: (fromLeft ? 3.0 : -3.0) * getWaveSpeedScale(),
            dir: fromLeft ? 1 : -1,
            phase: randomRange(0, Math.PI * 2)
        };
    }

    function spawnSandCrab(width, height) {
        const startX = randomRange(70, Math.max(140, width - 70));
        sandCrab = {
            state: "emerging",
            x: startX,
            y: height + 16,
            groundY: height - 28,
            r: 20,
            vx: 0,
            vy: -0.95,
            timer: 32,
            legPhase: 0
        };
    }

    function populateEntitiesForMode() {
        const activeCanvas = getActiveCanvas();
        const w = activeCanvas.width;
        const h = activeCanvas.height;

        const lootCount = goldModeActive ? 20 : 7;
        const urchinCount = goldModeActive ? 5 : Math.min(5, 2 + Math.floor(wave / 2));

        items = [];
        for (let i = 0; i < lootCount; i++) {
            const item = createLootItem(null, w, h);
            item.y = randomRange(40, Math.max(80, h - 60));
            items.push(item);
        }

        urchins = [];
        for (let u = 0; u < urchinCount; u++) {
            urchins.push(createUrchin(w, h));
        }

        patrolShark.vx = (goldModeActive ? 3.4 : 2.15) * getWaveSpeedScale();
        fish.speed = goldModeActive ? 6.0 : 4.5;
        fish.x = Math.min(140, w * 0.2);
        fish.y = h * 0.5;
        fish.targetX = fish.x;
        fish.targetY = fish.y;
        fish.angle = 0;
    }

    function startGoldMode() {
        if (goldModeActive) return;
        goldModeActive = true;
        goldenFish = null;
        sandCrab = null;
        crabSpawnTimer = 65;
        goldTimeRemaining = GOLD_DURATION_SECONDS;
        if (goldTimerEl) goldTimerEl.textContent = String(goldTimeRemaining);

        if (backdropCanvas) {
            resizeBackdropCanvas();
            backdropCanvas.classList.remove("is-hidden");
        }
        if (goldHudBar) {
            goldHudBar.classList.remove("is-hidden");
        }

        populateEntitiesForMode();
        syncHud();

        if (goldCountdownInterval) {
            clearInterval(goldCountdownInterval);
        }
        goldCountdownInterval = setInterval(function () {
            goldTimeRemaining -= 1;
            if (goldTimerEl) {
                goldTimerEl.textContent = String(Math.max(0, goldTimeRemaining));
            }
            if (goldTimeRemaining <= 0) {
                stopGoldMode();
            }
        }, 1000);
    }

    function stopGoldMode() {
        if (!goldModeActive) return;
        goldModeActive = false;
        sandCrab = null;
        crabSpawnTimer = 150;
        goldenSpawnTimer = 420;

        if (goldCountdownInterval) {
            clearInterval(goldCountdownInterval);
            goldCountdownInterval = null;
        }
        if (goldHudBar) {
            goldHudBar.classList.add("is-hidden");
        }
        if (backdropCanvas) {
            backdropCanvas.classList.add("is-hidden");
        }

        populateEntitiesForMode();
        syncHud();
    }

    function resetGame() {
        stopGoldMode();
        score = 0;
        wave = 1;
        comboCount = 0;
        comboDecayTimer = 0;
        shieldTimer = 0;
        shakeTimer = 0;
        urchinCooldown = 0;
        sharkCooldown = 0;
        popups = [];
        goldenFish = null;
        goldenSpawnTimer = 320;
        sandCrab = null;
        crabSpawnTimer = 115;

        patrolShark.x = -80;
        patrolShark.y = randomRange(65, localCanvas.height - 85);
        patrolShark.dir = 1;
        patrolShark.wobble = 0;

        populateEntitiesForMode();
        syncHud();
    }

    function setTargetFromClientCoords(clientX, clientY, targetCanvas) {
        const rect = targetCanvas.getBoundingClientRect();
        const scaleX = targetCanvas.width / Math.max(1, rect.width);
        const scaleY = targetCanvas.height / Math.max(1, rect.height);
        fish.targetX = Math.max(24, Math.min(targetCanvas.width - 24, (clientX - rect.left) * scaleX));
        fish.targetY = Math.max(24, Math.min(targetCanvas.height - 42, (clientY - rect.top) * scaleY));
    }

    function bindPointerControls(targetCanvas) {
        if (!targetCanvas) return;
        targetCanvas.addEventListener("pointerdown", function (evt) {
            const pt = evt.touches && evt.touches.length ? evt.touches[0] : evt;
            setTargetFromClientCoords(pt.clientX, pt.clientY, targetCanvas);
        });
        targetCanvas.addEventListener("pointermove", function (evt) {
            if (evt.buttons === 1) {
                const pt = evt.touches && evt.touches.length ? evt.touches[0] : evt;
                setTargetFromClientCoords(pt.clientX, pt.clientY, targetCanvas);
            }
        });
    }

    bindPointerControls(localCanvas);
    bindPointerControls(backdropCanvas);

    if (resetHuntBtn) {
        resetHuntBtn.addEventListener("click", resetGame);
    }
    if (endGoldModeBtn) {
        endGoldModeBtn.addEventListener("click", stopGoldMode);
    }

    function pointsForKind(kind) {
        const modeMult = goldModeActive ? 2 : 1;
        const comboMult = getComboMultiplier();
        let base = 1;
        if (kind === "star") base = 5;
        else if (kind === "treasure") base = 3;
        else if (kind === "kelp") base = 2;
        return Math.max(1, Math.round(base * modeMult * comboMult));
    }

    function updateSandCrab(w, h) {
        // Krab vylézá z písku často ve zlatém režimu i občas v běžném režimu
        if (!sandCrab) {
            crabSpawnTimer -= 1;
            if (crabSpawnTimer <= 0) {
                spawnSandCrab(w, h);
                crabSpawnTimer = goldModeActive
                    ? Math.floor(randomRange(100, 185))
                    : Math.floor(randomRange(220, 360));
            }
            return;
        }

        const speedBoost = goldModeActive ? 1.35 : 1.0;
        sandCrab.legPhase += 0.28 * speedBoost;

        if (sandCrab.state === "emerging") {
            sandCrab.y += sandCrab.vy * speedBoost;
            if (sandCrab.y <= sandCrab.groundY) {
                sandCrab.y = sandCrab.groundY;
                sandCrab.state = "stalking";
                sandCrab.timer = goldModeActive ? 55 : 70;
            }
        } else if (sandCrab.state === "stalking") {
            const dx = fish.x - sandCrab.x;
            sandCrab.x += Math.sign(dx) * Math.min(3.8 * speedBoost, Math.abs(dx));
            sandCrab.timer -= 1;
            if (sandCrab.timer <= 0) {
                sandCrab.state = "lunging";
                const angle = Math.atan2(fish.y - sandCrab.y, fish.x - sandCrab.x);
                const lungeSpeed = 6.8 * speedBoost;
                sandCrab.vx = Math.cos(angle) * lungeSpeed;
                sandCrab.vy = Math.min(-4.2, Math.sin(angle) * lungeSpeed);
                sandCrab.timer = 55;
            }
        } else if (sandCrab.state === "lunging") {
            sandCrab.x += sandCrab.vx;
            sandCrab.y += sandCrab.vy;
            sandCrab.vy += 0.12;
            sandCrab.timer -= 1;
            if (sandCrab.timer <= 0 || sandCrab.y >= sandCrab.groundY) {
                sandCrab.state = "retreating";
            }
        } else if (sandCrab.state === "retreating") {
            sandCrab.y += 1.6;
            if (sandCrab.y > h + 24) {
                sandCrab = null;
                return;
            }
        }

        const crabDist = Math.hypot(fish.x - sandCrab.x, fish.y - sandCrab.y);
        if (crabDist <= fish.r + sandCrab.r) {
            if (shieldTimer > 0) {
                shieldTimer = 0;
                sandCrab = null;
                shakeTimer = 10;
                addPopup(fish.x, fish.y - 16, "SHIELD!", "#00f5d4");
                syncHud();
                return;
            }
            score = 0;
            comboCount = 0;
            shakeTimer = 22;
            stopGoldMode();
            syncHud();
            addPopup(fish.x, fish.y - 16, "CRAB! 0!", "#ff4d6d");
        }
    }

    function stepGame() {
        const activeCanvas = getActiveCanvas();
        const w = activeCanvas.width;
        const h = activeCanvas.height;

        if (shakeTimer > 0) shakeTimer -= 1;
        if (urchinCooldown > 0) urchinCooldown -= 1;
        if (sharkCooldown > 0) sharkCooldown -= 1;
        if (shieldTimer > 0) {
            shieldTimer -= 1;
            if (shieldTimer % 20 === 0) syncHud();
        }
        if (comboDecayTimer > 0) {
            comboDecayTimer -= 1;
            if (comboDecayTimer === 0 && comboCount > 0) {
                comboCount = 0;
                syncHud();
            }
        }

        const dx = fish.targetX - fish.x;
        const dy = fish.targetY - fish.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 2) {
            fish.angle = Math.atan2(dy, dx);
            const step = Math.min(fish.speed, dist);
            fish.x += (dx / dist) * step;
            fish.y += (dy / dist) * step;
        }

        patrolShark.wobble += goldModeActive ? 0.055 : 0.04;
        patrolShark.x += patrolShark.vx * patrolShark.dir;
        const sharkY = patrolShark.y + Math.sin(patrolShark.wobble) * 20;

        if (patrolShark.dir === 1 && patrolShark.x > w + 85) {
            patrolShark.dir = -1;
            patrolShark.x = w + 75;
            patrolShark.y = randomRange(60, Math.max(100, h - 90));
        } else if (patrolShark.dir === -1 && patrolShark.x < -85) {
            patrolShark.dir = 1;
            patrolShark.x = -75;
            patrolShark.y = randomRange(60, Math.max(100, h - 90));
        }

        const sharkDist = Math.hypot(fish.x - patrolShark.x, fish.y - sharkY);
        if (sharkDist <= fish.r + patrolShark.r && sharkCooldown === 0) {
            if (shieldTimer > 0) {
                shieldTimer = 0;
                sharkCooldown = 45;
                shakeTimer = 10;
                addPopup(fish.x, fish.y - 16, "SHIELD!", "#00f5d4");
                syncHud();
            } else {
                score = 0;
                comboCount = 0;
                sharkCooldown = 42;
                shakeTimer = 18;
                syncHud();
                addPopup(fish.x, fish.y - 16, "0!", "#ffbe0b");

                fish.x = Math.min(110, w * 0.2);
                fish.y = randomRange(55, Math.max(95, h - 75));
                fish.targetX = fish.x;
                fish.targetY = fish.y;
            }
        }

        updateSandCrab(w, h);
        if (!goldModeActive && localCanvas !== activeCanvas) {
            return;
        }

        if (!goldModeActive) {
            if (!goldenFish) {
                goldenSpawnTimer -= 1;
                if (goldenSpawnTimer <= 0) {
                    spawnGoldenFish(w, h);
                    goldenSpawnTimer = 460;
                }
            } else {
                goldenFish.phase += 0.07;
                goldenFish.x += goldenFish.vx;
                const gY = goldenFish.y + Math.sin(goldenFish.phase) * 16;

                if ((goldenFish.dir === 1 && goldenFish.x > w + 60) || (goldenFish.dir === -1 && goldenFish.x < -60)) {
                    goldenFish = null;
                } else if (Math.hypot(fish.x - goldenFish.x, fish.y - gY) <= fish.r + goldenFish.r + 4) {
                    score = Math.min(MAX_STORED_SCORE, score + 10);
                    comboCount += 2;
                    comboDecayTimer = 260;
                    syncHud();
                    addPopup(goldenFish.x, gY - 12, "+10", "#ffd166");
                    startGoldMode();
                    return;
                }
            }
        }

        for (let i = 0; i < items.length; i++) {
            const it = items[i];
            const fallsDown = it.kind === "kelp" || it.kind === "star" || it.kind === "shield";
            it.y += fallsDown ? it.vy : -it.vy;
            it.wobblePhase += 0.06;
            it.x += Math.sin(it.wobblePhase) * (goldModeActive ? 1.25 : 0.75);

            const outOfBounds = fallsDown ? (it.y > h + 28) : (it.y < -28);
            if (outOfBounds) {
                items[i] = createLootItem(null, w, h);
                continue;
            }

            const hitDist = Math.hypot(fish.x - it.x, fish.y - it.y);
            if (hitDist <= fish.r + it.r + 4) {
                if (it.kind === "fake_bubble") {
                    addPopup(it.x, it.y, "POP!", "#caf0f8");
                } else if (it.kind === "shield") {
                    shieldTimer = 420; // 7 sekund ochrany
                    comboCount += 1;
                    comboDecayTimer = 240;
                    syncHud();
                    addPopup(it.x, it.y, "SHIELD!", "#00f5d4");
                } else {
                    comboCount += 1;
                    comboDecayTimer = 240;
                    const pts = pointsForKind(it.kind);
                    score = Math.min(MAX_STORED_SCORE, score + pts);
                    syncHud();
                    addPopup(it.x, it.y, "+" + pts, "#06d6a0");
                }
                items[i] = createLootItem(null, w, h);
            }
        }

        urchins.forEach(function (u) {
            u.x += u.vx;
            u.y += u.vy;

            if (u.x - u.r < 12 || u.x + u.r > w - 12) u.vx *= -1;
            if (u.y - u.r < 12 || u.y + u.r > h - 38) u.vy *= -1;

            const uDist = Math.hypot(fish.x - u.x, fish.y - u.y);
            if (uDist <= fish.r + u.r && urchinCooldown === 0) {
                if (shieldTimer > 0) {
                    shieldTimer = 0;
                    urchinCooldown = 30;
                    shakeTimer = 8;
                    addPopup(fish.x, fish.y - 14, "SHIELD!", "#00f5d4");
                    syncHud();
                } else {
                    score = Math.max(0, score - 2);
                    comboCount = 0;
                    urchinCooldown = 26;
                    shakeTimer = 12;
                    syncHud();
                    addPopup(fish.x, fish.y - 14, "-2", "#ff4d6d");
                }

                const pushAngle = Math.atan2(fish.y - u.y, fish.x - u.x);
                fish.x = Math.max(24, Math.min(w - 24, fish.x + Math.cos(pushAngle) * 26));
                fish.y = Math.max(24, Math.min(h - 42, fish.y + Math.sin(pushAngle) * 26));
                fish.targetX = fish.x;
                fish.targetY = fish.y;
            }
        });

        for (let p = popups.length - 1; p >= 0; p--) {
            popups[p].y -= 0.8;
            popups[p].life -= 1;
            if (popups[p].life <= 0) {
                popups.splice(p, 1);
            }
        }
    }

    function drawSandCrab(ctx) {
        if (!sandCrab) return;
        ctx.save();
        ctx.translate(sandCrab.x, sandCrab.y);

        ctx.strokeStyle = "#092338";
        ctx.lineWidth = 3;
        const wiggle = Math.sin(sandCrab.legPhase) * 3;
        [-16, -8, 8, 16].forEach(function (lx, idx) {
            ctx.beginPath();
            ctx.moveTo(lx * 0.7, 4);
            ctx.lineTo(lx, 13 + (idx % 2 === 0 ? wiggle : -wiggle));
            ctx.stroke();
        });

        ctx.fillStyle = "#ff5400";
        ctx.beginPath();
        ctx.arc(-19, -6, 6.5, 0, Math.PI * 2);
        ctx.arc(19, -6, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ff6d00";
        ctx.beginPath();
        ctx.ellipse(0, 0, 19, 13, 0, Math.PI, Math.PI * 2);
        ctx.lineTo(19, 6);
        ctx.lineTo(-19, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(-6, -11, 3.8, 0, Math.PI * 2);
        ctx.arc(6, -11, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#092338";
        ctx.beginPath();
        ctx.arc(-6, -11, 1.7, 0, Math.PI * 2);
        ctx.arc(6, -11, 1.7, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    function drawLootAndCreatures(ctx, w, h) {
        ctx.fillStyle = goldModeActive ? "#ffe066" : "#ffd166";
        ctx.fillRect(0, h - 24, w, 24);
        ctx.strokeStyle = "#092338";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, h - 24);
        ctx.lineTo(w, h - 24);
        ctx.stroke();

        ctx.save();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(fish.targetX, fish.targetY, 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        items.forEach(function (it) {
            ctx.save();
            ctx.translate(it.x, it.y);
            ctx.strokeStyle = "#092338";
            ctx.lineWidth = 2.5;

            if (it.kind === "treasure") {
                ctx.fillStyle = "#ffbe0b";
                ctx.beginPath();
                ctx.roundRect(-13, -10, 26, 20, 6);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = "#06d6a0";
                ctx.beginPath();
                ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
                ctx.fill();
            } else if (it.kind === "shield") {
                ctx.fillStyle = "#00f5d4";
                ctx.beginPath();
                ctx.arc(0, 0, 13, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = "#092338";
                ctx.font = "900 12px Trebuchet MS, sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText("S", 0, 1);
            } else if (it.kind === "kelp") {
                ctx.fillStyle = goldModeActive ? "#00f5d4" : "#2ec4b6";
                ctx.beginPath();
                ctx.roundRect(-5.5, -14, 11, 28, 5);
                ctx.fill();
                ctx.stroke();
            } else if (it.kind === "star") {
                ctx.fillStyle = "#ffe066";
                ctx.beginPath();
                for (let k = 0; k < 5; k++) {
                    const outerA = (k * 2 * Math.PI) / 5 - Math.PI / 2;
                    const innerA = outerA + Math.PI / 5;
                    const ox = Math.cos(outerA) * 14;
                    const oy = Math.sin(outerA) * 14;
                    const ix = Math.cos(innerA) * 6.5;
                    const iy = Math.sin(innerA) * 6.5;
                    if (k === 0) ctx.moveTo(ox, oy);
                    else ctx.lineTo(ox, oy);
                    ctx.lineTo(ix, iy);
                }
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            } else if (it.kind === "fake_bubble") {
                ctx.fillStyle = "rgba(144, 224, 239, 0.35)";
                ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
                ctx.setLineDash([3, 3]);
                ctx.beginPath();
                ctx.arc(0, 0, it.r, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            } else {
                ctx.fillStyle = goldModeActive ? "rgba(255, 243, 176, 0.78)" : "rgba(255, 255, 255, 0.58)";
                ctx.strokeStyle = "#ffffff";
                ctx.beginPath();
                ctx.arc(0, 0, it.r, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }
            ctx.restore();
        });

        if (goldenFish && !goldModeActive) {
            const gY = goldenFish.y + Math.sin(goldenFish.phase) * 16;
            ctx.save();
            ctx.translate(goldenFish.x, gY);
            ctx.scale(goldenFish.dir, 1);

            ctx.fillStyle = "#ffe066";
            ctx.strokeStyle = "#092338";
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(-12, 0);
            ctx.lineTo(-25, -11);
            ctx.lineTo(-25, 11);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "#ffbe0b";
            ctx.beginPath();
            ctx.ellipse(0, 0, 18, 13, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(7, -3.5, 3.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#092338";
            ctx.beginPath();
            ctx.arc(8, -3.5, 1.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        urchins.forEach(function (u) {
            ctx.save();
            ctx.translate(u.x, u.y);
            ctx.strokeStyle = "#092338";
            ctx.lineWidth = 2.5;
            for (let s = 0; s < 8; s++) {
                const a = (s * Math.PI) / 4;
                ctx.beginPath();
                ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
                ctx.lineTo(Math.cos(a) * 19, Math.sin(a) * 19);
                ctx.stroke();
            }
            ctx.fillStyle = "#9b5de5";
            ctx.beginPath();
            ctx.arc(0, 0, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        });

        drawSandCrab(ctx);

        const sharkY = patrolShark.y + Math.sin(patrolShark.wobble) * 20;
        ctx.save();
        ctx.translate(patrolShark.x, sharkY);
        ctx.scale(patrolShark.dir, 1);

        ctx.fillStyle = "#4a6fa5";
        ctx.strokeStyle = "#092338";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-24, 0);
        ctx.lineTo(-40, -14);
        ctx.lineTo(-40, 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(-4, -14);
        ctx.lineTo(4, -26);
        ctx.lineTo(12, -14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#4a6fa5";
        ctx.beginPath();
        ctx.ellipse(0, 0, 29, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(15, -4, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#092338";
        ctx.beginPath();
        ctx.arc(16, -4, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.translate(fish.x, fish.y);
        ctx.rotate(fish.angle);

        ctx.fillStyle = goldModeActive ? "#ffe066" : "#ffbe0b";
        ctx.strokeStyle = "#092338";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-11, 0);
        ctx.lineTo(-23, -10);
        ctx.lineTo(-23, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = goldModeActive ? "#ffbe0b" : "#ff4d6d";
        ctx.beginPath();
        ctx.ellipse(0, 0, 16, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(6.5, -3.5, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#092338";
        ctx.beginPath();
        ctx.arc(7.5, -3.5, 1.7, 0, Math.PI * 2);
        ctx.fill();

        if (shieldTimer > 0) {
            ctx.strokeStyle = "#00f5d4";
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, 25, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.restore();

        popups.forEach(function (pop) {
            ctx.save();
            ctx.font = "900 16px Trebuchet MS, sans-serif";
            ctx.textAlign = "center";
            ctx.lineWidth = 3;
            ctx.strokeStyle = "#092338";
            ctx.strokeText(pop.text, pop.x, pop.y);
            ctx.fillStyle = pop.color;
            ctx.fillText(pop.text, pop.x, pop.y);
            ctx.restore();
        });
    }

    function drawGame() {
        const activeCanvas = getActiveCanvas();
        const ctx = getActiveContext();
        if (!ctx) return;

        const w = activeCanvas.width;
        const h = activeCanvas.height;

        ctx.save();
        ctx.clearRect(0, 0, w, h);

        if (goldModeActive) {
            ctx.fillStyle = "rgba(255, 190, 11, 0.16)";
            ctx.fillRect(0, 0, w, h);
        }

        if (shakeTimer > 0) {
            ctx.translate(randomRange(-3, 3), randomRange(-3, 3));
        }

        drawLootAndCreatures(ctx, w, h);
        ctx.restore();
    }

    function loop() {
        stepGame();
        drawGame();
        requestAnimationFrame(loop);
    }

    resetGame();
    loop();
});

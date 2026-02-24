// ---------------------------------------------------------
// 1. GAME CONSTANTS & ASSETS
// ---------------------------------------------------------

const SYMBOLS = {
    0: { name: 'CHIP', img: 'output/symbols/chip_black.png' },
    1: { name: 'CHERRY', img: 'output/symbols/cherries_crystal.png' },
    2: { name: 'BELL', img: 'output/symbols/bell_gold.png' },
    3: { name: 'SEVEN', img: 'output/symbols/seven_neon_red.png' },
    4: { name: 'DIAMOND', img: 'output/symbols/diamond.png' } // Scatter
};

// Mirroring the High Volatility Python Strips
// Format: creating flat arrays of IDs based on weights
const buildStrip = (weights) => {
    let strip = [];
    weights.forEach(w => {
        for (let i = 0; i < w.count; i++) strip.push(w.id);
    });
    // Fisher-Yates shuffle
    for (let i = strip.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [strip[i], strip[j]] = [strip[j], strip[i]];
    }
    return strip;
};

// Reel configs matching python (Chip, Cherry, Bell, Seven, Diamond)
const REEL_STRIPS = [
    buildStrip([{ id: 0, count: 20 }, { id: 1, count: 15 }, { id: 2, count: 10 }, { id: 3, count: 3 }, { id: 4, count: 2 }]), // Reel 1
    buildStrip([{ id: 0, count: 22 }, { id: 1, count: 18 }, { id: 2, count: 11 }, { id: 3, count: 3 }, { id: 4, count: 1 }]), // Reel 2
    buildStrip([{ id: 0, count: 25 }, { id: 1, count: 20 }, { id: 2, count: 10 }, { id: 3, count: 3 }, { id: 4, count: 2 }]), // Reel 3
    buildStrip([{ id: 0, count: 22 }, { id: 1, count: 18 }, { id: 2, count: 11 }, { id: 3, count: 3 }, { id: 4, count: 1 }]), // Reel 4
    buildStrip([{ id: 0, count: 25 }, { id: 1, count: 20 }, { id: 2, count: 10 }, { id: 3, count: 3 }, { id: 4, count: 2 }])  // Reel 5
];

const PAYLINES = [
    [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], // Horizontals
    [0, 1, 2, 1, 0], [2, 1, 0, 1, 2], // Vs
    [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], // Ms & Ws
    [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], // Steps
    [1, 2, 1, 0, 1]                   // Zig-zag
];

// Returns Multipliers
function getPayout(id, count) {
    if (id === 0) return count === 5 ? 50 : count === 4 ? 20 : count === 3 ? 5 : 0;
    if (id === 1) return count === 5 ? 50 : count === 4 ? 20 : count === 3 ? 5 : 0;
    if (id === 2) return count === 5 ? 200 : count === 4 ? 50 : count === 3 ? 10 : 0;
    if (id === 3) return count === 5 ? 1000 : count === 4 ? 200 : count === 3 ? 50 : 0;
    return 0; // Diamond scatter evaluated separately
}

// ---------------------------------------------------------
// 2. STATE & UI ELEMENTS
// ---------------------------------------------------------

let balance = 1000;
let currentBet = 10;
let isSpinning = false;
let autoSpinInterval = null;

// DOM Elements
const gridContainer = document.getElementById('reels-grid');
const balanceEl = document.getElementById('balance');
const betEl = document.getElementById('current-bet');
const winEl = document.getElementById('win-amount');
const spinBtn = document.getElementById('btn-spin');
const btnUp = document.getElementById('btn-bet-up');
const btnDown = document.getElementById('btn-bet-down');
const btnMax = document.getElementById('btn-max-bet');
const btnTurbo = document.getElementById('btn-turbo');
const turboStatusEl = document.getElementById('turbo-status');
const btnAuto = document.getElementById('btn-auto');
const autoCountEl = document.getElementById('auto-count');
const bonusOverlay = document.getElementById('bonus-overlay');

// We need an array to hold the DOM references to our 15 cells [row][col]
let uiMatrix = [[], [], []];

// ---------------------------------------------------------
// 3. INITIALIZATION
// ---------------------------------------------------------

function initGrid() {
    gridContainer.innerHTML = '';

    // Create 15 cells (3 rows x 5 columns is linear in CSS Grid)
    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 5; c++) {
            let cell = document.createElement('div');
            cell.className = 'symbol-cell';

            let img = document.createElement('img');
            // Random initial symbol from reel strip
            let startId = REEL_STRIPS[c][Math.floor(Math.random() * REEL_STRIPS[c].length)];
            img.src = SYMBOLS[startId].img;
            img.dataset.id = startId;

            cell.appendChild(img);
            gridContainer.appendChild(cell);

            uiMatrix[r][c] = img; // store reference
        }
    }
    applyIdleAnimations();
}

// ---------------------------------------------------------
// 4. ENGINE LOGIC (RNG & EVALUATION)
// ---------------------------------------------------------

function calculateSpinMatrix() {
    let matrix = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]];

    for (let c = 0; c < 5; c++) {
        let strip = REEL_STRIPS[c];
        // Secure RNG equivalent in browser: Math.random is okay for UI, 
        // normally we would fetch this matrix from the Python backend!
        let stopIdx = Math.floor(Math.random() * strip.length);

        for (let r = 0; r < 3; r++) {
            matrix[r][c] = strip[(stopIdx + r) % strip.length];
        }
    }
    return matrix;
}

function evaluateMatrix(matrix) {
    let totalMultiplier = 0;
    let winCells = [];
    let linesWon = [];

    // Paylines
    PAYLINES.forEach((line) => {
        let firstId = matrix[line[0]][0];
        if (firstId === 4) return; // Scatter

        let count = 1;
        let lineWinCells = [{ r: line[0], c: 0 }];

        for (let c = 1; c < 5; c++) {
            if (matrix[line[c]][c] === firstId) {
                count++;
                lineWinCells.push({ r: line[c], c: c });
            } else break;
        }

        let payout = getPayout(firstId, count);
        if (payout > 0) {
            totalMultiplier += payout;
            winCells.push(...lineWinCells);
            linesWon.push({ cells: lineWinCells, id: firstId });
        }
    });

    // Scatters
    let scatters = 0;
    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 5; c++) {
            if (matrix[r][c] === 4) scatters++;
        }
    }

    return {
        multiplier: totalMultiplier,
        winCells: winCells,
        linesWon: linesWon,
        bonusTriggered: scatters >= 3
    };
}

// Game State Extended
let isTurbo = false;
let autoSpinsLeft = 0;

// Idle Animations helper
function applyIdleAnimations() {
    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 5; c++) {
            let img = uiMatrix[r][c];
            img.classList.remove('idle-breathe', 'idle-flicker', 'idle-rotate');

            let id = parseInt(img.dataset.id);
            if (id === 3) {
                img.classList.add('idle-flicker'); // 7 Neon
            } else if (id === 4) {
                img.classList.add('idle-rotate'); // Diamond
            } else {
                img.classList.add('idle-breathe'); // Cherries, Bells, Chips
            }
        }
    }
}

// Drawing lines between cells
function drawPlasmaLine(r1, c1, r2, c2, isHigh) {
    let cell1 = uiMatrix[r1][c1].parentElement;
    let cell2 = uiMatrix[r2][c2].parentElement;

    let rectRef = gridContainer.getBoundingClientRect();
    let rect1 = cell1.getBoundingClientRect();
    let rect2 = cell2.getBoundingClientRect();

    let x1 = (rect1.left + rect1.width / 2) - rectRef.left;
    let y1 = (rect1.top + rect1.height / 2) - rectRef.top;
    let x2 = (rect2.left + rect2.width / 2) - rectRef.left;
    let y2 = (rect2.top + rect2.height / 2) - rectRef.top;

    let length = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
    let angle = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;

    let line = document.createElement('div');
    line.className = 'plasma-line ' + (isHigh ? 'high' : 'low');
    line.style.width = length + 'px';
    line.style.left = x1 + 'px';
    line.style.top = y1 + 'px';
    line.style.transform = `rotate(${angle}deg)`;

    gridContainer.appendChild(line);
}

// ... [Skipping the rest, directly inserting at the animation blocks]

// ---------------------------------------------------------
// 5. ANIMATIONS & EVENT CONTROLLERS
// ---------------------------------------------------------

// Particles Spawner
function spawnParticles() {
    let colors = ['#ff0044', '#00ff44', '#0044ff', '#ff00ff', '#ffff00', '#ffffff'];
    for (let i = 0; i < 150; i++) {
        let isCoin = Math.random() > 0.6;
        let p = document.createElement('div');
        p.className = isCoin ? 'particle-coin' : 'particle-confetti';

        if (!isCoin) {
            p.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
            // randomize width/height slightly
            p.style.width = (Math.random() * 10 + 5) + 'px';
            p.style.height = (Math.random() * 20 + 10) + 'px';
        }

        p.style.left = (Math.random() * 100) + 'vw';
        p.style.animationDuration = (Math.random() * 1.5 + 1.5) + 's';
        p.style.animationDelay = (Math.random() * 0.5) + 's';
        document.body.appendChild(p);

        setTimeout(() => p.remove(), 4000); // Cleanup
    }
}

async function startSpin() {
    if (isSpinning || balance < currentBet) {
        if (autoSpinsLeft > 0) stopAuto();
        return;
    }

    isSpinning = true;
    balance -= currentBet;
    balanceEl.innerText = balance;
    winEl.innerText = "0";
    spinBtn.disabled = true;
    bonusOverlay.classList.add('hidden');

    // Reset VFX modes
    document.body.classList.remove('anticipation-mode', 'bonus-explosion-mode');
    document.querySelectorAll('.diamond-beam, .particle-coin, .particle-confetti').forEach(el => el.remove());

    // Clear old plasma lines
    gridContainer.querySelectorAll('.plasma-line').forEach(el => el.remove());

    // Clear old win/idle animations
    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 5; c++) {
            uiMatrix[r][c].classList.remove('win-low', 'win-high-bell', 'win-high-seven', 'win-anim', 'idle-breathe', 'idle-flicker', 'idle-rotate');
            uiMatrix[r][c].classList.add('spin-blur');
        }
    }

    // Get RNG logic result
    const finalMatrix = calculateSpinMatrix();
    const evaluation = evaluateMatrix(finalMatrix);

    // Apply Turbo speed modifier
    let baseDelay = isTurbo ? 100 : 400;

    let scattersLanded = 0;
    let anticipationActive = false;

    // Simulate stopping reels
    for (let c = 0; c < 5; c++) {

        if (scattersLanded >= 2 && !anticipationActive && c < 4) {
            anticipationActive = true;
            document.body.classList.add('anticipation-mode');
        }

        let currentDelay = (anticipationActive && !isTurbo) ? baseDelay * 2 : baseDelay;
        await new Promise(r => setTimeout(r, currentDelay));

        for (let r = 0; r < 3; r++) {
            let img = uiMatrix[r][c];
            img.classList.remove('spin-blur');
            let finalId = finalMatrix[r][c];
            img.src = SYMBOLS[finalId].img;
            img.dataset.id = finalId;

            if (finalId === 4) scattersLanded++;

            img.style.transform = 'scale(0.8)';
            setTimeout(() => img.style.transform = 'scale(1)', 50);
        }
    }

    // Clear anticipation at end
    document.body.classList.remove('anticipation-mode');

    // Show Wins
    if (evaluation.multiplier > 0) {
        let actualWin = evaluation.multiplier * currentBet;
        balance += actualWin;
        balanceEl.innerText = balance;
        winEl.innerText = actualWin;

        evaluation.linesWon.forEach(winLine => {
            let isHigh = winLine.id === 2 || winLine.id === 3;
            let animClass = winLine.id === 0 || winLine.id === 1 ? 'win-low' : (winLine.id === 2 ? 'win-high-bell' : 'win-high-seven');

            for (let i = 0; i < winLine.cells.length; i++) {
                let r = winLine.cells[i].r;
                let c = winLine.cells[i].c;
                uiMatrix[r][c].classList.add(animClass);

                // Draw line to next cell
                if (i < winLine.cells.length - 1) {
                    let nextR = winLine.cells[i + 1].r;
                    let nextC = winLine.cells[i + 1].c;
                    drawPlasmaLine(r, c, nextR, nextC, isHigh);
                }
            }
        });
    }

    if (evaluation.bonusTriggered) {
        document.body.classList.add('bonus-explosion-mode');

        // Shoot beams from all landed diamonds
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 5; c++) {
                if (finalMatrix[r][c] === 4) {
                    let beam = document.createElement('div');
                    beam.className = 'diamond-beam';
                    uiMatrix[r][c].parentElement.appendChild(beam);
                }
            }
        }

        spawnParticles();

        setTimeout(() => {
            bonusOverlay.classList.remove('hidden');
        }, 1200); // 1.2s delay to show particles/zoom before text appears fully

        if (autoSpinsLeft > 0) stopAuto(); // Always stop auto on bonus
    }

    isSpinning = false;
    spinBtn.disabled = false;

    // Handle Auto Chain
    if (autoSpinsLeft > 0) {
        autoSpinsLeft--;
        autoCountEl.innerText = autoSpinsLeft;
        if (autoSpinsLeft === 0) {
            stopAuto();
            applyIdleAnimations();
        } else {
            // Delay before next auto spin (faster if turbo)
            let nextSpinDelay = isTurbo ? 300 : 1500;
            if (evaluation.multiplier > 0) nextSpinDelay += 1000; // Let win show
            setTimeout(startSpin, nextSpinDelay);
        }
    } else {
        applyIdleAnimations();
    }
}

function stopAuto() {
    autoSpinsLeft = 0;
    autoCountEl.classList.add('hidden');
    btnAuto.classList.remove('active');
}

// GUI Listeners
spinBtn.addEventListener('click', () => {
    if (autoSpinsLeft > 0) stopAuto();
    else startSpin();
});

btnUp.addEventListener('click', () => {
    if (currentBet < 200 && !isSpinning) {
        currentBet += 10;
        betEl.innerText = currentBet;
    }
});

btnDown.addEventListener('click', () => {
    if (currentBet > 10 && !isSpinning) {
        currentBet -= 10;
        betEl.innerText = currentBet;
    }
});

btnMax.addEventListener('click', () => {
    if (!isSpinning) {
        currentBet = 200;
        betEl.innerText = currentBet;
    }
});

btnTurbo.addEventListener('click', () => {
    isTurbo = !isTurbo;
    if (isTurbo) {
        btnTurbo.classList.add('active');
        turboStatusEl.innerText = "ON";
    } else {
        btnTurbo.classList.remove('active');
        turboStatusEl.innerText = "OFF";
    }
});

btnAuto.addEventListener('click', () => {
    if (autoSpinsLeft > 0) {
        stopAuto();
    } else {
        autoSpinsLeft = 50; // Set to 50 autospins
        autoCountEl.innerText = autoSpinsLeft;
        autoCountEl.classList.remove('hidden');
        btnAuto.classList.add('active');
        if (!isSpinning) startSpin();
    }
});

// Start Up
initGrid();

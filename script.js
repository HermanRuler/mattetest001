const canvas = document.getElementById('trigCanvas');
const ctx = canvas.getContext('2d');

let angleRad = 0;
let isPlaying = true;
let simSpeed = 0.0075;
let turnLimit = 2;
let completedTurns = 0;
let turnStartAngle = 0;
let enablePiPause = false;
let pauseDurationMs = 1000;
let pauseTimeLeft = 0;
let lastPassedPi = null;

let showSin = true;
let showCos = true;
let showTan = true;

const maxHistoryLength = 400;

const playBtn = document.getElementById('btn-play');
const resetBtn = document.getElementById('btn-reset');
const turnCountInput = document.getElementById('input-turns');
const speedSlider = document.getElementById('slider-speed');
const angleSlider = document.getElementById('slider-angle');
const degInput = document.getElementById('input-deg');
const radInput = document.getElementById('input-rad');
const piPauseCheckbox = document.getElementById('chk-pi-pause');
const pauseSecInput = document.getElementById('input-pause-sec');

const chkSin = document.getElementById('chk-show-sin');
const chkCos = document.getElementById('chk-show-cos');
const chkTan = document.getElementById('chk-show-tan');

const valAngle = document.getElementById('val-angle');
const valExact = document.getElementById('val-exact');
const valSin = document.getElementById('val-sin');
const valCos = document.getElementById('val-cos');
const valTan = document.getElementById('val-tan');

const centerX = 350;
const centerY = 400;
const radius = 220;
const graphStartX = 800;

const piThresholds = [
    { rad: 0, label: "0 / 2π" },
    { rad: Math.PI / 6, label: "π / 6 (30°)" },
    { rad: Math.PI / 4, label: "π / 4 (45°)" },
    { rad: Math.PI / 3, label: "π / 3 (60°)" },
    { rad: Math.PI / 2, label: "π / 2 (90°)" },
    { rad: 2 * Math.PI / 3, label: "2π / 3 (120°)" },
    { rad: 3 * Math.PI / 4, label: "3π / 4 (135°)" },
    { rad: 5 * Math.PI / 6, label: "5π / 6 (150°)" },
    { rad: Math.PI, label: "π (180°)" },
    { rad: 7 * Math.PI / 6, label: "7π / 6 (210°)" },
    { rad: 5 * Math.PI / 4, label: "5π / 4 (225°)" },
    { rad: 4 * Math.PI / 3, label: "4π / 3 (240°)" },
    { rad: 3 * Math.PI / 2, label: "3π / 2 (270°)" },
    { rad: 5 * Math.PI / 3, label: "5π / 3 (300°)" },
    { rad: 7 * Math.PI / 4, label: "7π / 4 (315°)" },
    { rad: 11 * Math.PI / 6, label: "11π / 6 (330°)" },
    { rad: Math.PI * 2, label: "2π (360°)" }
];

function getExactLabel(currentRad) {
    const normalized = currentRad % (Math.PI * 2);
    for (const t of piThresholds) {
        if (Math.abs(normalized - t.rad) < 0.02 || Math.abs(normalized - (Math.PI * 2)) < 0.02) {
            return t;
        }
    }
    return null;
}

function syncInputs(radValue) {
    const normalizedRad = radValue % (Math.PI * 2);
    const deg = Math.round(normalizedRad * 180 / Math.PI) % 360;
    angleSlider.value = deg;
    degInput.value = deg;
    radInput.value = normalizedRad.toFixed(3);
}

function setPauseState(paused) {
    isPlaying = !paused;
    playBtn.textContent = isPlaying ? 'Pause' : 'Spill av';
    if (!isPlaying) {
        pauseTimeLeft = 0;
    }
}

playBtn.addEventListener('click', () => {
    if (!isPlaying && completedTurns >= turnLimit) {
        turnStartAngle = angleRad;
        completedTurns = 0;
    }
    setPauseState(isPlaying);
});

resetBtn.addEventListener('click', () => {
    angleRad = 0; completedTurns = 0; turnStartAngle = 0; pauseTimeLeft = 0; lastPassedPi = null;
    syncInputs(0);
    draw();
});

turnCountInput.addEventListener('change', (e) => {
    const requestedTurns = parseInt(e.target.value, 10);
    turnLimit = Number.isFinite(requestedTurns) ? Math.max(1, Math.min(1000, requestedTurns)) : 1;
    e.target.value = turnLimit;
});

speedSlider.addEventListener('input', (e) => { simSpeed = parseFloat(e.target.value); });
piPauseCheckbox.addEventListener('change', (e) => {
    enablePiPause = e.target.checked;
    if (!enablePiPause) { pauseTimeLeft = 0; }
});

pauseSecInput.addEventListener('input', (e) => {
    let sec = parseFloat(e.target.value) || 1.0;
    pauseDurationMs = Math.max(0.5, Math.min(10, sec)) * 1000;
});

chkSin.addEventListener('change', (e) => { showSin = e.target.checked; if(!isPlaying) draw(); });
chkCos.addEventListener('change', (e) => { showCos = e.target.checked; if(!isPlaying) draw(); });
chkTan.addEventListener('change', (e) => { showTan = e.target.checked; if(!isPlaying) draw(); });

angleSlider.addEventListener('input', (e) => {
    setPauseState(true);
    const deg = parseInt(e.target.value);
    angleRad = deg * Math.PI / 180;
    turnStartAngle = angleRad;
    completedTurns = 0;
    degInput.value = deg; radInput.value = angleRad.toFixed(3); draw();
});

degInput.addEventListener('input', (e) => {
    setPauseState(true);
    let deg = parseInt(e.target.value) || 0;
    angleRad = Math.max(0, Math.min(360, deg)) * Math.PI / 180;
    turnStartAngle = angleRad;
    completedTurns = 0;
    angleSlider.value = deg; radInput.value = angleRad.toFixed(3); draw();
});

radInput.addEventListener('input', (e) => {
    setPauseState(true);
    let rad = parseFloat(e.target.value) || 0;
    angleRad = Math.max(0, Math.min(6.283, rad));
    turnStartAngle = angleRad;
    completedTurns = 0;
    const deg = Math.round(angleRad * 180 / Math.PI) % 360;
    angleSlider.value = deg; degInput.value = deg; draw();
});

function draw() {
    ctx.fillStyle = '#0b1329';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const sinVal = Math.sin(angleRad); const cosVal = Math.cos(angleRad); const tanVal = Math.tan(angleRad);
    const dotX = centerX + cosVal * radius; const dotY = centerY - sinVal * radius;

    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(graphStartX - 50, 0); ctx.lineTo(graphStartX - 50, canvas.height); ctx.stroke();

    ctx.strokeStyle = '#334155'; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(centerX - radius - 50, centerY); ctx.lineTo(centerX + radius + 150, centerY);
    ctx.moveTo(centerX, centerY - radius - 50); ctx.lineTo(centerX, centerY + radius + 50);
    ctx.moveTo(graphStartX, centerY); ctx.lineTo(canvas.width, centerY); ctx.stroke();

    ctx.strokeStyle = '#475569'; ctx.beginPath(); ctx.arc(centerX, centerY, radius, 0, Math.PI * 2); ctx.stroke();

    ctx.fillStyle = '#94a3b8'; ctx.font = '14px monospace';
    ctx.fillText('0 / 2π', centerX + radius + 15, centerY + 5);
    ctx.fillText('π/2', centerX - 10, centerY - radius - 15);
    ctx.fillText('π', centerX - radius - 25, centerY + 5);
    ctx.fillText('3π/2', centerX - 20, centerY + radius + 25);

    const wallX = centerX + radius;
    ctx.strokeStyle = '#15803d'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(wallX, 50); ctx.lineTo(wallX, canvas.height - 50); ctx.stroke(); ctx.setLineDash([]);

    const tanIntersectY = centerY - tanVal * radius;
    ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 3; ctx.beginPath();
    ctx.moveTo(centerX, centerY); ctx.lineTo(wallX, tanIntersectY); ctx.stroke();

    if (cosVal < 0) {
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.15)'; ctx.beginPath(); ctx.moveTo(centerX, centerY); ctx.lineTo(dotX, dotY); ctx.stroke();
    }

    ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(wallX, centerY); ctx.lineTo(wallX, tanIntersectY); ctx.stroke();
    ctx.strokeStyle = '#f87171'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(centerX, centerY); ctx.lineTo(dotX, centerY); ctx.stroke();
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(dotX, centerY); ctx.lineTo(dotX, dotY); ctx.stroke();
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(centerX, centerY); ctx.lineTo(dotX, dotY); ctx.stroke();

    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(dotX, dotY, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.arc(wallX, tanIntersectY, 7, 0, Math.PI * 2); ctx.fill();

    const stepX = (canvas.width - graphStartX) / maxHistoryLength;
    const targetWavelengthAngleWidth = 0.025;

    if (showSin) {
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; ctx.beginPath();
        for (let i = 0; i < maxHistoryLength; i++) {
            const x = graphStartX + i * stepX; const evalAngle = angleRad - (i * targetWavelengthAngleWidth);
            const y = centerY - Math.sin(evalAngle) * radius; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
    }

    if (showCos) {
        ctx.strokeStyle = '#f87171'; ctx.lineWidth = 2; ctx.beginPath();
        for (let i = 0; i < maxHistoryLength; i++) {
            const x = graphStartX + i * stepX; const evalAngle = angleRad - (i * targetWavelengthAngleWidth);
            const y = centerY - Math.cos(evalAngle) * radius; if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
    }

    if (showTan) {
        ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 2; ctx.beginPath(); let firstPoint = true;
        for (let i = 0; i < maxHistoryLength; i++) {
            const x = graphStartX + i * stepX; const evalAngle = angleRad - (i * targetWavelengthAngleWidth); const tVal = Math.tan(evalAngle);
            if (Math.abs(tVal) < 6) {
                const y = centerY - tVal * radius;
                if (firstPoint) { ctx.moveTo(x, y); firstPoint = false; }
                else {
                    const prevEvalAngle = angleRad - ((i - 1) * targetWavelengthAngleWidth);
                    if (Math.abs(tVal - Math.tan(prevEvalAngle)) > 5) { ctx.stroke(); ctx.beginPath(); ctx.moveTo(x, y); }
                    else { ctx.lineTo(x, y); }
                }
            } else { firstPoint = true; }
        }
        ctx.stroke();
    }

    ctx.setLineDash([4, 4]);
    if (showSin) { ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)'; ctx.beginPath(); ctx.moveTo(dotX, dotY); ctx.lineTo(graphStartX, dotY); ctx.stroke(); }
    if (showTan) { ctx.strokeStyle = 'rgba(74, 222, 128, 0.3)'; ctx.beginPath(); ctx.moveTo(wallX, tanIntersectY); ctx.lineTo(graphStartX, tanIntersectY); ctx.stroke(); }
    ctx.setLineDash([]);

    const currentDeg = Math.round(angleRad * 180 / Math.PI);
    valAngle.textContent = `${currentDeg}° / ${angleRad.toFixed(3)} rad`;
    valSin.textContent = sinVal.toFixed(3); valCos.textContent = cosVal.toFixed(3);
    valTan.textContent = Math.abs(tanVal) > 100 ? (tanVal > 0 ? '∞' : '-∞') : tanVal.toFixed(3);

    const exactMatch = getExactLabel(angleRad);
    if (exactMatch) {
valExact.textContent = exactMatch.label; document.getElementById('val-exact').parentElement.style.borderLeftColor = 'var(--color-pi)';
} else {
valExact.textContent = "-"; document.getElementById('val-exact').parentElement.style.borderLeftColor = '#334155';
}
}
let lastTime = performance.now();
function engineLoop() {
const now = performance.now(); const dt = now - lastTime; lastTime = now;
if (isPlaying) {
if (pauseTimeLeft > 0) {
pauseTimeLeft -= dt;
} else {
angleRad += simSpeed;
const turnsElapsed = Math.floor((angleRad - turnStartAngle) / (Math.PI * 2));
if (turnsElapsed > completedTurns) {
completedTurns = turnsElapsed;
if (completedTurns >= turnLimit) {
angleRad = turnStartAngle + turnLimit * Math.PI * 2;
setPauseState(true);
}
}
syncInputs(angleRad);
if (isPlaying && enablePiPause) {
const exactMatch = getExactLabel(angleRad);
if (exactMatch && lastPassedPi !== exactMatch.label) { pauseTimeLeft = pauseDurationMs; lastPassedPi = exactMatch.label; }
else if (!exactMatch) { lastPassedPi = null; }
}
}
}
draw(); requestAnimationFrame(engineLoop);
}
syncInputs(0);
engineLoop();
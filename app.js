
// Semilla de 4 dígitos (evita "0000")
function pad4(s) {
    let x = String(s ?? "").replace(/\D/g, "").slice(0, 4);
    x = x.padStart(4, "0");
    return x === "0000" ? "1234" : x;
}

// Generador por cuadrados medios (semilla de 4 dígitos)
function createMiddleSquareRNG(seed4) {
    let seed = pad4(seed4); // ej. "1234"

    return function nextInt1to90() {
        const x = Number(seed);
        const sq = String(x * x).padStart(8, "0");
        const middle4 = sq.slice(2, 6);
        seed = middle4;

        let two = Number(middle4.slice(2));
        if (two === 0) two = 90;
        return two <= 90 ? two : 90;
    };
}

// Semilla desde Web Crypto
function seedFromCrypto() {
    if (!window.crypto || !crypto.getRandomValues) {
        throw new Error("Web Crypto no está disponible en este navegador.");
    }
    const u8 = new Uint8Array(4);
    crypto.getRandomValues(u8);

    const n = ((u8[0] << 24) | (u8[1] << 16) | (u8[2] << 8) | u8[3]) >>> 0;
    return pad4(n % 10000); // pad4 evita "0000"
}

function sampleKFromPool(pool, k, rng) {
    for (let i = 0; i < k; i++) {
        const span = pool.length - i;

        const offset = (rng() - 1) % span;
        const j = i + offset;
        [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, k);
}

// Lógica del cartón
function colFromNumber(n) {
    if (n === 90) return 8;
    return Math.floor((n - 1) / 10);
}

// Rango por columna
function rangeForColumn(col) {
    if (col === 0) return [1, 9];
    if (col === 8) return [80, 90];
    const start = col * 10;
    return [start, start + 9];
}

function generateColumnQuotas(rng) {
    const quotas = Array(9).fill(0);
    for (let t = 0; t < 15; t++) {
        const avail = [];
        for (let c = 0; c < 9; c++) if (quotas[c] < 3) avail.push(c);
        const idx = (rng() - 1) % avail.length;
        quotas[avail[idx]] += 1;
    }
    return quotas;
}

// Genera 15 números
function generateUnique15(rng) {
    const quotas = generateColumnQuotas(rng);
    const out = [];

    for (let col = 0; col < 9; col++) {
        const k = quotas[col];
        if (k === 0) continue;

        const [min, max] = rangeForColumn(col);
        const pool = [];
        for (let v = min; v <= max; v++) pool.push(v);

        const chosen = sampleKFromPool(pool, k, rng);
        out.push(...chosen);
    }

    return out;
}

// Construye el tablero 3x9 a partir de los 15 números
function buildBoard(numbers) {
    // Agrupar por columna (decenas)
    const columns = Array.from({ length: 9 }, () => []);
    numbers.forEach(n => columns[colFromNumber(n)].push(n));

    // Ordenar dentro de cada columna
    columns.forEach(col => col.sort((a, b) => a - b));

    const colOrder = [...columns.keys()].sort(
        (a, b) => columns[b].length - columns[a].length
    );

    // Tablero y conteo por fila
    const board = Array.from({ length: 3 }, () => Array(9).fill(null));
    const rowCount = [0, 0, 0];

    // Elige fila con menor conteo disponible para la columna dada
    function pickRowForColumn(col) {
        const candidates = [0, 1, 2].filter(
        r => rowCount[r] < 5 && board[r][col] === null
        );
        if (candidates.length === 0) return null;
        candidates.sort((r1, r2) => rowCount[r1] - rowCount[r2] || r1 - r2);
        return candidates[0];
    }

    // Colocar todos los valores, columna por columna
    for (const col of colOrder) {
        for (const val of columns[col]) {
        const row = pickRowForColumn(col);
        if (row === null) return null;
        board[row][col] = val;
        rowCount[row]++;
        }
    }

    return board;
}

// Intenta generar un board válido; reintenta si algo raro falla
function generateValidBoard(rng) {
    let attempts = 0;
    while (attempts < 200) {
        attempts++;
        const nums = generateUnique15(rng);
        const board = buildBoard(nums);
        if (board) return board;
    }
    throw new Error("No se pudo construir un cartón válido tras varios intentos. Cambiá la semilla.");
}

// Render y eventos
function renderBoard(boardEl, board) {
    boardEl.innerHTML = "";
    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 9; c++) {
        const cell = document.createElement("div");
        cell.className = "cell";
        const val = board[r][c];
        if (val == null) {
            cell.classList.add("empty");
            cell.textContent = " ";
        } else {
            cell.textContent = String(val).padStart(2, " ");
        }
        boardEl.appendChild(cell);
        }
    }
}

const boardEl   = document.getElementById("board");
const metaEl    = document.getElementById("meta");
const btnGen    = document.getElementById("btnGenerar");
const btnPrint  = document.getElementById("btnImprimir");
const seedInput = document.getElementById("seedInput");
const btnSeed   = document.getElementById("btnSemilla");

function showMeta(seed) {
    metaEl.textContent = `Semilla usada: ${seed}`;
}

function generateAndRenderWithSeed(rawSeed) {
    const seed = pad4(rawSeed || "1234");
    const rng  = createMiddleSquareRNG(seed);
    const board = generateValidBoard(rng);
    renderBoard(boardEl, board);
    showMeta(seed);
}

// Generar al cargar
window.addEventListener("DOMContentLoaded", () => {
    try {
        generateAndRenderWithSeed(seedInput.value);
    } catch (e) {
        alert(e.message);
    }
});

btnGen.addEventListener("click", () => {
    try {
        generateAndRenderWithSeed(seedInput.value);
    } catch (e) {
        alert(e.message);
    }
});

btnSeed.addEventListener("click", () => {
    try {
        const s = seedFromCrypto();     // Web Crypto solo para semilla
        seedInput.value = s;
        generateAndRenderWithSeed(s);   // generación con cuadrados medios
    } catch (e) {
        alert(e.message || "No se pudo obtener una semilla con Web Crypto.");
    }
});

btnPrint.addEventListener("click", () => window.print());

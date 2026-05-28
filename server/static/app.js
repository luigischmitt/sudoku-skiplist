// Sudoku Skip List — frontend single-page app

const api = {
  async get(path) {
    const r = await fetch(path);
    if (!r.ok) throw new Error(`${r.status}: ${await r.text()}`);
    return r.json();
  },
  async post(path, body) {
    const r = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!r.ok) throw new Error(`${r.status}: ${await r.text()}`);
    return r.json();
  },
  async del(path) {
    const r = await fetch(path, { method: "DELETE" });
    if (!r.ok) throw new Error(`${r.status}: ${await r.text()}`);
    return r.json();
  },
};

// --- Tab navigation ----------------------------------------------------------

document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.tab;
    document.querySelectorAll(".tab").forEach((b) => b.classList.toggle("active", b === btn));
    document.querySelectorAll(".panel").forEach((p) => {
      p.classList.toggle("active", p.dataset.panel === target);
    });
    if (target === "stats") refreshStats();
    if (target === "estrutura") renderStructure();
  });
});

// --- Top stats pill ----------------------------------------------------------

async function updateTopStats() {
  try {
    const s = await api.get("/api/stats");
    document.getElementById("topStats").textContent =
      `size=${s.size} · level=${s.level}/${s.max_level}`;
  } catch (e) {
    document.getElementById("topStats").textContent = "offline";
  }
}

function setFeedback(id, msg, kind = "info") {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.className = "feedback " + kind;
}

// --- Sudoku grid rendering ---------------------------------------------------

function renderGrid(el, puzzleStr, solutionStr) {
  el.innerHTML = "";
  if (!puzzleStr) return;
  for (let i = 0; i < 81; i++) {
    const ch = puzzleStr[i];
    const cell = document.createElement("div");
    cell.className = "cell";
    if (ch === "0") {
      if (solutionStr) {
        cell.textContent = solutionStr[i];
        cell.style.color = "var(--primary)";
      } else {
        cell.textContent = "·";
        cell.classList.add("empty");
      }
    } else {
      cell.textContent = ch;
      cell.classList.add("filled-clue");
    }
    el.appendChild(cell);
  }
}

// --- Buscar tab --------------------------------------------------------------

document.getElementById("searchBtn").addEventListener("click", async () => {
  const key = document.getElementById("searchKey").value.trim();
  if (key.length !== 81) {
    setFeedback("searchFeedback", "A chave precisa ter 81 dígitos.", "err");
    return;
  }
  try {
    const r = await api.get(`/api/search?key=${encodeURIComponent(key)}`);
    if (r.found) {
      setFeedback(
        "searchFeedback",
        `Encontrado em ${r.elapsed_us.toFixed(1)} µs (${r.comparisons} comparações).`,
        "ok"
      );
      renderGrid(document.getElementById("puzzleGrid"), key, null);
      renderGrid(document.getElementById("solutionGrid"), key, r.solution);
    } else {
      setFeedback(
        "searchFeedback",
        `Não encontrado (${r.comparisons} comparações, ${r.elapsed_us.toFixed(1)} µs).`,
        "err"
      );
      renderGrid(document.getElementById("puzzleGrid"), key, null);
      document.getElementById("solutionGrid").innerHTML = "";
    }
  } catch (e) {
    setFeedback("searchFeedback", "Erro: " + e.message, "err");
  }
});

document.getElementById("randomKeyBtn").addEventListener("click", async () => {
  try {
    const window_ = await api.get(`/api/structure?n=50&offset=0`);
    if (window_.length === 0) {
      setFeedback("searchFeedback", "Skip List vazia.", "err");
      return;
    }
    const pick = window_[Math.floor(Math.random() * window_.length)];
    document.getElementById("searchKey").value = pick.key;
    setFeedback("searchFeedback", "Chave aleatória carregada — clique em Buscar.", "info");
  } catch (e) {
    setFeedback("searchFeedback", "Erro: " + e.message, "err");
  }
});

// --- Manipular tab -----------------------------------------------------------

document.getElementById("insertBtn").addEventListener("click", async () => {
  const key = document.getElementById("insertKey").value.trim();
  const value = document.getElementById("insertValue").value.trim();
  if (key.length !== 81 || value.length !== 81) {
    setFeedback("insertFeedback", "Puzzle e solução precisam ter 81 dígitos cada.", "err");
    return;
  }
  try {
    const r = await api.post("/api/insert", { key, value });
    setFeedback(
      "insertFeedback",
      r.was_update ? "Chave existente — valor atualizado." : "Inserido com sucesso.",
      "ok"
    );
    updateTopStats();
  } catch (e) {
    setFeedback("insertFeedback", "Erro: " + e.message, "err");
  }
});

document.getElementById("deleteBtn").addEventListener("click", async () => {
  const key = document.getElementById("deleteKey").value.trim();
  if (key.length !== 81) {
    setFeedback("deleteFeedback", "A chave precisa ter 81 dígitos.", "err");
    return;
  }
  try {
    const r = await api.del(`/api/delete?key=${encodeURIComponent(key)}`);
    setFeedback("deleteFeedback", r.ok ? "Removido." : "Chave não encontrada.", r.ok ? "ok" : "err");
    updateTopStats();
  } catch (e) {
    setFeedback("deleteFeedback", "Erro: " + e.message, "err");
  }
});

// --- Stats tab ---------------------------------------------------------------

async function refreshStats() {
  try {
    const s = await api.get("/api/stats");
    document.getElementById("mSize").textContent = s.size;
    document.getElementById("mLevel").textContent = s.level;
    document.getElementById("mMax").textContent = s.max_level;
    drawHeightChart(s.height_distribution);

    const hist = await api.get("/api/history");
    const tb = document.querySelector("#historyTable tbody");
    tb.innerHTML = "";
    hist.forEach((h, i) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${i + 1}</td>
        <td class="mono">${h.key.slice(0, 18)}…</td>
        <td>${h.found ? "✓" : "✗"}</td>
        <td>${h.comparisons}</td>
        <td>${h.elapsed_us.toFixed(1)}</td>`;
      tb.appendChild(tr);
    });
  } catch (e) {
    console.error(e);
  }
}

document.getElementById("refreshStatsBtn").addEventListener("click", refreshStats);

function drawHeightChart(dist) {
  const svg = document.getElementById("heightChart");
  svg.innerHTML = "";
  const entries = Object.entries(dist)
    .map(([k, v]) => [parseInt(k, 10), v])
    .sort((a, b) => a[0] - b[0]);
  if (!entries.length) return;
  const max = Math.max(...entries.map((e) => e[1]));
  const W = svg.clientWidth || 600;
  const H = 200;
  const padL = 40, padB = 30, padR = 16, padT = 10;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const bw = innerW / entries.length;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

  // axes
  svg.innerHTML += `<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${H - padB}" stroke="#cbd5e1"/>`;
  svg.innerHTML += `<line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="#cbd5e1"/>`;

  entries.forEach(([h, v], i) => {
    const x = padL + i * bw + 4;
    const bh = (v / max) * innerH;
    const y = H - padB - bh;
    svg.innerHTML += `
      <rect x="${x}" y="${y}" width="${bw - 8}" height="${bh}" fill="#6366f1" rx="4"/>
      <text x="${x + (bw - 8) / 2}" y="${y - 4}" text-anchor="middle" font-size="11" fill="#475569">${v}</text>
      <text x="${x + (bw - 8) / 2}" y="${H - padB + 14}" text-anchor="middle" font-size="11" fill="#64748b">h=${h}</text>`;
  });
}

// --- Estrutura tab -----------------------------------------------------------

document.getElementById("structureBtn").addEventListener("click", renderStructure);

async function renderStructure() {
  const n = parseInt(document.getElementById("structureN").value, 10) || 20;
  const offset = parseInt(document.getElementById("structureOffset").value, 10) || 0;
  try {
    const nodes = await api.get(`/api/structure?n=${n}&offset=${offset}`);
    drawSkipListSvg(document.getElementById("structureSvg"), nodes, null);
  } catch (e) {
    console.error(e);
  }
}

function drawSkipListSvg(svg, nodes, highlight) {
  svg.innerHTML = "";
  if (!nodes.length) {
    svg.setAttribute("viewBox", "0 0 600 100");
    svg.innerHTML = `<text x="300" y="50" text-anchor="middle" fill="#64748b">(vazio)</text>`;
    return;
  }
  const maxLevel = Math.max(...nodes.map((n) => n.level));
  const cellW = 50;
  const cellH = 26;
  const gap = 18;
  const padL = 80;
  const padT = 20;
  const padB = 50;
  const W = padL + nodes.length * (cellW + gap) + 40;
  const H = padT + (maxLevel + 1) * cellH + padB;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.setAttribute("style", `min-width:${W}px;min-height:${H}px;`);

  const colors = [
    "#6366f1", "#8b5cf6", "#ec4899", "#f59e0b", "#10b981",
    "#0ea5e9", "#ef4444", "#14b8a6", "#a855f7", "#f97316",
    "#22c55e", "#3b82f6", "#d946ef", "#eab308", "#06b6d4", "#84cc16",
  ];

  const xOf = (i) => padL + i * (cellW + gap);
  const yOf = (lvl) => padT + (maxLevel - lvl) * cellH;

  // header column
  svg.innerHTML += `<text x="${padL - 50}" y="${padT + (maxLevel + 1) * cellH / 2 + 5}" font-size="12" fill="#64748b">header →</text>`;
  for (let lvl = 0; lvl <= maxLevel; lvl++) {
    svg.innerHTML += `<rect x="${padL - 30}" y="${yOf(lvl)}" width="22" height="${cellH - 4}" fill="#1f2330" rx="3"/>`;
  }

  // forward arrows: for each level lvl, scan nodes left-to-right and connect each that has forward_keys[lvl] to the matching node
  const indexByKey = new Map(nodes.map((n, i) => [n.key, i]));
  for (let lvl = 0; lvl <= maxLevel; lvl++) {
    const color = colors[lvl % colors.length];
    // header -> first node at this level
    const firstAtLvl = nodes.findIndex((n) => n.level >= lvl);
    if (firstAtLvl >= 0) {
      const x1 = padL - 8;
      const x2 = xOf(firstAtLvl);
      const y = yOf(lvl) + (cellH - 4) / 2;
      svg.innerHTML += `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${color}" stroke-width="2" opacity="0.8" marker-end="url(#arrow-${lvl})"/>`;
    }
    nodes.forEach((node, i) => {
      if (node.level < lvl) return;
      const fk = node.forward_keys[lvl];
      if (!fk) return;
      const j = indexByKey.get(fk);
      if (j === undefined) return; // out of window
      const x1 = xOf(i) + cellW;
      const x2 = xOf(j);
      const y = yOf(lvl) + (cellH - 4) / 2;
      svg.innerHTML += `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${color}" stroke-width="2" opacity="0.8" marker-end="url(#arrow-${lvl})"/>`;
    });
  }

  // arrowhead defs
  let defs = "<defs>";
  for (let lvl = 0; lvl <= maxLevel; lvl++) {
    const c = colors[lvl % colors.length];
    defs += `<marker id="arrow-${lvl}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="${c}"/></marker>`;
  }
  defs += "</defs>";
  svg.innerHTML = defs + svg.innerHTML;

  // node columns
  nodes.forEach((node, i) => {
    const isHighlight = highlight && node.key === highlight;
    for (let lvl = 0; lvl <= node.level; lvl++) {
      const color = colors[lvl % colors.length];
      svg.innerHTML += `<rect x="${xOf(i)}" y="${yOf(lvl)}" width="${cellW}" height="${cellH - 4}"
        fill="${isHighlight ? "#fde68a" : "#fff"}" stroke="${isHighlight ? "#f59e0b" : color}" stroke-width="${isHighlight ? 3 : 1.5}" rx="3"/>`;
    }
    // key label below
    const label = node.key.slice(0, 6) + "…";
    svg.innerHTML += `<text x="${xOf(i) + cellW / 2}" y="${padT + (maxLevel + 1) * cellH + 14}" text-anchor="middle" font-size="10" font-family="ui-monospace,monospace" fill="${isHighlight ? "#92400e" : "#475569"}">${label}</text>`;
    svg.innerHTML += `<text x="${xOf(i) + cellW / 2}" y="${padT + (maxLevel + 1) * cellH + 28}" text-anchor="middle" font-size="9" fill="#94a3b8">lvl=${node.level}</text>`;
  });
}

// --- Benchmark tab -----------------------------------------------------------

document.getElementById("benchBtn").addEventListener("click", async () => {
  const n = parseInt(document.getElementById("benchN").value, 10) || 5000;
  setFeedback("benchSummary", "Rodando benchmark…", "info");
  try {
    const r = await api.post("/api/benchmark", { n });
    setFeedback(
      "benchSummary",
      `n=${r.n} · log₂(n) ≈ ${r.log2_n} · SkipList nível atingido: ${r.skiplist.level} (max ${r.skiplist.max_level}) · comparações médias: ${r.skiplist.avg_comparisons.toFixed(1)}`,
      "ok"
    );
    drawBenchChart("benchInsertChart", [
      ["dict", r.dict.insert_ms, "#10b981"],
      ["SkipList", r.skiplist.insert_ms, "#6366f1"],
      ["list", r.list.insert_ms, "#ef4444"],
    ]);
    drawBenchChart("benchSearchChart", [
      ["dict", r.dict.search_ms, "#10b981"],
      ["SkipList", r.skiplist.search_ms, "#6366f1"],
      ["list", r.list.search_ms, "#ef4444"],
    ]);
  } catch (e) {
    setFeedback("benchSummary", "Erro: " + e.message, "err");
  }
});

function drawBenchChart(svgId, data) {
  const svg = document.getElementById(svgId);
  svg.innerHTML = "";
  const W = svg.clientWidth || 400;
  const H = 220;
  const padL = 60, padR = 16, padT = 16, padB = 30;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const max = Math.max(...data.map((d) => d[1])) || 1;
  const bw = innerW / data.length;

  svg.innerHTML += `<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${H - padB}" stroke="#cbd5e1"/>`;
  svg.innerHTML += `<line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="#cbd5e1"/>`;

  data.forEach(([label, val, color], i) => {
    const x = padL + i * bw + 12;
    const bh = (val / max) * innerH;
    const y = H - padB - bh;
    svg.innerHTML += `
      <rect x="${x}" y="${y}" width="${bw - 24}" height="${bh}" fill="${color}" rx="4"/>
      <text x="${x + (bw - 24) / 2}" y="${y - 6}" text-anchor="middle" font-size="11" fill="#1f2330" font-weight="600">${val.toFixed(2)}ms</text>
      <text x="${x + (bw - 24) / 2}" y="${H - padB + 16}" text-anchor="middle" font-size="11" fill="#475569">${label}</text>`;
  });
}

// --- Animação tab ------------------------------------------------------------

document.getElementById("animPickBtn").addEventListener("click", async () => {
  try {
    const window_ = await api.get(`/api/structure?n=30&offset=0`);
    if (!window_.length) {
      setFeedback("animDescription", "Skip List vazia.", "err");
      return;
    }
    const pick = window_[Math.floor(Math.random() * window_.length)];
    document.getElementById("animKey").value = pick.key;
    setFeedback("animDescription", "Chave carregada — clique em Buscar com animação.", "info");
  } catch (e) {
    setFeedback("animDescription", "Erro: " + e.message, "err");
  }
});

let animAbort = false;

document.getElementById("animBtn").addEventListener("click", async () => {
  const key = document.getElementById("animKey").value.trim();
  if (key.length !== 81) {
    setFeedback("animDescription", "A chave precisa ter 81 dígitos.", "err");
    return;
  }
  animAbort = true;
  await new Promise((r) => setTimeout(r, 50));
  animAbort = false;

  try {
    const [traceRes, nodes] = await Promise.all([
      api.get(`/api/search/trace?key=${encodeURIComponent(key)}`),
      api.get(`/api/structure?n=40&offset=0`),
    ]);
    // ensure target is in the rendered window if it exists
    const indexByKey = new Map(nodes.map((n, i) => [n.key, i]));
    if (!indexByKey.has(key)) {
      // try fetching a window around the key by scanning structures: simple fallback,
      // append synthetic placeholder so the highlighting still works textually.
    }
    await runAnimation(traceRes.steps, nodes, key);
  } catch (e) {
    setFeedback("animDescription", "Erro: " + e.message, "err");
  }
});

async function runAnimation(steps, nodes, targetKey) {
  const svg = document.getElementById("animSvg");
  drawSkipListSvg(svg, nodes, null);

  const speedSlider = document.getElementById("animSpeed");
  for (const step of steps) {
    if (animAbort) return;
    drawSkipListSvg(svg, nodes, step.current_key);
    const desc = describeStep(step, targetKey);
    setFeedback("animDescription", desc, step.action === "found" ? "ok" : step.action === "miss" ? "err" : "info");
    const delay = parseInt(speedSlider.value, 10);
    await new Promise((r) => setTimeout(r, delay));
  }
}

function describeStep(step, targetKey) {
  const cur = step.current_key ? step.current_key.slice(0, 6) + "…" : "header";
  const peek = step.peek_key ? step.peek_key.slice(0, 6) + "…" : "(fim)";
  const target = targetKey.slice(0, 6) + "…";
  switch (step.action) {
    case "advance":
      return `nível ${step.level} · em ${cur} · ${peek} < ${target} → avança · comparações=${step.comparisons}`;
    case "descend":
      return `nível ${step.level} · em ${cur} · ${peek} ≥ ${target} → desce de nível · comparações=${step.comparisons}`;
    case "found":
      return `✓ encontrado em ${cur} (${step.comparisons} comparações)`;
    case "miss":
      return `✗ não encontrado · próximo era ${peek} (${step.comparisons} comparações)`;
  }
  return "";
}

// --- Init --------------------------------------------------------------------

updateTopStats();
setInterval(updateTopStats, 5000);

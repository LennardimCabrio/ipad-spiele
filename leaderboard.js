/* =========================================================
 * Neon Arcade – Globale Rangliste (Supabase REST API)
 * Ersetze die beiden Platzhalter unten mit deinen echten
 * Supabase-Zugangsdaten (Tabelle: public.scores mit den
 * Spalten: game text, player text, score numeric/integer).
 * ========================================================= */
const SUPABASE_URL = "https://dnqsqunixbtxnyjskfcg.supabase.co";
const SUPABASE_KEY = "sb_publishable_R_70_sbJdU7ptrGgbMhmsg_KSzUi9DN";

const PLAYER_NAME_KEY = "neon_arcade_player_name";
const LOCAL_LB_PREFIX = "neon_arcade_local_lb_";

function isSupabaseConfigured() {
  if (!SUPABASE_URL || !SUPABASE_KEY) return false;
  if (SUPABASE_URL.includes("HIER_DEIN") || SUPABASE_KEY.includes("HIER_DEIN")) return false;
  return SUPABASE_URL.startsWith("http://") || SUPABASE_URL.startsWith("https://");
}

function getBaseUrl() {
  return SUPABASE_URL.replace(/\/+$/, "");
}

function getSavedPlayerName() {
  try {
    return (localStorage.getItem(PLAYER_NAME_KEY) || "").trim();
  } catch (e) {
    return "";
  }
}

function setSavedPlayerName(name) {
  try {
    const clean = String(name || "").trim().slice(0, 20);
    if (clean) localStorage.setItem(PLAYER_NAME_KEY, clean);
  } catch (e) {}
}

function loadLocalFallbackScores(game, limit = 10, ascending = false) {
  try {
    const raw = localStorage.getItem(LOCAL_LB_PREFIX + game);
    const arr = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr)) return [];
    arr.sort((a, b) => ascending ? (a.score - b.score) : (b.score - a.score));
    return arr.slice(0, limit);
  } catch (e) {
    return [];
  }
}

function saveLocalFallbackScore(game, player, score, ascending = false) {
  try {
    const key = LOCAL_LB_PREFIX + game;
    const raw = localStorage.getItem(key);
    const arr = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(arr) ? arr : [];
    list.push({
      game: game,
      player: player,
      score: score,
      created_at: new Date().toISOString()
    });
    list.sort((a, b) => ascending ? (a.score - b.score) : (b.score - a.score));
    localStorage.setItem(key, JSON.stringify(list.slice(0, 20)));
  } catch (e) {}
}

function fetchWithTimeout(url, options, timeoutMs = 8000) {
  if (typeof AbortController === "undefined") {
    return fetch(url, options);
  }
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), timeoutMs);
  return fetch(url, Object.assign({}, options, { signal: ctrl.signal }))
    .finally(() => clearTimeout(id));
}

async function saveScore(game, player, score) {
  const cleanName = String(player || "").trim().slice(0, 20) || "Spieler";
  const numScore = Number(score);
  if (!Number.isFinite(numScore) || numScore <= 0) {
    return { ok: false, reason: "invalid_score", savedLocally: false };
  }

  const isAscending = String(game).startsWith("minesweeper_");
  setSavedPlayerName(cleanName);
  saveLocalFallbackScore(game, cleanName, numScore, isAscending);

  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "unconfigured", savedLocally: true };
  }

  try {
    const res = await fetchWithTimeout(`${getBaseUrl()}/rest/v1/scores`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": SUPABASE_KEY,
        "Authorization": "Bearer " + SUPABASE_KEY,
        "Prefer": "return=minimal"
      },
      body: JSON.stringify({
        game: String(game),
        player: cleanName,
        score: numScore
      })
    }, 8000);

    if (!res.ok) {
      return { ok: false, reason: "http_" + res.status, savedLocally: true };
    }
    return { ok: true, savedLocally: true };
  } catch (err) {
    return { ok: false, reason: "network", savedLocally: true };
  }
}

async function loadTopScores(game, limit = 10, ascending = false) {
  if (!isSupabaseConfigured()) {
    return [];
  }

  const order = ascending ? "asc" : "desc";
  const url = `${getBaseUrl()}/rest/v1/scores?game=eq.${encodeURIComponent(game)}&order=score.${order}&limit=${Number(limit) || 10}`;

  try {
    const res = await fetchWithTimeout(url, {
      method: "GET",
      headers: {
        "apikey": SUPABASE_KEY,
        "Authorization": "Bearer " + SUPABASE_KEY,
        "Accept": "application/json"
      }
    }, 8000);

    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (err) {
    return [];
  }
}

/* Reusable end-screen score submission widget for Solo games */
function injectLeaderboardWidgetStyles() {
  if (document.getElementById("lb-widget-styles")) return;
  const style = document.createElement("style");
  style.id = "lb-widget-styles";
  style.textContent = `
    .lb-box {
      margin: 14px 0 18px;
      padding: 12px 14px;
      border-radius: 16px;
      background: rgba(7, 10, 22, 0.85);
      border: 1px solid rgba(255, 204, 0, 0.35);
      text-align: left;
    }
    .lb-box.lb-hidden { display: none !important; }
    .lb-title {
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #fde68a;
      margin-bottom: 8px;
      text-align: center;
    }
    .lb-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .lb-input {
      flex: 1;
      min-width: 0;
      min-height: 44px;
      padding: 0 12px;
      border-radius: 11px;
      border: 1.5px solid rgba(255, 255, 255, 0.22);
      background: rgba(16, 22, 42, 0.96);
      color: #f8fafc;
      font-size: 16px;
      font-weight: 700;
      outline: none;
      -webkit-user-select: text !important;
      user-select: text !important;
      touch-action: manipulation !important;
      -webkit-touch-callout: default !important;
    }
    .lb-input:focus {
      border-color: #ffcc00;
      box-shadow: 0 0 12px rgba(255, 204, 0, 0.3);
    }
    .lb-send-btn {
      min-height: 44px;
      padding: 0 15px;
      border-radius: 11px;
      border: none;
      background: linear-gradient(135deg, #ffcc00, #ff9900);
      color: #1c1200;
      font-size: 14px;
      font-weight: 900;
      cursor: pointer;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .lb-send-btn:active { transform: scale(0.95); }
    .lb-send-btn:disabled {
      opacity: 0.55;
      cursor: default;
    }
    .lb-status {
      margin-top: 7px;
      min-height: 16px;
      font-size: 12px;
      font-weight: 700;
      color: #94a3b8;
      text-align: center;
    }
    .lb-status.ok { color: #00ff88; }
    .lb-status.warn { color: #fde68a; }
    .lb-status.err { color: #ff6b81; }
  `;
  document.head.appendChild(style);
}

function mountWidget(container, options) {
  injectLeaderboardWidgetStyles();
  const opts = options || {};
  const box = document.createElement("div");
  box.className = "lb-box lb-hidden";

  const title = document.createElement("div");
  title.className = "lb-title";
  title.textContent = opts.title || "🏆 Score in die globale Rangliste eintragen";

  const row = document.createElement("div");
  row.className = "lb-row";

  const input = document.createElement("input");
  input.type = "text";
  input.className = "lb-input";
  input.maxLength = 20;
  input.autocomplete = "nickname";
  input.placeholder = "Dein Name...";
  input.setAttribute("aria-label", "Spielername für Rangliste");
  input.value = getSavedPlayerName();

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "lb-send-btn";
  btn.textContent = "Speichern";

  const status = document.createElement("div");
  status.className = "lb-status";

  row.appendChild(input);
  row.appendChild(btn);
  box.appendChild(title);
  box.appendChild(row);
  box.appendChild(status);

  if (opts.beforeEl && opts.beforeEl.parentNode === container) {
    container.insertBefore(box, opts.beforeEl);
  } else {
    container.appendChild(box);
  }

  let currentGame = "";
  let currentScore = 0;
  let submitted = false;
  let busy = false;

  // Allow native iPad Safari focus/typing inside input without game listeners interfering
  ["touchstart", "touchmove", "touchend", "mousedown", "click", "keydown", "keyup"].forEach((evt) => {
    box.addEventListener(evt, (e) => {
      e.stopPropagation();
    }, { passive: true });
  });

  async function submit() {
    if (busy || submitted || !currentGame || currentScore <= 0) return;
    const name = input.value.trim() || "Spieler";
    input.value = name;
    busy = true;
    btn.disabled = true;
    btn.textContent = "...";
    status.className = "lb-status";
    status.textContent = "Wird gespeichert...";

    const res = await saveScore(currentGame, name, currentScore);
    busy = false;

    if (res.ok) {
      submitted = true;
      btn.textContent = "✓ Gesendet";
      status.className = "lb-status ok";
      status.textContent = "✓ Global gespeichert!";
    } else if (res.reason === "unconfigured") {
      submitted = true;
      btn.textContent = "✓ Lokal";
      status.className = "lb-status warn";
      status.textContent = "✓ Lokal gespeichert (Supabase-Keys noch nicht eingetragen)";
    } else {
      btn.disabled = false;
      btn.textContent = "Nochmal";
      status.className = "lb-status warn";
      status.textContent = "Offline – lokal gespeichert. Erneut versuchen?";
    }
  }

  btn.addEventListener("click", submit);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      input.blur();
      submit();
    }
  });

  return {
    prepare(gameKey, scoreValue, visible = true) {
      currentGame = String(gameKey || "");
      currentScore = Number(scoreValue) || 0;
      submitted = false;
      busy = false;
      input.value = getSavedPlayerName() || input.value;
      btn.disabled = false;
      btn.textContent = "Speichern";
      status.className = "lb-status";
      status.textContent = "";
      box.classList.toggle("lb-hidden", !visible || currentScore <= 0);
    },
    hide() {
      box.classList.add("lb-hidden");
    }
  };
}

if (typeof window !== "undefined") {
  window.SUPABASE_URL = SUPABASE_URL;
  window.SUPABASE_KEY = SUPABASE_KEY;
  window.saveScore = saveScore;
  window.loadTopScores = loadTopScores;
  window.ArcadeLeaderboard = {
    isConfigured: isSupabaseConfigured,
    getSavedPlayerName,
    setSavedPlayerName,
    saveScore,
    loadTopScores,
    loadLocalFallbackScores,
    mountWidget
  };
}

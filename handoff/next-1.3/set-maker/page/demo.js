// The working sliders. Six pieces, two sides, four settings. The drawing itself is in paint.js.
{
  const $ = id => document.getElementById(id), IDS = "KQRBNP", NAMES = { K: "King", Q: "Queen", R: "Rook", B: "Bishop", N: "Knight", P: "Pawn" };
  const READY = {
    "Plain": { color: 0, outline: 0, glow: 0, size: 60 },
    "Moonlit": { color: 65, outline: 12, glow: 60, size: 60 },
    "Sea glow": { color: 58, outline: 30, glow: 35, size: 60 },
    "Old gold": { color: 18, outline: 20, glow: 0, size: 60 },
  };
  const board = $("board"), ctx = board.getContext("2d"), pics = {};
  let whole = true, at = "N", past = [], look = Object.fromEntries([...IDS].map(p => [p, { ...READY["Sea glow"] }]));
  const make = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });

  // Slider numbers, 0 to 100, turned into the settings paint() takes.
  const settings = (l, dark) => {
    const hue = l.color < 8 ? null : Math.round((l.color - 8) * 3.9), tint = hue == null ? 220 : hue;
    return { hue, amount: .85, outline: l.outline / 100, glow: l.glow / 100 * (dark ? .55 : 1), size: .7 + l.size / 250, dark,
      line: dark ? `hsl(${tint} 28% 62%)` : `hsl(${tint} 60% 94%)`, light: `hsl(${tint} 90% 80%)` };
  };
  const draw = () => {
    const s = board.width / 6;
    ctx.clearRect(0, 0, board.width, board.height);
    for (let row = 0; row < 2; row++) [...IDS].forEach((p, i) => ctx.drawImage(pics[(row + i) % 2 ? "stone_dark" : "stone_light"], i * s, row * s, s, s));
    for (let row = 0; row < 2; row++) [...IDS].forEach((p, i) => paint(ctx, pics[p + (row ? "w" : "b")], (i + .07) * s, (row + .07) * s, s * .86, settings(look[p], !row), make));
    if (!whole) { const i = IDS.indexOf(at); ctx.strokeStyle = "#dcd3ee"; ctx.lineWidth = 5; ctx.strokeRect(i * s + 3, 3, s - 6, s * 2 - 6); }
  };
  const say = { color: v => v < 8 ? "None" : [[25, "Red"], [65, "Gold"], [150, "Green"], [185, "Jade"], [215, "Sea"], [255, "Blue"], [310, "Violet"], [999, "Rose"]].find(([h]) => (v - 8) * 3.9 < h)[1],
    outline: v => v < 3 ? "None" : v < 45 ? "Thin" : "Bold", glow: v => v < 3 ? "None" : v < 50 ? "Soft" : "Bright", size: v => v < 45 ? "Small" : v < 75 ? "Normal" : "Large" };
  const show = () => {
    const l = look[whole ? "K" : at];
    for (const k in say) { $(k).value = l[k]; $(k + "-is").textContent = say[k](l[k]); }
    $("one").setAttribute("aria-pressed", !whole); $("all").setAttribute("aria-pressed", whole);
    $("one").textContent = whole ? "One piece" : NAMES[at];
    for (const b of document.querySelectorAll("#ready button")) b.setAttribute("aria-pressed", Object.keys(l).every(k => READY[b.textContent][k] === l[k]));
    $("undo").disabled = !past.length;
    draw();
  };
  const keep = () => { past.push(JSON.stringify(look)); if (past.length > 60) past.shift(); };
  const set = change => { for (const p of whole ? IDS : at) look[p] = { ...look[p], ...change }; show(); };

  $("ready").innerHTML = Object.keys(READY).map(n => `<button type="button">${n}</button>`).join("");
  $("ready").addEventListener("click", e => { const r = READY[e.target.textContent]; if (r && e.target.tagName === "BUTTON") { keep(); set(r); } });
  let held = false;
  for (const k in say) {
    $(k).addEventListener("input", e => { if (!held) { keep(); held = true; } set({ [k]: +e.target.value }); });
    $(k).addEventListener("change", () => { held = false; });
  }
  $("one").addEventListener("click", () => { whole = false; show(); });
  $("all").addEventListener("click", () => { whole = true; show(); });
  $("undo").addEventListener("click", () => { if (past.length) look = JSON.parse(past.pop()); held = false; show(); });
  board.addEventListener("click", e => {
    const r = board.getBoundingClientRect(); at = IDS[Math.max(0, Math.min(5, Math.floor((e.clientX - r.left) / r.width * 6)))]; whole = false; show();
  });
  const names = ["stone_light", "stone_dark", ...[...IDS].flatMap(p => [p + "w", p + "b"])];
  Promise.all(names.map(n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(pics[n] = i); i.onerror = no; i.src = `img/${n}.webp`; })))
    .then(show, () => { $("status").textContent = "The pieces didn't load. Reload the page to try again."; });
}

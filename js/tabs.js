// FretGrid tab catalog
//
// Add a song by pushing an object onto TABS. Two authoring formats:
//
// 1) Compact (preferred for hand-written tabs)
//    tab: "G2 | D0 G2 B3 | B1"
//    - beats separated by |
//    - notes in a beat are simultaneous (a chord / "position")
//    - tokens: string + fret, e.g. e0 (high E open), B3, G2, D0, A5, E3 (low E)
//    - lines starting with # are comments
//
// 2) ASCII (easy to paste from standard guitar tab)
//    ascii: `
//      e|--------1-|
//      B|3--1-3----|
//      G|2---------|
//      D|0---------|
//      A|----------|
//      E|----------|
//    `
//    Each column with a number is a position; stacked numbers are one chord.
//    | and - are ignored. Frets 10–12 occupy two characters.
//
// High E is "e", low E is "E". Board strings are e B G D A E (top → bottom).

(function (root) {
  const STRING_INDEX = {
    e: 0,
    B: 1, b: 1,
    G: 2, g: 2,
    D: 3, d: 3,
    A: 4, a: 4,
    E: 5
  };
  const STRING_LETTER = ["e", "B", "G", "D", "A", "E"];

  function parseToken(tok) {
    const m = String(tok).trim().match(/^([eEbBgGdDaA])(\d{1,2})$/);
    if (!m) {
      throw new Error("Invalid tab token '" + tok + "'. Use e.g. G2, e0, E3.");
    }
    const s = STRING_INDEX[m[1]];
    const f = +m[2];
    if (s == null || f < 0 || f > 12) {
      throw new Error("Token out of range: " + tok);
    }
    return { s, f };
  }

  function parseCompact(text) {
    const cleaned = String(text).split("\n")
      .filter((line) => !line.trim().startsWith("#"))
      .join(" ");
    const positions = [];
    for (const raw of cleaned.split("|")) {
      const tokens = raw.trim().split(/\s+/).filter(Boolean);
      if (!tokens.length) continue;
      const notes = tokens.map(parseToken);
      notes.sort(compareNotes);
      positions.push(dedupeNotes(notes));
    }
    return positions;
  }

  function parseAscii(text) {
    const lines = String(text).replace(/\r/g, "").split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const rows = [];
    for (const line of lines) {
      const m = line.match(/^([eEbBgGdDaA])\s*[|:]\s*(.*)$/);
      if (!m) continue;
      rows.push({ s: STRING_INDEX[m[1]], data: m[2] });
    }
    if (!rows.length) {
      throw new Error("ASCII tab needs lines like e|--0--3--|");
    }
    const width = Math.max(...rows.map((r) => r.data.length));
    const skip = new Set();
    const positions = [];
    for (let c = 0; c < width; c++) {
      if (skip.has(c)) continue;
      const notes = [];
      for (const row of rows) {
        const ch = row.data[c] || "";
        if (ch < "0" || ch > "9") continue;
        let f = +ch;
        const next = row.data[c + 1];
        if (next >= "0" && next <= "9") {
          f = f * 10 + +next;
          skip.add(c + 1);
        }
        if (f > 12) throw new Error("Fret " + f + " is beyond this board (0–12).");
        notes.push({ s: row.s, f });
      }
      if (notes.length) {
        notes.sort(compareNotes);
        positions.push(dedupeNotes(notes));
      }
    }
    return positions;
  }

  function parseTab(src) {
    const t = String(src).trim();
    if (/^[eEBGDA]\s*[|:]/m.test(t) && t.includes("\n")) return parseAscii(t);
    return parseCompact(t);
  }

  function compareNotes(a, b) {
    return a.s - b.s || a.f - b.f;
  }

  function dedupeNotes(notes) {
    const seen = new Set();
    const out = [];
    for (const n of notes) {
      const k = n.s + "-" + n.f;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(n);
    }
    return out;
  }

  function noteKey(n) {
    return n.s + "-" + n.f;
  }

  function formatPosition(notes) {
    return notes.map((n) => STRING_LETTER[n.s] + n.f).join(" ");
  }

  // One column per position: fret number or null for each string (0 = high E).
  function sheetColumns(positions) {
    return positions.map((notes) => {
      const col = [null, null, null, null, null, null];
      for (const n of notes) col[n.s] = n.f;
      return col;
    });
  }

  function samePosition(a, b) {
    if (a.length !== b.length) return false;
    const keys = new Set(a.map(noteKey));
    return b.every((n) => keys.has(noteKey(n)));
  }

  function compileSong(song) {
    const src = song.tab || song.ascii;
    if (!src) throw new Error("Song '" + song.id + "' needs tab or ascii.");
    const positions = parseTab(src);
    if (!positions.length) throw new Error("Song '" + song.id + "' has no positions.");
    return { id: song.id, title: song.title, artist: song.artist || "", positions };
  }

  // --- Catalog: add songs here ------------------------------------------------

  const TABS = [
    {
      id: "fingerstyle-d",
      title: "Fingerstyle in D",
      artist: "",
      // Transcribed from the attached TAB: pickup G2, then D-shape positions
      // (open D / G2 / B3), then the rest of the riff one column at a time.
      tab: `
        # pickup
        G2 |
        # bar 1
        D0 G2 B3 | B1 | B3 e1 |
        # bar 2
        e0 | G2 | e1 | G2 | G2 | e1 D0 |
        # bar 3 (repeat bar 1)
        D0 G2 B3 | B1 | B3 e1 |
        # bar 4
        e0 | G2 | e1 | G2 | G2 | D0 |
        # bar 5
        D0 G2 B3 | B1 | B3 | B0 |
        # bar 6
        G2 | B1 | D0 | B0 | G2 | B1 |
        # bar 7
        B3 | B3 | B3 | B0 | G0 | D3 G0 B0
      `
    },
    {
      id: "smoke-on-the-water",
      title: "Smoke on the Water",
      artist: "Deep Purple",
      tab: `
        # G5 - Bb5 - G5 - Bb5 - C5 - Bb5 - G5  (power chords on low E + A)
        E3 A5 | E6 A8 | E3 A5 | E6 A8 | E8 A10 | E6 A8 | E3 A5
      `
    },
    {
      id: "seven-nation-army",
      title: "Seven Nation Army",
      artist: "The White Stripes",
      tab: `
        A7 | A7 | A10 | A7 | A5 | A3 | A5 | A3 | A2
      `
    }
  ];

  function catalog() {
    return TABS.map(compileSong);
  }

  const api = {
    STRING_LETTER,
    parseTab,
    parseCompact,
    parseAscii,
    parseToken,
    noteKey,
    formatPosition,
    sheetColumns,
    samePosition,
    compileSong,
    catalog,
    TABS
  };

  root.FretGridTabs = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);

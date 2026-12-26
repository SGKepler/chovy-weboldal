// A Chovy-kártya rajzolója. UGYANEZ a kód rajzol a botban (kartyakep.js, GIF a Discordra) és a weboldalon (egérrel billegthető
// kártya), ezért csak sima canvas-műveletek vannak benne. A képeket és a betűket a hívó tölti be; az adatot a kartya.js adja.
// Betűk: Baloo 2 (SIL OFL 1.1). Kis képek: Twemoji (CC BY 4.0, https://github.com/jdecked/twemoji).
const KartyaRajz = (() => {
  const W = 560, H = 750, KEP = { x: 34, y: 112, w: 492, h: 350 };
  const BETUK = [500, 700, 800].flatMap((s) => [["latin", "K"], ["latin-ext", "Kx"]].map(([k, b]) => ({ nev: b + s, fajl: `betu-${k}-${s}.woff2` })));
  const IKONOK = ["ero", "kupa", "kard", "lang", "sziv", "shiny", "utazo", "szerencse", "vedo", "harcos", "kincs"];
  const SZIN = { // világos, alap, sötét
    "Közönséges": ["#e3e8ee", "#8b97a5", "#4b5563"], "Ritka": ["#a5d8ff", "#3b8fe0", "#1d3f7a"], "Epikus": ["#e3b8ff", "#a24be8", "#4a1d85"],
    "Legendás": ["#ffe3a3", "#ff9f1c", "#8a4300"], "Ultra Legendás": ["#ffc0cb", "#ff3b5c", "#7a0f2b"]
  };
  const ARANY = ["#fff6c9", "#f4c542", "#8f5e0a"]; // a Guardian kerete
  const SZETT = { utazo: "Utazó", szerencse: "Szerencse", vedo: "Védő", harcos: "Harcos", kincs: "Kincsvadász" };
  const TAU = Math.PI * 2;
  const MAX_JELVENY = 5; // ennyi fér el egymás alatt

  const betu = (px, s = 700) => `${px}px K${s}, Kx${s}, sans-serif`;
  function doboz(k, x, y, w, h, r) { k.beginPath(); k.roundRect(x, y, w, h, r); }
  function beleille(kep, w, h) { const a = Math.min(w / kep.width, h / kep.height); return [kep.width * a, kep.height * a]; }
  function kozepre(k, kep, x, y, w, h) { const [kw, kh] = beleille(kep, w, h); k.drawImage(kep, x + (w - kw) / 2, y + (h - kh) / 2, kw, kh); }
  function atmenet(k, x0, y0, x1, y1, szinek) { const g = k.createLinearGradient(x0, y0, x1, y1); szinek.forEach((s, i) => g.addColorStop(i / (szinek.length - 1), s)); return g; }
  // max: ha hosszabb lenne, kisebb betűvel írja, és ha úgy sem fér ki, levágja
  function szoveg(k, t, x, y, { px, s = 700, szin = "#fff", igazit = "left", max = 0 }) {
    t = String(t); k.font = betu(px, s);
    while (max && px > 16 && k.measureText(t).width > max) k.font = betu(--px, s);
    while (max && t.length > 1 && k.measureText(t).width > max) t = t.replace(/.…?$/u, "…");
    k.fillStyle = szin; k.textAlign = igazit; k.textBaseline = "alphabetic"; k.fillText(t, x, y);
    return k.measureText(t).width;
  }
  function szelesseg(k, t, px, s) { k.font = betu(px, s); return k.measureText(String(t)).width; }

  // Az átlátszó szél nélkül, hogy minden Chovy és tárgy egyforma nagynak látsszon
  function vagott(kep, vaszon) {
    const w = kep.width, h = kep.height, v = vaszon(w, h), k = v.getContext("2d"); k.drawImage(kep, 0, 0);
    const d = k.getImageData(0, 0, w, h).data; let x0 = w, x1 = -1, y0 = h, y1 = -1;
    for (let y = 0, i = 3; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (d[i] > 12) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) return v;
    const ki = vaszon(x1 - x0 + 1, y1 - y0 + 1); ki.getContext("2d").drawImage(v, -x0, -y0); return ki;
  }

  // --- Holo fóliák (kozmetika.js folia). p = a fény helye (0–1, körbeér), q = dőlés fel-le ---
  function foliaz(k, tipus, w, h, p, q = 0) {
    const TAU = Math.PI * 2, hullam = (x, e) => Math.pow(Math.max(0, Math.cos(TAU * x)), e);
    const veletlen = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
    const szin = (fok, a, l = 62) => `hsla(${((fok % 360) + 360) % 360},95%,${l}%,${a.toFixed(3)})`;
    k.save();
    k.globalCompositeOperation = "hard-light";
    if (tipus === "csik") { // átlós csíkok
      const sz = 15, db = Math.ceil((w + h) / sz);
      for (let i = 0; i < db; i++) {
        const a = 0.12 + 0.68 * hullam(i / 26 - p + q * 0.5, 2) * (i % 2 ? 1 : 0.45);
        k.fillStyle = szin(i * 14 + p * 360 + q * 120, a); const x = i * sz;
        k.beginPath(); k.moveTo(x, 0); k.lineTo(x + sz, 0); k.lineTo(x + sz - h, h); k.lineTo(x - h, h); k.fill();
      }
    } else if (tipus === "kullo") { // biciklküllők a közepétől
      const db = 72, cx = w / 2, cy = h * 0.48, R = w;
      for (let i = 0; i < db; i++) {
        const s = (i / db) * TAU, v = s + (TAU / db) * (i % 2 ? 1.02 : 0.6);
        const a = 0.08 + 0.8 * hullam((i / db) * 3 - p + q * 0.5, 2) * (0.55 + 0.45 * veletlen(i));
        k.fillStyle = szin((i / db) * 720 + p * 360 + q * 120, a);
        k.beginPath(); k.moveTo(cx, cy); k.lineTo(cx + Math.cos(s) * R, cy + Math.sin(s) * R); k.lineTo(cx + Math.cos(v) * R, cy + Math.sin(v) * R); k.fill();
      }
    } else if (tipus === "csillam") { // csillámpor: apró és nagyobb pettyek, csillagok
      k.globalCompositeOperation = "screen";
      const g = k.createLinearGradient(0, 0, w, h);
      for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, szin(i * 45 + p * 360 + q * 120, 0.08 + 0.5 * hullam(i / 8 - p + q * 0.5, 2), 50));
      k.fillStyle = g; k.fillRect(0, 0, w, h);
      k.globalCompositeOperation = "source-over";
      for (let i = 0; i < 320; i++) {
        const x = veletlen(i) * w, y = veletlen(i + 500) * h, r = 2 + Math.pow(veletlen(i + 900), 3) * 11;
        const a = hullam(veletlen(i + 300) + (x + y) / 700 - p + q * 0.5, 1.6); if (a < 0.03) continue;
        k.fillStyle = szin(veletlen(i + 70) * 360 + p * 360, a * 0.95, 82); k.beginPath();
        if (i % 3) k.arc(x, y, r * 0.75, 0, TAU);
        else for (let j = 0; j < 8; j++) { const rr = (j % 2 ? 0.28 : 1.5) * r, s = j * Math.PI / 4; k.lineTo(x + Math.cos(s) * rr, y + Math.sin(s) * rr); }
        k.fill();
      }
    } else if (tipus === "racs") { // gyémántrács: apró, külön-külön felvillanó rombuszok
      const m = 24;
      for (let sor = -1; sor <= (h / m) * 2 + 1; sor++) for (let o = -1; o <= w / m + 1; o++) {
        const x = o * m + (sor % 2 ? m / 2 : 0), y = sor * m / 2, i = sor * 57 + o;
        const a = 0.1 + 0.85 * hullam((x + y) / 520 - p + q * 0.5 + (veletlen(i) - 0.5) * 0.35, 3);
        k.fillStyle = szin((x - y) * 0.7 + p * 360 + q * 120, a, 60 + veletlen(i + 40) * 14); const r = m / 2 - 1;
        k.beginPath(); k.moveTo(x, y - r); k.lineTo(x + r, y); k.lineTo(x, y + r); k.lineTo(x - r, y); k.fill();
      }
    }
    k.restore();
  }

  // Ami nem mozog: keret, fejléc, számok, tárgyak, és a kép háttere
  function alapReteg(k, a, kepek, keret, sz) {
    const ik = kepek.ikon;
    doboz(k, 0, 0, W, H, 34); k.fillStyle = atmenet(k, 0, 0, W, H, [keret[0], keret[1], keret[2], keret[1], keret[0]]); k.fill();
    doboz(k, 13, 13, W - 26, H - 26, 24); k.fillStyle = atmenet(k, 0, 0, 0, H, [sz[2], "#1d1730", "#14101f"]); k.fill();
    k.lineWidth = 2; k.strokeStyle = "rgba(255,255,255,.28)"; k.stroke();

    const eroSzel = szoveg(k, a.ero, W - 34, 86, { px: 62, s: 800, igazit: "right" });
    k.drawImage(ik.ero, W - 34 - eroSzel - 44, 42, 40, 40);
    const max = W - 68 - eroSzel - 58;
    szoveg(k, a.nev ?? a.faj, 36, 66, { px: 40, s: 800, max });
    szoveg(k, `${a.nev ? a.faj + " · " : ""}gazdája ${a.gazda}`, 36, 95, { px: 24, s: 500, szin: "#d9cdec", max });

    const szamok = [["kupa", a.hely ? `${a.hely}.` : "–", "hely"], ["kard", a.gyozelem, "győzelem"], ["lang", a.stream, "stream sorban"], ["sziv", a.oleles, "ölelés"]];
    const cw = KEP.w / szamok.length;
    szamok.forEach(([kep, n, felirat], i) => {
      const kx = KEP.x + cw * (i + 0.5), w = szelesseg(k, n, 34, 800), x = kx - (w + 35) / 2;
      k.drawImage(ik[kep], x, 485, 29, 29); szoveg(k, n, x + 35, 512, { px: 34, s: 800 });
      szoveg(k, felirat, kx, 538, { px: 21, s: 500, szin: "#c9bddd", igazit: "center", max: cw - 8 });
      if (i) { k.fillStyle = "rgba(255,255,255,.16)"; k.fillRect(KEP.x + cw * i - 1, 488, 2, 48); }
    });

    const db = Math.max(a.helyek ?? 4, a.targyak.length), res = 10, tw = (KEP.w - res * (db - 1)) / db;
    for (let i = 0; i < db; i++) {
      const t = a.targyak[i], x = KEP.x + i * (tw + res), y = 556;
      doboz(k, x, y, tw, 118, 16);
      if (!t) { k.setLineDash([7, 7]); k.lineWidth = 2; k.strokeStyle = "rgba(255,255,255,.22)"; k.stroke(); k.setLineDash([]); continue; }
      const ts = SZIN[t.ritkasag] ?? SZIN["Közönséges"];
      k.fillStyle = atmenet(k, 0, y, 0, y + 118, [ts[2], "#1a1428"]); k.fill(); k.lineWidth = 3; k.strokeStyle = ts[1]; k.stroke();
      if (kepek.targyak[i]) kozepre(k, kepek.targyak[i], x + 8, y + 10, tw - 16, 68);
      szoveg(k, `+${t.ero}`, x + tw / 2, y + 108, { px: 28, s: 800, szin: "#8dffb0", igazit: "center" });
    }

    let x = 36;
    for (const s of a.szettek) {
      if (ik[s]) k.drawImage(ik[s], x, 688, 26, 26);
      x += 33 + szoveg(k, a.szettek.length > 1 ? SZETT[s] : `${SZETT[s]} szett`, x + 33, 711, { px: 25, szin: "#8dffb0" }) + 16;
    }
    if (a.exp) {
      const w = szoveg(k, `+${a.exp}%${a.szettek.length > 1 ? "" : " expedíció"}`, W - 36, 711, { px: 25, szin: "#ffe08a", igazit: "right", max: W - 36 - 33 - x });
      k.drawImage(ik.utazo, W - 36 - w - 33, 688, 26, 26);
    }

    k.save(); doboz(k, KEP.x, KEP.y, KEP.w, KEP.h, 18); k.clip(); k.translate(KEP.x, KEP.y);
    const cx = KEP.w / 2, cy = KEP.h * 0.48, g = k.createRadialGradient(cx, cy, 20, cx, cy, KEP.w * 0.62);
    g.addColorStop(0, sz[0]); g.addColorStop(0.42, sz[1]); g.addColorStop(1, sz[2]); k.fillStyle = g; k.fillRect(0, 0, KEP.w, KEP.h);
    k.fillStyle = "rgba(255,255,255,.13)";
    for (let i = 0; i < 14; i++) {
      const s = (i / 14) * TAU; k.beginPath(); k.moveTo(cx, cy);
      k.lineTo(cx + Math.cos(s) * 600, cy + Math.sin(s) * 600); k.lineTo(cx + Math.cos(s + 0.2) * 600, cy + Math.sin(s + 0.2) * 600); k.fill();
    }
    k.restore();
  }

  function cimke(k, t, x, sz, ikon, fel = 0) { // kis tábla a kép alsó szélén; x < 0: a jobb szélhez igazítva
    const w = szelesseg(k, t, 24, 700) + 32 + (ikon ? 30 : 0), bal = x < 0 ? KEP.x + KEP.w + x - w : KEP.x + x, y = KEP.y + KEP.h - 21 - fel;
    doboz(k, bal, y, w, 38, 19); k.fillStyle = sz[2]; k.fill(); k.lineWidth = 3; k.strokeStyle = sz[1]; k.stroke();
    if (ikon) k.drawImage(ikon, bal + 14, y + 7, 24, 24);
    szoveg(k, t, bal + 16 + (ikon ? 30 : 0), y + 27, { px: 24 });
    return w;
  }

  // A mozgó képek fölött: keret, feliratok, jelvények, a Guardian táblája
  function felsoReteg(k, a, kepek, keret, sz) {
    doboz(k, KEP.x, KEP.y, KEP.w, KEP.h, 18); k.lineWidth = 4; k.strokeStyle = keret[1]; k.stroke();
    const w = cimke(k, `${a.shiny ? "Shiny · " : ""}${a.ritkasag} · ${a.szint}`, 14, sz, a.shiny ? kepek.ikon.shiny : null);
    if (a.sorozat) cimke(k, `${a.sorozat} sorban`, -14, ["", "#e8a13a", "#4a2a08"], kepek.ikon.kard, w > KEP.w - 220 ? 46 : 0); // hosszú szalagnál fölé kerül
    const g = a.guardian;
    kepek.jelvenyek.forEach((kep, i) => { // egymás alatt a bal szélen, hogy a Chovyt ne takarják (a Chovy helye: lent, a rajz()-ban)
      const x = KEP.x + 38, y = KEP.y + 40 + i * 58;
      k.fillStyle = "rgba(74,58,112,.9)"; k.beginPath(); k.arc(x, y, 25, 0, TAU); k.fill(); k.lineWidth = 2; k.strokeStyle = "rgba(255,255,255,.55)"; k.stroke(); kozepre(k, kep, x - 18, y - 18, 36, 36);
    });
    if (!g) return;
    const gx = KEP.x + KEP.w - 206, gy = KEP.y + 14;
    doboz(k, gx, gy, 192, 66, 16); k.fillStyle = "rgba(28,18,8,.84)"; k.fill(); k.lineWidth = 2.5; k.strokeStyle = ARANY[1]; k.stroke();
    k.drawImage(kepek.ikon.vedo, gx + 10, gy + 8, 22, 22);
    szoveg(k, "Guardian", gx + 38, gy + 27, { px: 22, szin: ARANY[1] });
    szoveg(k, `+${g.plusz}`, gx + 182, gy + 27, { px: 22, s: 800, szin: "#8dffb0", igazit: "right" });
    szoveg(k, g.nev ?? g.faj, gx + 12, gy + 54, { px: 23, max: 170 });
  }

  const CSILLAGOK = Array.from({ length: 16 }, (_, i) => ({ x: (i * 137.5) % KEP.w, y: (i * 83.3) % KEP.h, r: 4 + (i % 4) * 2, f: (i / 16) * 7 }));
  function csillag(k, x, y, r) { k.beginPath(); for (let i = 0; i < 8; i++) { const q = i % 2 ? r * 0.28 : r, s = (i * Math.PI) / 4; k.lineTo(x + Math.cos(s) * q, y + Math.sin(s) * q); } k.fill(); }
  function lebeg(k, kep, kx, ky, w, h, t, fazis, ki) { // a hurok végén ugyanott van, mint az elején
    const s = Math.sin(TAU * t + fazis), [iw, ih] = beleille(kep, w, h);
    k.fillStyle = `rgba(20,8,40,${0.34 - s * 0.07})`; k.beginPath(); k.ellipse(kx, KEP.y + KEP.h - 27, iw * (0.33 - s * 0.025), 11, 0, 0, TAU); k.fill();
    k.save(); k.translate(kx, ky - s * ki); k.rotate(Math.sin(TAU * t + fazis + 1) * 0.018); k.drawImage(kep, -iw / 2, -ih / 2, iw, ih); k.restore();
  }

  // A Twitch mod- és VIP-jelvénye telt négyzet: lekerekített sarkokkal kerül a kártyára
  const NEGYZETES = /3267646d-33f0-4b17-b3df-f923a41db1d0|b817aba4-fad8-49e2-b88a-7cc744dfa6ec/;
  function kerekit(kep, vaszon) {
    const v = vaszon(108, 108), k = v.getContext("2d");
    doboz(k, 0, 0, 108, 108, 26); k.clip(); k.drawImage(kep, 0, 0, 108, 108);
    return v;
  }

  // kepek: { chovy, tars, targyak: [], jelvenyek: [], ikon: {} } (a hiányzó tárgy- vagy jelvénykép null); vaszon(w, h) → új canvas
  function keszit(a, kepek, vaszon) {
    const g = a.guardian && kepek.tars ? a.guardian : null, sz = SZIN[a.ritkasag] ?? SZIN["Közönséges"], keret = g ? ARANY : sz;
    let chovy = vagott(kepek.chovy, vaszon);
    if (a.shiny && !a.shinyKep) { // nincs saját shiny képe: színeltolás, mint a weboldalon
      const v = vaszon(chovy.width, chovy.height), k = v.getContext("2d"); k.filter = "hue-rotate(150deg) saturate(135%)"; k.drawImage(chovy, 0, 0); chovy = v;
    }
    const kesz = { ...kepek, jelvenyek: kepek.jelvenyek.map((x, i) => (x && NEGYZETES.test(a.jelvenyek?.[i]) ? kerekit(x, vaszon) : x)).filter(Boolean).slice(0, MAX_JELVENY), targyak: kepek.targyak.map((x) => x && vagott(x, vaszon)) }, tars = g ? vagott(kepek.tars, vaszon) : null;
    const reteg = (f) => { const v = vaszon(W, H); f(v.getContext("2d"), { ...a, guardian: g }, kesz, keret, sz); return v; };
    const alap = reteg(alapReteg), felso = reteg(felsoReteg);
    // t: a lebegés (0–1, körbeér); p, q: a fólia fénye; dx, dy: dőlés (−0,5–0,5) a weboldalon; folia: a megmutatandó fólia
    return function rajz(k, { t = 0, p = t, q = 0, dx = 0, dy = 0, folia = a.kozmetika?.folia } = {}) {
      k.clearRect(0, 0, W, H); k.drawImage(alap, 0, 0);
      k.save(); doboz(k, KEP.x, KEP.y, KEP.w, KEP.h, 18); k.clip();
      if (folia) { k.save(); k.translate(KEP.x, KEP.y); foliaz(k, folia, KEP.w, KEP.h, p, q); k.restore(); }
      for (const c of CSILLAGOK) {
        const e = Math.sin(TAU * t + c.f); if (e <= 0) continue;
        k.globalAlpha = e * 0.85; k.fillStyle = "#fff"; csillag(k, KEP.x + c.x, KEP.y + c.y, c.r * (0.6 + e * 0.6));
      }
      k.globalAlpha = 1;
      const ky = KEP.y + KEP.h / 2 - 12;
      const oszlop = kesz.jelvenyek.length > 0; // a jelvényoszlop mellett kicsit jobbra és kisebben áll a páros
      if (tars) lebeg(k, tars, KEP.x + KEP.w * (oszlop ? 0.805 : 0.775) - dx * 9, ky + 22 - dy * 6, oszlop ? 172 : 190, 190, t, Math.PI * 0.8, 6);
      if (tars) lebeg(k, chovy, KEP.x + (oszlop ? 204 : KEP.w * 0.335) - dx * 16, ky - dy * 10, oszlop ? 256 : 300, 292, t, 0, 8);
      else lebeg(k, chovy, W / 2 - dx * 16, ky - dy * 10, 340, 304, t, 0, 8);
      k.restore(); k.drawImage(felso, 0, 0);
      if (g) { // fénycsík az arany kereten
        k.save(); k.beginPath(); k.roundRect(0, 0, W, H, 34); k.roundRect(13, 13, W - 26, H - 26, 24); k.clip("evenodd");
        const x = -300 + (t % 1) * (W + H + 600), f = k.createLinearGradient(x - 110, 0, x, 110);
        f.addColorStop(0, "rgba(255,255,255,0)"); f.addColorStop(0.5, "rgba(255,255,255,.95)"); f.addColorStop(1, "rgba(255,255,255,0)");
        k.fillStyle = f; k.fillRect(0, 0, W, H); k.restore();
      }
    };
  }
  return { W, H, BETUK, IKONOK, MAX_JELVENY, SZIN, foliaz, keszit };
})();
if (typeof module !== "undefined") module.exports = KartyaRajz;

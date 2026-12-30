#!/usr/bin/env node
/*
 * Grup verisi üretici: ilçeleri verdiğiniz tanıma göre birleştirir, haritanın "groups"
 * seçeneğiyle kullanılan veri dosyasını yazar. Yalnızca Node.js ister, başka bağımlılığı yoktur.
 *
 *   node araclar/grup-uret.js tanim.json cikti.js [veri-klasoru]
 *
 * tanim.json:
 *   { "level": "satis-bolgeleri",
 *     "items": [ { "code": "a", "name": "A Bölgesi", "members": ["34-adalar", "34-kadikoy"] },
 *                { "code": "b", "name": "B Bölgesi", "members": "6", "label": "B", "fill": "#cde" } ] }
 *
 * members: ilçe kodları ve/veya plakalar (ilin bütün ilçeleri). label: haritadaki yazı ya da
 * {text, x, y, fontsize}. Tanımadığı alanları çıktıya aynen geçirir.
 *
 * Komşu ilçeler ortak sınırda aynı noktaları kullanır. Bu yüzden birleştirme geometri hesabı
 * istemez: iki üyenin paylaştığı kenarlar silinir, kalanlar uç uca eklenir.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const KAT = 10;   // koordinatlar 0,1 birime yuvarlıdır; tam sayıyla çalışmak yuvarlama hatasını önler

function veriOku(klasor) {
  const ortam = { window: {} };
  for (const ad of ['iller', 'ilceler']) {
    vm.runInNewContext(fs.readFileSync(path.join(klasor, ad + '.js'), 'utf8'), ortam);
  }
  return ortam.window.TurkiyeHaritasiVeri;
}

// "M..l..z" yolu -> halkalar [[ [x, y], ... ], ...]
function halkalar(d) {
  const sonuc = [];
  let x = 0, y = 0;
  for (const [, bas, kalan] of d.matchAll(/M([^l]+)l([^z]+)z/g)) {
    const sayilar = (m) => m.match(/[-+]?(?:\d+\.?\d*|\.\d+)/g).map((n) => Math.round(n * KAT));
    [x, y] = sayilar(bas);
    const halka = [[x, y]], farklar = sayilar(kalan);
    for (let i = 0; i < farklar.length; i += 2) halka.push([x += farklar[i], y += farklar[i + 1]]);
    const son = halka[halka.length - 1];
    if (son[0] === halka[0][0] && son[1] === halka[0][1]) halka.pop();
    sonuc.push(halka);
  }
  if (sonuc.length !== (d.match(/z/g) || []).length) throw new Error('beklenmeyen yol biçimi: ' + d.slice(0, 40));
  return sonuc;
}

// İşaretli alan (0,1 birim karesi)
function alan(halka) {
  return halka.reduce((t, [x, y], i) => {
    const [x2, y2] = halka[(i + 1) % halka.length];
    return t + x * y2 - x2 * y;
  }, 0) / 2;
}
const toplamAlan = (hs) => Math.abs(hs.reduce((t, h) => t + alan(h), 0));

function birlestir(tumHalkalar) {
  const kenarlar = new Map();            // "x,y" -> oradan çıkan kenarların uçları
  const anahtar = (p) => p[0] + ',' + p[1];
  const sil = (a, b) => {
    const cikan = kenarlar.get(anahtar(a)) || [], i = cikan.findIndex((p) => p[0] === b[0] && p[1] === b[1]);
    if (i >= 0) cikan.splice(i, 1);
    return i >= 0;
  };
  for (const halka of tumHalkalar) {
    halka.forEach((a, i) => {
      const b = halka[(i + 1) % halka.length];
      if (sil(b, a)) return;             // komşu aynı kenarı ters yönde geçer: iç sınır
      if (!kenarlar.has(anahtar(a))) kenarlar.set(anahtar(a), []);
      kenarlar.get(anahtar(a)).push(b);
    });
  }
  const sonuc = [];
  for (const [ilk, cikan] of kenarlar) {
    while (cikan.length) {
      const halka = [ilk.split(',').map(Number)];
      let onceki = halka[0], p = cikan.pop();
      while (anahtar(p) !== ilk) {
        halka.push(p);
        // Halkaların değdiği noktada en keskin dönüş seçilir: halkalar birbirine dolanmaz
        const yon = Math.atan2(onceki[1] - p[1], onceki[0] - p[0]), secenekler = kenarlar.get(anahtar(p));
        const aci = (q) => (Math.atan2(q[1] - p[1], q[0] - p[0]) - yon + 4 * Math.PI) % (2 * Math.PI);
        secenekler.sort((a, b) => aci(a) - aci(b));
        onceki = p;
        p = secenekler.shift();
      }
      sonuc.push(halka);
    }
  }
  return sonuc.sort((a, b) => Math.abs(alan(b)) - Math.abs(alan(a)));
}

function yolYaz(hs) {
  const sayi = (n) => String(n / KAT).replace(/^(-?)0\./, '$1.');
  const cift = (x, y) => sayi(x) + (y < 0 ? '' : ' ') + sayi(y);
  return hs.map((h) => 'M' + cift(...h[0]) + 'l' + h.slice(1).map(([x, y], i) => cift(x - h[i][0], y - h[i][1]))
    .reduce((s, c) => s + (s && c[0] !== '-' ? ' ' : '') + c, '') + 'z').join('');
}

// ---- Yazının yeri: grubun en büyük parçasında, yazının sığdığı en büyük punto ----------
function iceride(hs, x, y) {
  let ic = false;
  for (const h of hs) {
    for (let i = 0, j = h.length - 1; i < h.length; j = i++) {
      const [x1, y1] = h[i], [x2, y2] = h[j];
      if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) ic = !ic;
    }
  }
  return ic;
}

function kenaraUzaklik(hs, x, y) {
  let enAz = Infinity;
  for (const h of hs) {
    for (let i = 0, j = h.length - 1; i < h.length; j = i++) {
      const [x1, y1] = h[j], dx = h[i][0] - x1, dy = h[i][1] - y1;
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
      enAz = Math.min(enAz, Math.hypot(x - x1 - t * dx, y - y1 - t * dy));
    }
  }
  return enAz;
}

// Arial'e göre yaklaşık genişlik (punto başına)
function yaziEni(yazi) {
  return [...yazi].reduce((t, c) => t + (/[ .,ıiİIljtfr'-]/.test(c) ? 0.3 : /[A-ZÇĞÖŞÜmw]/.test(c) ? 0.72 : 0.56), 0);
}

function etiketYeri(hs, yazi) {
  // En büyük parça ve içindeki delikler
  const dis = hs[0], delikler = hs.slice(1).filter((h) => alan(h) * alan(dis) < 0 && iceride([dis], ...h[0]));
  const parca = [dis, ...delikler];
  const xs = dis.map((p) => p[0]), ys = dis.map((p) => p[1]);
  const [x1, x2, y1, y2] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const adim = Math.max(x2 - x1, y2 - y1) / 48, adaylar = [];
  for (let x = x1 + adim / 2; x < x2; x += adim) {
    for (let y = y1 + adim / 2; y < y2; y += adim) {
      if (iceride(parca, x, y)) adaylar.push({ x, y, bosluk: kenaraUzaklik(parca, x, y) });
    }
  }
  adaylar.sort((a, b) => b.bosluk - a.bosluk);
  for (let punto = 48; punto > 2; punto -= 0.5) {
    const en = yaziEni(yazi) * punto * KAT / 2, boy = punto * KAT * 0.42;   // yarım ölçüler
    const yer = adaylar.find(({ x, y }) => {
      for (let i = -4; i <= 4; i++) {
        for (const j of [-1, 0, 1]) if (!iceride(parca, x + en * i / 4, y + boy * j)) return false;
      }
      return true;
    });
    if (yer) return { x: (yer.x - en) / KAT, y: yer.y / KAT + punto * 0.35, fontsize: punto };
  }
  const p = adaylar[0] || { x: dis[0][0], y: dis[0][1] };
  return { x: p.x / KAT - yaziEni(yazi), y: p.y / KAT + 0.7, fontsize: 2 };
}

// ---- Üretim ---------------------------------------------------------------------------
/** tanım -> { metin: veri dosyası, rapor: [satır], uyari: [satır] }; tanım hatalıysa hata fırlatır */
function uret(tanim, klasor) {
  const { iller, ilceler } = veriOku(klasor);
  const rapor = [], uyari = [], sahip = new Map(), kodlar = new Set();
  const yuvarla = (n) => Math.round(n * 10) / 10;
  if (!/^[\w-]+$/.test(tanim.level || '')) throw new Error('"level" harf, rakam, "-" ve "_" içermeli.');

  const items = tanim.items.map((t) => {
    const kod = String(t.code), uyeler = [].concat(t.members).map(String);
    if (kodlar.has(kod)) throw new Error('kod iki kez geçiyor: ' + kod);
    kodlar.add(kod);
    const kayitlar = [];
    for (const u of uyeler) {
      const bulunan = ilceler.items.filter((i) => i.code === u || i.il === u);
      if (!bulunan.length) throw new Error(kod + ': bilinmeyen üye "' + u + '"');
      for (const i of bulunan) {
        if (sahip.has(i.code)) throw new Error(i.code + ' iki kez geçiyor: ' + sahip.get(i.code) + ' ve ' + kod);
        sahip.set(i.code, kod);
        kayitlar.push(i);
      }
    }
    const ortak = (alanAdi) => kayitlar.every((k) => k[alanAdi] === kayitlar[0][alanAdi]) ? kayitlar[0][alanAdi] : undefined;
    const il = ortak('il'), ilKaydi = iller.items.find((i) => i.code === (il || kayitlar[0].il));
    const butunIl = uyeler.length === 1 && uyeler[0] === il;

    const parcalar = kayitlar.flatMap((k) => halkalar(k.d));
    const hs = butunIl ? halkalar(ilKaydi.d) : birlestir(parcalar);
    if (Math.abs(toplamAlan(hs) - toplamAlan(parcalar)) > 0.5) throw new Error(kod + ': alan üyelerin toplamını tutmuyor');
    const delik = hs.filter((h) => alan(h) * alan(hs[0]) < 0).length;
    if (!butunIl) rapor.push(`${kod} (${t.name}): ${kayitlar.length} üye, ${hs.length - delik} parça, ${delik} delik`);

    const istek = typeof t.label === 'string' ? { text: t.label } : t.label || {};
    let label;
    if (butunIl && !istek.text) label = Object.assign({}, ilKaydi.label, istek);
    else {
      const yer = etiketYeri(hs, istek.text || t.name);
      label = Object.assign({ x: yuvarla(yer.x), y: yuvarla(yer.y), fontsize: yer.fontsize }, istek);
    }
    return Object.assign({}, t, {
      code: kod, il, bolge: ortak('bolge'), members: t.members,
      fill: t.fill || ilKaydi.fill, label, d: butunIl ? ilKaydi.d : yolYaz(hs)
    });
  });

  const acikta = ilceler.items.filter((i) => !sahip.has(i.code));
  if (acikta.length) uyari.push(`${acikta.length} ilçe hiçbir grupta değil: ${acikta.slice(0, 5).map((i) => i.code).join(', ')}…`);
  const metin = '/* ' + tanim.level + ' — ' + items.length + ' grup.' + (tanim.aciklama ? ' ' + tanim.aciklama.replace(/\*\//g, '') : '') +
    ' Sınırlar: Wikimedia Commons haritası, M. Dörrbecker (Chumwa) / © OpenStreetMap katkıcıları (ODbL); bkz. LISANS-ATIF.md.' +
    ' araclar/grup-uret.js ile üretilmiştir, elle düzenlemeyin. */\n' +
    '(window.TurkiyeHaritasiVeri = window.TurkiyeHaritasiVeri || {})[' + JSON.stringify(tanim.level) + '] = {\n' +
    '"level":' + JSON.stringify(tanim.level) + ',\n"viewBox":' + JSON.stringify(iller.viewBox) + ',\n"items":[\n' +
    items.map((i) => JSON.stringify(i)).join(',\n') + '\n]};\n';
  return { metin, rapor, uyari };
}

module.exports = { uret, halkalar, alan };

if (require.main === module) {
  const [tanimYolu, cikti, klasor] = process.argv.slice(2);
  if (!cikti) {
    console.error('Kullanım: node araclar/grup-uret.js tanim.json cikti.js [veri-klasoru]');
    process.exit(1);
  }
  try {
    const s = uret(JSON.parse(fs.readFileSync(tanimYolu, 'utf8')), klasor || path.join(__dirname, '..', 'veri'));
    fs.writeFileSync(cikti, s.metin);
    s.rapor.concat(s.uyari.map((u) => 'UYARI: ' + u), cikti + ' yazıldı').forEach((x) => console.log(x));
  } catch (e) {
    console.error('Hata: ' + e.message);
    process.exit(1);
  }
}

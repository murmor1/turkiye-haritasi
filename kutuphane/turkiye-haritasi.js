/*!
 * Türkiye Haritası — etkileşimli SVG harita kütüphanesi (bölge / il / ilçe)
 *
 * Kullanım:
 *   <div id="harita"></div>
 *   <script src="kutuphane/turkiye-haritasi.js"></script>
 *   <script>
 *     var map = TurkiyeHaritasi.create('#harita', {
 *       level: 'il',        // 'bolge' | 'il' | 'ilce'
 *       drill: true,        // ile tıklayınca ilçelerine in
 *       onClick: function (kayit) { console.log(kayit.code, kayit.name); }
 *     });
 *     map.set({ code: '6', bgcolor: 'yellow' });
 *     map.data({ '6': 12, '34': 40 }, { type: 'scale', domain: 'auto', colors: ['#deebf7', '#08519c'] });
 *   </script>
 *
 * Sunucu gerektirmez (file:// ile de çalışır), bağımlılığı yoktur.
 * Veri dosyaları (bolgeler.js, iller.js, ilceler.js) sayfaya önceden eklenmişse
 * harita create() içinde hemen çizilir; eklenmemişse kütüphane dataPath
 * klasöründen <script> ekleyerek kendisi yükler ve bitince "ready" bildirir.
 */
(function (global) {
  'use strict';

  // ---- Adlar: yeniden adlandırmak için yalnızca burayı değiştirin -------------
  var KUTUPHANE_ADI = 'TurkiyeHaritasi';       // global ad alanı
  var VERI_ADI = KUTUPHANE_ADI + 'Veri';       // veri dosyalarının yazdığı global nesne
  var SURUM = '0.3.0';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  // Seviyeye göre değişen varsayılanlar.
  // veri: global veri nesnesindeki anahtar (dosya adı da budur), sinir: çizgi kalınlığı (px),
  // enAzEtiket: bundan küçük görünecek etiketler gizlenir (px)
  var SEVIYELER = {
    bolge: { veri: 'bolgeler', sinir: 1, enAzEtiket: 4 },
    il: { veri: 'iller', sinir: 0.5, enAzEtiket: 4 },
    ilce: { veri: 'ilceler', sinir: 0.3, enAzEtiket: 7 }
  };
  // "groups" seçeneğiyle eklenen seviyeler; veri anahtarı (ve dosya adı) seviyenin adıdır
  var GRUP_SEVIYESI = { sinir: 0.5, enAzEtiket: 4, grup: true };

  var VARSAYILAN = {
    level: 'il',               // 'bolge' | 'il' | 'ilce' | "groups" içindeki bir seviye (verilmez de il/bolge verilirse ondan çıkarılır)
    il: null,                  // '35' -> yalnızca o ilin ilçeleri
    bolge: null,               // '3'  -> yalnızca o bölgenin illeri ya da ilçeleri
    drill: false,              // true: il -> ilçe (ve grup -> ilçe), 'bolge': bölge -> il -> ilçe
    backButton: true,          // drill açıkken geri düğmesi; false = yok, metin = düğme yazısı
    animation: 450,            // görünüm geçişi süresi (ms); 0 ya da false = kapalı
    hoverColor: 'red',         // üzerine gelinen kaydın rengi; false = vurgulama yok
    hoverLabelColor: '#fff',   // üzerine gelinen kaydın etiket rengi
    shadow: true,              // haritaya ve etiketlere gölge
    labels: true,              // adlar görünsün mü
    minLabelPx: null,          // ekranda bundan küçük etiketler gizlenir; null = seviyeye göre (4 / 4 / 7)
    maxLabelPx: null,          // yakınlaşınca etiketin en çok büyüyeceği boy; null = dar kapsamda 20
    fontFamily: 'Arial, Helvetica, sans-serif',
    colors: 'original',        // 'original' | 'bolge' (bölge renkleri) | tek renk ('#5c9cca')
    borderColor: '#666',
    borderWidth: null,         // ekran pikseli; null = seviyeye göre
    parentBorders: true,       // ilçe haritasında il sınırlarını kalın çiz
    regionBorders: false,      // il/ilçe haritasında bölge sınırlarını kalın çiz
    parentBorderColor: '#444',
    parentBorderWidth: 1,      // bölge sınırları bunun iki katıdır
    labelColor: '#000',
    autoLabelColor: true,      // veriyle boyananda yazı okunmuyorsa siyah/beyaz yap; 'all' = set() ile boyananda da; false = kapalı
    keyboard: false,           // Tab ile gezinme, Enter/Boşluk ile tıklama
    dataPath: null,            // veri klasörü; null = kütüphane dosyasına göre ../veri/
    data: null,                // dosya yerine veri: {viewBox, items} ya da {bolgeler, iller, ilceler}
    groups: null,              // kendi seviyeleriniz: veri dosyasının adı ya da {level, viewBox, items}; dizi olabilir
    grup: null,                // yalnızca bu grubun ilçeleri
    grupSeviyesi: null,        // grubun seviyesi; null = "groups" içindeki ilk seviye
    values: null,              // kayıtlara bağlanan değerler; map.data(values, rule) ile aynı
    rule: null,                // değerlerin renk kuralı; bkz. Harita.prototype.data
    dataTransition: 300,       // değerler yenilenince renk geçişi (ms); 0 = kapalı
    hoverMode: 'color',        // 'color' (hoverColor'a boya) | 'outline' (çerçeve) | 'brighten' (parlat)
    legend: false,             // true ya da {position, title, format, otherLabel, noDataLabel}
    tooltip: false,            // true ya da function (kayit) { return metin | Node; }
    selectable: false,         // tıklayınca seçme: true = tek, 'multi' = çok
    selectedStyle: null,       // seçim çerçevesi {color, width}; null = SECIM_STILI
    onClick: null,
    onEnter: null,
    onLeave: null,
    onSelect: null
  };

  var OLAYLAR = ['click', 'enter', 'leave', 'ready', 'error', 'viewchange', 'select'];

  var LEJANT = {
    position: 'bottom-left',   // 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'below' (haritanın altında)
    title: '',
    format: null,              // function (deger) { return metin; }
    otherLabel: 'Diğer',
    noDataLabel: 'Veri yok'
  };
  var SECIM_STILI = { color: '#111', width: 2.5 };

  // Desenler: 8×8 piksellik karo içindeki çizgi/nokta yolu
  var DESENLER = {
    'cizgi': 'M-2 2l4-4M0 8l8-8M6 10l4-4',
    'ters-cizgi': 'M-2 6l4 4M0 0l8 8M6-2l4 4',
    'kare': 'M0 4h8M4 0v8',
    'nokta': 'M4 4h0'
  };

  var TURKIYE_KUTUSU = [-32.088, -39.87, 5117.533, 2259.092];
  var YEDEK_RENK = '#ddd';     // rengi bilinmeyen kayıtlar

  // Veri klasörü, bu dosyanın adresinden bulunur; currentScript yalnızca yükleme anında doludur
  var VERI_KLASORU = (function () {
    var s = typeof document !== 'undefined' && document.currentScript;
    return s && s.src ? new URL('../veri/', s.src).href : 'veri/';
  })();

  // Gölge kökünün içindeki stil. Sayfanın CSS'i buraya ulaşamaz.
  // Öznitelikle (fill="...") verilen renkleri CSS kuralı ezdiği için,
  // set() ya da data() ile renk değişse bile .ustunde vurgusu her zaman kazanır.
  var STIL = [
    ':host{display:block}',
    '.cerceve{all:initial;display:block;position:relative}',
    'svg{all:initial;display:block;width:100%;height:auto;overflow:hidden;',
    '-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}',
    'svg.gecis{pointer-events:none}',
    'svg.gecis .etiketler{visibility:hidden}',
    'g[data-code]{cursor:pointer;outline:none}',
    'path{stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:10;vector-effect:non-scaling-stroke}',
    '.sinirlar{pointer-events:none;fill:none}',
    '.etiketler{pointer-events:none}',
    'text.kucuk{display:none}',
    'svg.vurgu g.ustunde>path:not(.desen){fill:var(--vurgu-rengi)}',
    'svg.vurgu text.ustunde{fill:var(--vurgu-etiket-rengi)}',
    'svg.parlat g.ustunde>path:not(.desen){filter:brightness(1.1);stroke:#222;stroke-width:1.5px}',
    'svg.veri-gecisi g[data-code]>path{transition:fill var(--veri-suresi) ease}',
    'g[data-code]:focus-visible>path:not(.desen){stroke:#0b57d0;stroke-width:3px}',
    '.desen,.cerceveler{pointer-events:none;fill:none}',
    'pattern path{vector-effect:none}',
    '.geri{all:initial;position:absolute;top:8px;left:8px;padding:6px 12px;cursor:pointer;',
    'font:14px Arial,Helvetica,sans-serif;color:#222;background:#fff;border:1px solid #999;border-radius:4px}',
    '.geri,.ileti{z-index:1}',
    '.geri:hover{background:#f0f0f0}',
    '.geri:focus-visible{outline:2px solid #0b57d0;outline-offset:1px}',
    '.ileti{all:initial;position:absolute;left:8px;bottom:8px;max-width:90%;padding:4px 8px;',
    'font:13px Arial,Helvetica,sans-serif;color:#555;background:rgba(255,255,255,.9);border-radius:4px}',
    '.ileti.hata{color:#a11;border:1px solid #d99}',
    '.lejant,.ipucu{all:initial;position:absolute;box-sizing:border-box;pointer-events:none;color:#222;',
    'font:12px/1.35 Arial,Helvetica,sans-serif;background:rgba(255,255,255,.92);border:1px solid #bbb;border-radius:4px}',
    '.lejant{max-width:45%;padding:6px 10px}',
    '.lejant>div{display:flex;align-items:center;gap:6px;margin-top:3px}',
    '.lejant>b{display:block}',
    '.lejant.altta{position:static;display:flex;flex-wrap:wrap;align-items:center;gap:4px 16px;max-width:none;margin-top:8px}',
    '.lejant.altta>div{margin:0}',
    '.lejant svg{flex:none;width:16px;height:12px;outline:1px solid rgba(0,0,0,.35)}',
    '.lejant i{flex:none;width:72px;height:10px;outline:1px solid rgba(0,0,0,.35)}',
    '.ipucu{left:0;top:0;z-index:2;width:max-content;max-width:min(280px,100%);padding:5px 9px;',
    'font-size:13px;white-space:pre-line;overflow-wrap:anywhere;box-shadow:0 1px 4px rgba(0,0,0,.3)}',
    '.geri[hidden],.ileti[hidden],.lejant[hidden],.ipucu[hidden]{display:none}'
  ].join('\n');

  // Aynı kapsayıcıya ikinci kez harita kurulursa eskisini kapatabilmek için
  var haritalar = new WeakMap();

  // ---- Yardımcılar -----------------------------------------------------------
  function var_mi(nesne, ad) {
    return nesne != null && typeof nesne[ad] !== 'undefined';
  }

  function hata(ileti) {
    return new Error(KUTUPHANE_ADI + ': ' + ileti);
  }

  function svgEl(ad, oznitelikler) {
    var el = document.createElementNS(SVG_NS, ad);
    for (var k in oznitelikler) el.setAttribute(k, oznitelikler[k]);
    return el;
  }

  function kapsayiciBul(hedef) {
    var el = typeof hedef === 'string' ? document.querySelector(hedef) : hedef;
    if (!el || el.nodeType !== 1) throw hata('kapsayıcı öğe bulunamadı: ' + hedef);
    return el;
  }

  function veriGecerli(v) {
    return !!v && Array.isArray(v.items) && !!v.viewBox;
  }

  // Aynı dosyayı birden çok harita isterse tek <script> eklenir
  var yuklenenler = {};

  function dosyaYukle(klasor, anahtar) {
    var adres = klasor.replace(/\/?$/, '/') + anahtar + '.js';
    if (yuklenenler[adres]) return yuklenenler[adres];
    var soz = new Promise(function (tamam, olmadi) {
      var s = document.createElement('script');
      s.charset = 'utf-8';
      s.src = adres;
      s.onload = function () {
        if (veriGecerli(global[VERI_ADI] && global[VERI_ADI][anahtar])) tamam();
        else olmadi(hata('veri dosyası beklenen biçimde değil: ' + adres));
      };
      s.onerror = function () {
        s.remove();
        olmadi(hata('veri dosyası yüklenemedi: ' + adres + ' — "dataPath" seçeneğini denetleyin.'));
      };
      document.head.appendChild(s);
    });
    yuklenenler[adres] = soz;
    soz.catch(function () { delete yuklenenler[adres]; });   // sonra yeniden denenebilsin
    return soz;
  }

  /** "groups" seçeneğini okur: hazır seviyelere eklenecek {seviye: {veri, sinir, enAzEtiket, grup, hazir}} */
  function gruplariOku(istek) {
    var sonuc = {};
    [].concat(istek || []).forEach(function (g) {
      var ad = typeof g === 'string' ? g : g && g.level;
      if (!/^[\w-]+$/.test(ad || '') || SEVIYELER.hasOwnProperty(ad)) {
        throw hata('"groups" için geçersiz seviye adı "' + ad + '". Harf, rakam, "-" ve "_" kullanın.');
      }
      if (typeof g !== 'string' && !veriGecerli(g)) {
        throw hata('"' + ad + '" grubu geçersiz. {level, viewBox, items} bekleniyor (bkz. araclar/grup-uret.js).');
      }
      sonuc[ad] = Object.assign({ veri: ad, hazir: typeof g === 'string' ? null : g }, GRUP_SEVIYESI);
    });
    return sonuc;
  }

  /**
   * İstenen görünümü {level, il, bolge} biçimine getirir ve denetler. Grup kapsamında
   * grup ve grupSeviyesi de bulunur. seviyeler: haritanın bütün seviyeleri
   */
  function gorunumYap(istek, ozelVeri, seviyeler) {
    var grup = istek.grup == null || istek.grup === '' ? null : String(istek.grup);
    var g = {
      level: istek.level || (istek.il != null || grup ? 'ilce' : 'il'),
      il: istek.il == null || istek.il === '' ? null : String(istek.il),
      bolge: istek.bolge == null || istek.bolge === '' ? null : String(istek.bolge)
    };
    if (!Object.prototype.hasOwnProperty.call(seviyeler, g.level)) {
      throw hata('bilinmeyen seviye "' + g.level + '". Geçerli seviyeler: ' + Object.keys(seviyeler).join(', ') + '.');
    }
    if (grup) {
      g.grup = grup;
      g.grupSeviyesi = istek.grupSeviyesi || Object.keys(seviyeler).find(function (s) { return seviyeler[s].grup; });
      if (!seviyeler[g.grupSeviyesi] || !seviyeler[g.grupSeviyesi].grup) {
        throw hata('"grup" kapsamı için seviyesi "groups" seçeneğinde tanımlı olmalı.');
      }
      if (g.level !== 'ilce') throw hata('"grup" kapsamı yalnızca level: "ilce" ile kullanılabilir.');
    }
    if (g.il && g.level !== 'ilce' && !seviyeler[g.level].grup) {
      throw hata('"il" kapsamı yalnızca level: "ilce" ile kullanılabilir.');
    }
    if (g.bolge && g.level === 'bolge') {
      throw hata('"bolge" kapsamı yalnızca level: "il" ya da "ilce" ile kullanılabilir.');
    }
    // Hazır veride kodlar bellidir; dosyanın yüklenmesini beklemeden uyar
    if (!ozelVeri) {
      if (g.il && !kodAraliginda(g.il, 81)) throw bilinmeyenKod('il', g.il);
      if (g.bolge && !kodAraliginda(g.bolge, 7)) throw bilinmeyenKod('bolge', g.bolge);
    }
    return g;
  }

  function kodAraliginda(kod, enCok) {
    return /^[1-9]\d?$/.test(kod) && Number(kod) <= enCok;
  }

  function bilinmeyenKod(alan, kod) {
    return alan === 'il'
      ? hata('bilinmeyen il kodu "' + kod + '". Geçerli kodlar: "1" – "81" (plaka, başında sıfır olmadan).')
      : hata('bilinmeyen bölge kodu "' + kod + '". Geçerli kodlar: "1" – "7".');
  }

  function ayniGorunum(a, b) {
    return a.level === b.level && a.il === b.il && a.bolge === b.bolge &&
      a.grup === b.grup && a.grupSeviyesi === b.grupSeviyesi;
  }

  /** Path verisinin sınır kutusu [x1,y1,x2,y2]; eğri içeren yollar için null. */
  function yolKutusu(d) {
    var parcalar = d.match(/[a-df-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || [];
    var x = 0, y = 0, basX = 0, basY = 0, komut = '', i = 0;
    var k = [Infinity, Infinity, -Infinity, -Infinity];
    while (i < parcalar.length) {
      if (/[a-z]$/i.test(parcalar[i])) {
        komut = parcalar[i++];
        if (komut === 'z' || komut === 'Z') { x = basX; y = basY; continue; }
      }
      var goreli = komut === komut.toLowerCase();
      switch (komut.toUpperCase()) {
        case 'M':
        case 'L':
          x = Number(parcalar[i++]) + (goreli ? x : 0);
          y = Number(parcalar[i++]) + (goreli ? y : 0);
          if (komut === 'M' || komut === 'm') { basX = x; basY = y; komut = goreli ? 'l' : 'L'; }
          break;
        case 'H': x = Number(parcalar[i++]) + (goreli ? x : 0); break;
        case 'V': y = Number(parcalar[i++]) + (goreli ? y : 0); break;
        default: return null;
      }
      if (x < k[0]) k[0] = x;
      if (y < k[1]) k[1] = y;
      if (x > k[2]) k[2] = x;
      if (y > k[3]) k[3] = y;
    }
    return k;
  }

  // set() değişikliklerini üst üste biriktirir (label ayrı birleştirilir)
  function birlestir(eski, yeni) {
    var s = Object.assign({}, eski, yeni);
    s.label = Object.assign({}, eski && eski.label, yeni.label);
    return s;
  }

  /** İlçe grubun içinde mi? Üyeler ilçe kodu ya da (bütün il için) plaka olabilir. */
  function uyeMi(grup, ilce) {
    var uyeler = [].concat(grup.members).map(String);
    return uyeler.indexOf(String(ilce.code)) >= 0 || uyeler.indexOf(String(ilce.il)) >= 0;
  }

  // ---- Veri katmanı: renk kuralı ----------------------------------------------
  function azHareket() {
    return !!global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  var tuval, cozulenler = new Map();

  // Herhangi bir CSS rengini [r, g, b] yapar (tarayıcıya çözdürerek); çözülemezse null
  function renkCoz(renk) {
    if (cozulenler.has(renk)) return cozulenler.get(renk);
    tuval = tuval || document.createElement('canvas').getContext('2d');
    // Geçersiz renk fillStyle'ı değiştirmez: iki ayrı başlangıç aynı sonucu veriyorsa renk geçerlidir
    var okunan = ['#000', '#fff'].map(function (bas) {
      tuval.fillStyle = bas;
      tuval.fillStyle = renk;
      return tuval.fillStyle;
    });
    var m = okunan[0] === okunan[1] && /^#(..)(..)(..)$|^rgba?\((\d+), (\d+), (\d+)/.exec(okunan[0]);
    var rgb = !m ? null : m[1]
      ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)]
      : [Number(m[4]), Number(m[5]), Number(m[6])];
    cozulenler.set(renk, rgb);
    return rgb;
  }

  function renkCozSart(renk) {
    var rgb = renkCoz(renk);
    if (!rgb) throw hata('renk çözülemedi: "' + renk + '".');
    return rgb;
  }

  // Göreli parlaklık (WCAG), 0–1
  function parlaklik(rgb) {
    var p = rgb.map(function (v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2];
  }

  function karsitlik(renk, zemin) {
    var a = renkCoz(renk), b = renkCoz(zemin);
    if (!a || !b) return Infinity;         // çözülemeyen renge karışma
    a = parlaklik(a) + 0.05;
    b = parlaklik(b) + 0.05;
    return Math.max(a, b) / Math.min(a, b);
  }

  // Zeminde okunan yazı rengi: istenen renk yetiyorsa o, yetmiyorsa siyah ya da beyazın iyisi
  function okunanRenk(istenen, zemin) {
    if (karsitlik(istenen, zemin) >= 4.5) return istenen;
    return karsitlik('#000', zemin) >= karsitlik('#fff', zemin) ? '#000' : '#fff';
  }

  function karistir(a, b, t) {
    return a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); });
  }

  function onaltilik(rgb) {
    return '#' + rgb.map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join('');
  }

  // Boş metin ve null sayı değildir (Number('') 0 verir)
  function sayi(v) {
    return v == null || v === '' || typeof v === 'boolean' ? NaN : Number(v);
  }

  // Değerin aralıktaki yeri, 0–1
  function oranla(v, aralik) {
    var en = aralik[1] - aralik[0];
    return en ? Math.min(1, Math.max(0, (v - aralik[0]) / en)) : 0;
  }

  function aralikBul(istek, satirlar, alan) {
    if (istek && istek !== 'auto') return istek.map(Number);
    var enAz = Infinity, enCok = -Infinity;
    (satirlar || []).forEach(function (s) {
      var v = sayi(s[alan]);
      if (!isFinite(v)) return;
      if (v < enAz) enAz = v;
      if (v > enCok) enCok = v;
    });
    return enAz > enCok ? [0, 1] : [enAz, enCok];
  }

  /** data() ile gelen satırlar: {kod: değer | satır} ya da [{code, value, ...}] -> Map(kod -> satır) */
  function satirlariOku(satirlar) {
    if (satirlar === null) return null;
    if (typeof satirlar !== 'object') throw hata('data() için nesne ya da dizi bekleniyor.');
    var sonuc = new Map();
    function ekle(kod, satir) {
      sonuc.set(String(kod), Object.assign({}, satir, { code: String(kod) }));
    }
    if (Array.isArray(satirlar)) {
      satirlar.forEach(function (s) { if (var_mi(s, 'code')) ekle(s.code, s); });
    } else {
      Object.keys(satirlar).forEach(function (kod) {
        var s = satirlar[kod];
        ekle(kod, s !== null && typeof s === 'object' ? s : { value: s });
      });
    }
    return sonuc;
  }

  /** Kuralı denetler, renkleri ve sayı aralıklarını önceden hesaplar. */
  function kuralHazirla(kural, satirlar, seviyeler) {
    var k = Object.assign({ noDataColor: '#e4e4e4', other: '#ccc' }, kural);
    if (k.level != null && !seviyeler.hasOwnProperty(k.level)) throw hata('bilinmeyen seviye "' + k.level + '".');
    if (k.type === 'scale') {
      if (!Array.isArray(k.colors) || k.colors.length < 2) throw hata('type: "scale" için "colors" en az iki renkli bir dizi olmalı.');
      k.renkler = k.colors.map(renkCozSart);
      k.aralik = aralikBul(k.domain, satirlar, 'value');
      k.steps = k.steps > 0 ? Math.floor(k.steps) : 0;
    } else if (k.type === 'category') {
      if (!k.colors || typeof k.colors !== 'object') throw hata('type: "category" için "colors" bir nesne olmalı: {deger: renk}.');
      if (k.intensity) {
        k.yogunluk = Object.assign({ min: 0.35 }, k.intensity);
        k.yogunluk.aralik = aralikBul(k.intensity.domain, satirlar, k.intensity.field);
        Object.keys(k.colors).forEach(function (a) { renkCozSart(k.colors[a]); });
        renkCozSart(k.other);
      }
    } else if (k.type != null) {
      throw hata('bilinmeyen kural türü "' + k.type + '". Geçerli türler: category, scale.');
    }
    [k.noDataPattern].concat(Object.keys(k.patterns || {}).map(function (a) { return k.patterns[a]; })).forEach(function (d) {
      if (d && !DESENLER.hasOwnProperty(d)) {
        throw hata('bilinmeyen desen "' + d + '". Geçerli desenler: ' + Object.keys(DESENLER).join(', ') + '.');
      }
    });
    return k;
  }

  // t (0–1) için renk; basamaklıysa t önce basamağına yuvarlanır
  function olcekRengi(k, t) {
    if (k.steps) t = k.steps === 1 ? 0 : Math.min(k.steps - 1, Math.floor(t * k.steps + 1e-9)) / (k.steps - 1);
    var yer = t * (k.renkler.length - 1), i = Math.min(k.renkler.length - 2, Math.floor(yer));
    return onaltilik(karistir(k.renkler[i], k.renkler[i + 1], yer - i));
  }

  // Yoğunluk azaldıkça renk beyaza yaklaşır; 1 = rengin kendisi
  function soldur(renk, t, enAz) {
    return onaltilik(karistir([255, 255, 255], renkCoz(renk), enAz + (1 - enAz) * t));
  }

  /** Satırın görünüşü {tur: 'veri' | 'diger' | 'bos', renk, desen} */
  function gorunusBul(k, satir) {
    var v = satir && satir.value, bos = { tur: 'bos', renk: k.noDataColor, desen: k.noDataPattern };
    if (k.type === 'scale') {
      v = sayi(v);
      return isFinite(v) ? { tur: 'veri', renk: olcekRengi(k, oranla(v, k.aralik)) } : bos;
    }
    if (v == null || v === '') return bos;
    var bilinen = Object.prototype.hasOwnProperty.call(k.colors, v), y = k.yogunluk;
    var renk = bilinen ? k.colors[v] : k.other;
    var n = y ? sayi(satir[y.field]) : NaN;
    return {
      tur: bilinen ? 'veri' : 'diger',
      renk: isFinite(n) ? soldur(renk, oranla(n, y.aralik), y.min) : renk,
      desen: k.patterns && Object.prototype.hasOwnProperty.call(k.patterns, v) ? k.patterns[v] : null
    };
  }

  // Dışarıya verilen kopya; satir: data() ile bağlanan değer satırı
  function kopya(d, satir) {
    var s = {
      code: d.code,
      name: d.name,
      bgcolor: d.bgcolor,
      borderwidth: d.borderwidth,
      bordercolor: d.bordercolor,
      display: d.display,
      label: Object.assign({}, d.label),
      level: d.level
    };
    if (d.il) s.il = d.il;
    if (d.bolge) s.bolge = d.bolge;
    if (d.merkez) s.merkez = true;
    if (d.members) s.members = [].concat(d.members);
    if (satir) {
      s.value = satir.value;
      s.datum = Object.assign({}, satir);
    }
    return s;
  }

  // ---- Harita ----------------------------------------------------------------
  function Harita(hedef, secenekler) {
    var o = this.options = Object.assign({}, VARSAYILAN, secenekler || {});
    var seviyeler = this._seviyeler = Object.assign({}, SEVIYELER, gruplariOku(o.groups));
    var d = o.data;
    if (d && !veriGecerli(d) && !veriGecerli(d.bolgeler) && !veriGecerli(d.iller) && !veriGecerli(d.ilceler)) {
      throw hata('"data" seçeneği geçersiz. {viewBox, items} ya da {bolgeler, iller, ilceler} bekleniyor.');
    }
    // Seviye açıkça verilmediyse kapsamdan çıkar (il: '35' -> ilçeler)
    var ilk = gorunumYap({
      level: secenekler && secenekler.level, il: o.il, bolge: o.bolge, grup: o.grup, grupSeviyesi: o.grupSeviyesi
    }, d, seviyeler);
    o.level = ilk.level;
    if (['color', 'outline', 'brighten'].indexOf(o.hoverMode) < 0) {
      throw hata('bilinmeyen hoverMode "' + o.hoverMode + '". Geçerli değerler: color, outline, brighten.');
    }
    var lejant = this._lejantAyari = o.legend ? Object.assign({}, LEJANT, o.legend) : null;
    if (lejant && !/^((top|bottom)-(left|right)|below)$/.test(lejant.position)) {
      throw hata('bilinmeyen legend.position "' + lejant.position + '".');
    }
    var satirlar = o.values == null ? null : satirlariOku(o.values);
    kuralHazirla(o.rule, satirlar, seviyeler);

    // Önce doğrula; hata olursa sayfaya dokunulmasın
    if (!this._eksikler(ilk).length) this._sec(ilk);
    var kapsayici = this.container = kapsayiciBul(hedef);

    // Bu kapsayıcıda eski bir harita varsa kapat
    var eski = haritalar.get(kapsayici);
    if (eski) eski.destroy();
    haritalar.set(kapsayici, this);

    /** Ekrandaki görünüm {level, il, bolge[, grup, grupSeviyesi]}; ilk çizime kadar null */
    this.view = null;
    this._kayitlar = new Map();            // kod -> { g, path, text, durum, ilk }
    this._dinleyiciler = {};
    this.off();
    this._ustunde = null;                  // imlecin altındaki kaydın kodu
    this._gecmis = [];                     // back() için önceki görünümler
    // Seviye başına tutulanlar; görünüm değişince kaybolmaz
    this._degisiklikler = {};              // set() ile verilenler
    this._katmanlar = {};                  // data() katmanı: verilen kural, hazırlanmış hali, kod -> satır
    this._secili = {};                     // seçili kodlar
    Object.keys(seviyeler).forEach(function (s) {
      this._degisiklikler[s] = {};
      this._katmanlar[s] = {};
      this._secili[s] = [];
    }, this);
    this._bekleyen = [];                   // hazır olmadan gelen set() çağrıları
    this._istenen = ilk;                   // son istenen görünüm; ilk çizimden önceki data()/select() buna işler
    this._istek = 0;                       // son görünüm isteğinin sırası; geciken yüklemeler elenir

    var self = this;
    /** Harita ilk kez çizilince çözülür, veri yüklenemezse reddedilir. */
    this.ready = new Promise(function (tamam, olmadi) {
      self._hazir = tamam;
      self._olmadi = olmadi;
    });
    this.ready.catch(function () {});      // dinlenmeyen ret konsola "uncaught" yazmasın

    this._iskeletKur();
    this._olaylariBagla();
    if (o.onClick) this.on('click', o.onClick);
    if (o.onEnter) this.on('enter', o.onEnter);
    if (o.onLeave) this.on('leave', o.onLeave);
    if (o.onSelect) this.on('select', o.onSelect);
    if (o.values != null || o.rule) this.data(o.values, o.rule);
    this._git(ilk);
  }

  // ---- Veri ------------------------------------------------------------------
  Harita.prototype._veri = function (seviye) {
    var d = this.options.data, anahtar = this._seviyeler[seviye].veri;
    if (this._seviyeler[seviye].hazir) return this._seviyeler[seviye].hazir;
    if (d) {
      if (Array.isArray(d.items)) {
        if ((d.level || this.options.level) === seviye) return d;
      } else if (veriGecerli(d[anahtar])) {
        return d[anahtar];
      }
    }
    var g = global[VERI_ADI] && global[VERI_ADI][anahtar];
    return veriGecerli(g) ? g : null;
  };

  // Görünüm için gereken ama henüz yüklenmemiş seviyeler. Kendi seviyesi şarttır;
  // renk ve kalın sınır için gereken üst seviyeler yüklenemezse onlarsız çizilir.
  Harita.prototype._eksikler = function (g) {
    var o = this.options, gerek = [g.level];
    if (g.grup) gerek.push(g.grupSeviyesi);
    if (g.level !== 'il' && g.level !== 'bolge' && (o.colors === 'original' || (o.parentBorders && !g.il))) gerek.push('il');
    if (g.level !== 'bolge' && (o.colors === 'bolge' || o.regionBorders)) gerek.push('bolge');
    return gerek.filter(function (s) { return !this._veri(s); }, this);
  };

  // Görünümün kapsamına giren kayıtlar; kapsam boşsa hata
  Harita.prototype._sec = function (g) {
    var grup = g.grup && this._ustKayit(g.grupSeviyesi, g.grup);
    if (g.grup && !grup) throw hata('"' + g.grupSeviyesi + '" seviyesinde "' + g.grup + '" kodlu grup yok.');
    var kayitlar = this._veri(g.level).items.filter(function (k) {
      return (!g.il || String(k.il) === g.il) && (!g.bolge || String(k.bolge) === g.bolge) && (!grup || uyeMi(grup, k));
    });
    if (!kayitlar.length && grup) throw hata('"' + g.grup + '" grubunun bu kapsamda ilçesi yok.');
    if (!kayitlar.length && g.il) throw bilinmeyenKod('il', g.il);
    if (!kayitlar.length && g.bolge) throw bilinmeyenKod('bolge', g.bolge);
    return kayitlar;
  };

  Harita.prototype._ustKayit = function (seviye, kod) {
    var veri = kod != null && this._veri(seviye);
    return veri ? veri.items.find(function (k) { return String(k.code) === String(kod); }) : null;
  };

  // ---- Görünüm değiştirme ----------------------------------------------------
  /**
   * show({level:'ilce', il:'35'}) — başka bir seviyeye/kapsama geçer.
   * Grup kapsamı: show({level:'ilce', grup:'kod', grupSeviyesi:'seviye'}).
   * Verilmeyen alanlar boş sayılır (önceki kapsam korunmaz).
   */
  Harita.prototype.show = function (gorunum) {
    if (!this.svg) return this;
    var g = gorunumYap(gorunum || {}, this.options.data, this._seviyeler);
    if (this.view && ayniGorunum(g, this.view)) {
      this._istek++;                       // yüklenmekte olan başka görünüm varsa vazgeç
      this._iletiYaz('');
    } else {
      this._git(g);
    }
    return this;
  };

  /** Bir önceki görünüme döner; önceki yoksa bir şey yapmaz. */
  Harita.prototype.back = function () {
    if (this.svg && this._gecmis.length) {
      var onceki = this._gecmis[this._gecmis.length - 1];
      this._git(onceki.gorunum, onceki);
    }
    return this;
  };

  // geri: back() ile dönülüyorsa geçmişteki kayıt { gorunum, kutu }
  Harita.prototype._git = function (g, geri) {
    var self = this, istek = ++this._istek;
    this._istenen = g;
    var eksik = this._eksikler(g);
    if (!eksik.length) {
      this._goster(g, this._sec(g), geri);
      return;
    }
    this._iletiYaz('Harita yükleniyor…');
    var klasor = this.options.dataPath || VERI_KLASORU;
    Promise.all(eksik.map(function (s) {
      var soz = dosyaYukle(klasor, self._seviyeler[s].veri);
      return s === g.level || s === g.grupSeviyesi ? soz : soz.catch(function (e) { console.warn(e.message); });
    })).then(function () {
      return self._gecerli(istek) ? self._sec(g) : null;
    }).then(function (kayitlar) {
      if (self._gecerli(istek)) self._goster(g, kayitlar, geri);
    }, function (e) {
      if (!self._gecerli(istek)) return;
      self._iletiYaz(e.message, true);
      self._olmadi(e);                     // harita daha önce çizildiyse etkisizdir
      self._yay('error', e);
    });
  };

  Harita.prototype._gecerli = function (istek) {
    return !!this.svg && istek === this._istek;
  };

  Harita.prototype._goster = function (g, kayitlar, geri) {
    var self = this, onceki = this.view, eskiKutu = this._kutu;
    this._gecisiBitir();
    this._ustundenAyril(null);             // enter/leave çiftleri dengeli kalsın
    if (!this.svg || (onceki && this.view !== onceki)) return;  // leave işleyicisi araya girdi
    this._iletiYaz('');

    var eskiKatman = this._katman;
    this.view = g;
    this._ipucuKapat();
    this._ciz(g, kayitlar);
    this._secimiCiz(this._secili[g.level]);  // bu görünümde olmayanlar seçimden düşer
    this._lejantCiz();
    var kutu = geri ? geri.kutu : this._kutuHesapla(g, kayitlar, onceki ? eskiKutu : null);
    this._golgeAyarla(kutu);
    this._desenleriAyarla(kutu);
    if (geri) this._gecmis.pop();
    else if (onceki) this._gecmis.push({ gorunum: onceki, kutu: eskiKutu });
    this._geriDugme.hidden = !(this.options.drill && this.options.backButton && this._gecmis.length);

    if (onceki) {
      // Klavye odağı silinecek katmandaysa kaybolmasın
      if (!this._geriDugme.hidden && eskiKatman.contains(this._kok.activeElement)) this._geriDugme.focus();
      this._gecisYap(eskiKatman, eskiKutu, kutu);
      this._yay('viewchange', Object.assign({}, g));
      return;
    }
    this._kutuAyarla(kutu);
    this._etiketleriAyarla();
    this._bekleyen.splice(0).forEach(function (c) { self.set(c); });
    this._hazir(this);
    // Veri baştan hazırsa create() henüz dönmedi; dinleyici eklenebilsin diye ertelenir
    Promise.resolve().then(function () { if (self.svg) self._yay('ready', self); });
  };

  // Kapsamı saran viewBox. İlk çizimde oran kapsama göre seçilir; sonraki geçişlerde
  // sayfa zıplamasın diye çerçevenin oranı korunur. Türkiye geneli hep aynı kutudur.
  Harita.prototype._kutuHesapla = function (g, kayitlar, eskiKutu) {
    var tum = this._veri(g.level).viewBox.split(/[\s,]+/).map(Number);
    if (!g.il && !g.bolge && !g.grup) return tum;
    var k = [Infinity, Infinity, -Infinity, -Infinity], self = this;
    kayitlar.forEach(function (kayit) {
      var b = yolKutusu(kayit.d);
      if (!b) {
        var r = self._kayitlar.get(String(kayit.code)).path.getBBox();
        b = [r.x, r.y, r.x + r.width, r.y + r.height];
      }
      k = [Math.min(k[0], b[0]), Math.min(k[1], b[1]), Math.max(k[2], b[2]), Math.max(k[3], b[3])];
    });
    var en = k[2] - k[0], boy = k[3] - k[1], pay = Math.max(en, boy) * 0.03;
    en += 2 * pay;
    boy += 2 * pay;
    var oran = eskiKutu ? eskiKutu[2] / eskiKutu[3] : Math.min(3.2, Math.max(1.4, en / boy));
    if (en / boy < oran) en = boy * oran; else boy = en / oran;
    return [(k[0] + k[2] - en) / 2, (k[1] + k[3] - boy) / 2, en, boy];
  };

  Harita.prototype._kutuAyarla = function (kutu) {
    this._kutu = kutu;
    this.svg.setAttribute('viewBox', kutu.join(' '));
  };

  // Eski ve yeni katman üst üsteyken viewBox kaydırılır: önce yeni belirir, sonra eski silinir
  Harita.prototype._gecisYap = function (eskiKatman, bas, son) {
    var self = this, yeni = this._katman, sure = Number(this.options.animation) || 0;
    var kare, zaman, baslangic = null;

    this._gecisiBitir = function () {
      global.cancelAnimationFrame(kare);
      clearTimeout(zaman);
      delete this._gecisiBitir;            // prototipteki boş işleve dön
      eskiKatman.remove();
      yeni.removeAttribute('opacity');
      this.svg.classList.remove('gecis');
      this._kutuAyarla(son);
      this._etiketleriAyarla();
      this._desenleriAyarla(son);          // geçiş sürerken boyut değiştiyse ara ölçekte kalmasın
    };
    if (!sure || azHareket() || document.hidden) {
      this._gecisiBitir();
      return;
    }

    this.svg.classList.add('gecis');
    yeni.setAttribute('opacity', 0);
    function adim(simdi) {
      if (baslangic === null) baslangic = simdi;
      var t = Math.min(1, (simdi - baslangic) / sure);
      if (t === 1) { self._gecisiBitir(); return; }
      var e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2;   // yavaş-hızlı-yavaş
      self._kutuAyarla(bas.map(function (b, i) { return b + (son[i] - b) * e; }));
      yeni.setAttribute('opacity', Math.min(1, t / 0.4));
      eskiKatman.setAttribute('opacity', Math.min(1, (1 - t) / 0.6));
      kare = global.requestAnimationFrame(adim);
    }
    kare = global.requestAnimationFrame(adim);
    // Sekme arka plana geçerse kareler durur; geçiş yarım kalmasın
    zaman = setTimeout(function () { self._gecisiBitir(); }, sure + 400);
  };
  Harita.prototype._gecisiBitir = function () {};

  // ---- Çizim -----------------------------------------------------------------
  Harita.prototype._iskeletKur = function () {
    var o = this.options, self = this;
    var kok = this._kok = this.container.shadowRoot || this.container.attachShadow({ mode: 'open' });
    kok.textContent = '';

    var stil = document.createElement('style');
    stil.textContent = STIL;
    kok.appendChild(stil);

    var cerceve = document.createElement('div');
    cerceve.className = 'cerceve';

    var svg = this.svg = svgEl('svg', { role: 'group', 'aria-label': 'Türkiye haritası' });
    this._kutuAyarla(TURKIYE_KUTUSU);      // veri yüklenirken yer tutar
    if (o.hoverColor && o.hoverMode === 'brighten') svg.classList.add('parlat');
    if (o.hoverColor && o.hoverMode === 'color') {
      svg.classList.add('vurgu');
      svg.style.setProperty('--vurgu-rengi', o.hoverColor);
      svg.style.setProperty('--vurgu-etiket-rengi', o.hoverLabelColor || o.labelColor);
    }
    svg.style.fontFamily = o.fontFamily;
    cerceve.appendChild(svg);

    // Sayfadan biçimlemek için: #harita::part(geri) { ... }
    var geri = this._geriDugme = document.createElement('button');
    geri.type = 'button';
    geri.className = 'geri';
    geri.setAttribute('part', 'geri');
    geri.textContent = typeof o.backButton === 'string' ? o.backButton : '← Geri';
    geri.hidden = true;
    geri.addEventListener('click', function () { self.back(); });
    cerceve.appendChild(geri);

    var ileti = this._ileti = document.createElement('div');
    ileti.className = 'ileti';
    ileti.setAttribute('part', 'ileti');
    ileti.setAttribute('role', 'status');
    ileti.hidden = true;
    cerceve.appendChild(ileti);

    // #harita::part(legend) ve #harita::part(tooltip); ikisi de fareyi engellemez
    function kutuEkle(sinif, part) {
      var kutu = document.createElement('div');
      kutu.className = sinif;
      kutu.setAttribute('part', part);
      kutu.hidden = true;
      return cerceve.appendChild(kutu);
    }
    if (o.legend) {
      this._lejant = kutuEkle('lejant', 'legend');
      var yer = this._lejantAyari.position.split('-');
      if (yer[0] === 'below') this._lejant.classList.add('altta');
      else this._lejant.style[yer[0]] = o.drill && o.backButton && yer[0] === 'top' && yer[1] === 'left' ? '48px' : '8px';
      if (yer[1]) this._lejant.style[yer[1]] = '8px';
    }
    if (o.tooltip) this._ipucu = kutuEkle('ipucu', 'tooltip');
    kok.appendChild(cerceve);

    // Genişlik değişince hangi etiketlerin sığdığı yeniden hesaplanır
    if (global.ResizeObserver) {
      this._izleyici = new global.ResizeObserver(function () {
        self._etiketleriAyarla();
        self._desenleriAyarla(self._kutu);
      });
      this._izleyici.observe(cerceve);
    }
  };

  Harita.prototype._iletiYaz = function (metin, hataMi) {
    this._ileti.textContent = metin;
    this._ileti.classList.toggle('hata', !!hataMi);
    this._ileti.hidden = !metin;
  };

  // Verideki bir kaydın başlangıç durumu (get() ile dönen biçim)
  Harita.prototype._ilkDurum = function (kayit, g) {
    var o = this.options, etiket = kayit.label || {}, renk = o.colors, ust;
    if (!renk || renk === 'original') {
      renk = kayit.fill;
      if (!renk && g.level !== 'il' && g.level !== 'bolge') renk = (ust = this._ustKayit('il', kayit.il)) && ust.fill;
    } else if (renk === 'bolge') {
      ust = g.level === 'bolge' ? kayit : this._ustKayit('bolge', kayit.bolge);
      renk = ust && ust.fill;
    }
    // Tek il gösterilirken ilçe sınırları il haritasındaki kalınlıkta olsun
    var sinir = g.il || g.grup ? SEVIYELER.il.sinir : this._seviyeler[g.level].sinir;
    return {
      code: String(kayit.code),
      name: kayit.name,
      level: g.level,
      il: kayit.il,
      bolge: kayit.bolge,
      merkez: kayit.merkez,
      members: kayit.members,
      bgcolor: renk || YEDEK_RENK,
      borderwidth: o.borderWidth == null ? sinir : o.borderWidth,
      bordercolor: o.borderColor,
      display: 'inline',
      label: {
        color: o.labelColor,
        fontsize: var_mi(etiket, 'fontsize') ? etiket.fontsize : 48,
        text: var_mi(etiket, 'text') ? etiket.text : kayit.name,
        display: o.labels ? 'inline' : 'none',
        x: etiket.x || 0,
        y: etiket.y || 0
      }
    };
  };

  // Katman sırası: şekiller < kalın üst sınırlar < etiketler (hiçbir şekil etiketi örtemez)
  Harita.prototype._ciz = function (g, kayitlar) {
    var self = this, o = this.options;
    var katman = this._katman = svgEl('g', { 'class': 'gorunum seviye-' + g.level });
    var sekiller = this._sekiller = svgEl('g', { 'class': 'sekiller' });
    var sinirlar = svgEl('g', { 'class': 'sinirlar', 'aria-hidden': 'true' });
    var etiketler = this._etiketler = svgEl('g', { 'class': 'etiketler', 'aria-hidden': 'true' });

    this._kayitlar = new Map();
    kayitlar.forEach(function (kayit) {
      var durum = self._ilkDurum(kayit, g);
      var grup = svgEl('g', { 'data-code': durum.code, role: o.keyboard ? 'button' : 'img', 'aria-label': kayit.name });
      if (o.keyboard) grup.setAttribute('tabindex', '0');
      if (!o.tooltip) {                    // tarayıcının kendi ipucu bizimkiyle çakışmasın
        var baslik = svgEl('title', {});
        baslik.textContent = kayit.name;
        grup.appendChild(baslik);
      }
      var path = svgEl('path', { d: kayit.d });
      var text = svgEl('text', { 'data-label': durum.code });
      grup.appendChild(path);
      sekiller.appendChild(grup);
      etiketler.appendChild(text);
      var k = { g: grup, path: path, text: text, durum: null, ilk: durum };
      self._kayitlar.set(durum.code, k);
      self._uygula(k, durum);
      self._boya(k);
      var degisiklik = self._degisiklikler[g.level][durum.code];
      if (degisiklik) {
        self._uygula(k, degisiklik);
        self._yaziRengi(k);
      }
    });

    var tekIl = g.il || (g.grup && this._ustKayit(g.grupSeviyesi, g.grup).il != null);
    if (g.level !== 'bolge' && g.level !== 'il' && !tekIl && o.parentBorders) this._sinirCiz(sinirlar, 'il', g, 1, kayitlar);
    if (g.level !== 'bolge' && !tekIl && o.regionBorders) this._sinirCiz(sinirlar, 'bolge', g, 2, kayitlar);

    katman.appendChild(sekiller);
    katman.appendChild(sinirlar);
    katman.appendChild(etiketler);
    this.svg.appendChild(katman);

    var kapsam = g.grup ? this._ustKayit(g.grupSeviyesi, g.grup) : g.il ? this._ustKayit('il', g.il) : this._ustKayit('bolge', g.bolge);
    this.svg.setAttribute('aria-label', 'Türkiye haritası' + (kapsam ? ' — ' + kapsam.name : ''));
  };

  Harita.prototype._sinirCiz = function (hedef, seviye, g, kat, kayitlar) {
    var veri = this._veri(seviye), o = this.options, kodlar = null;
    if (!veri) return;
    if (g.grup || this._seviyeler[g.level].grup) {
      // Yalnızca ekranda parçası olanlar; birden çok ile yayılan grubun "il" alanı yoktur, sınırı çizilmez
      kodlar = {};
      kayitlar.forEach(function (k) { kodlar[k[seviye]] = true; });
    }
    veri.items.forEach(function (k) {
      if (kodlar && !kodlar[k.code]) return;
      if (g.bolge && String(seviye === 'il' ? k.bolge : k.code) !== g.bolge) return;
      hedef.appendChild(svgEl('path', {
        d: k.d, stroke: o.parentBorderColor, 'stroke-width': o.parentBorderWidth * kat
      }));
    });
  };

  // Gölge her kayda değil katmanın tümüne tek süzgeç olarak verilir (973 ilçede hız için).
  // Süzgeç harita biriminde ölçülür; yakınlaşınca ekranda aynı görünsün diye kutuya oranlanır.
  Harita.prototype._golgeAyarla = function (kutu) {
    if (!this.options.shadow) return;
    var birim = kutu[2] / TURKIYE_KUTUSU[2];
    this._sekiller.style.filter = 'drop-shadow(0 0 ' + 10 * birim + 'px rgba(0,0,0,.5))';
    this._etiketler.style.filter = 'drop-shadow(0 0 ' + 4 * birim + 'px rgba(0,0,0,.5))';
  };

  // Bir kaydın durumunu (tamamını ya da verilen alanlarını) DOM'a yazar
  Harita.prototype._uygula = function (k, yeni) {
    var i = k.ilk;
    var d = k.durum || (k.durum = {
      code: i.code, name: i.name, level: i.level, il: i.il, bolge: i.bolge, merkez: i.merkez,
      members: i.members, label: {}
    });
    var p = k.path, t = k.text;
    if (var_mi(yeni, 'bgcolor')) {
      p.setAttribute('fill', d.bgcolor = yeni.bgcolor);
      if (k.desen) k.desen = k.desen.remove();   // desen data() görünüşünün parçasıdır; onu _boya koyar
    }
    if (var_mi(yeni, 'bordercolor')) p.setAttribute('stroke', d.bordercolor = yeni.bordercolor);
    if (var_mi(yeni, 'borderwidth')) p.setAttribute('stroke-width', d.borderwidth = yeni.borderwidth);
    if (var_mi(yeni, 'display')) {
      [p, k.desen, k.secim].forEach(function (el) { if (el) el.setAttribute('display', yeni.display); });
      d.display = yeni.display;
    }
    var e = yeni.label;
    if (e == null) return;
    var de = d.label;
    if (var_mi(e, 'color')) t.setAttribute('fill', de.color = e.color);
    if (var_mi(e, 'fontsize')) t.setAttribute('font-size', de.fontsize = e.fontsize);
    if (var_mi(e, 'text')) t.textContent = de.text = String(e.text);
    if (var_mi(e, 'display')) t.setAttribute('display', de.display = e.display);
    if (var_mi(e, 'x')) de.x = Number(e.x);
    if (var_mi(e, 'y')) de.y = Number(e.y);
    t.setAttribute('transform', 'translate(' + de.x + ' ' + de.y + ')');
  };

  /**
   * Etiketleri ekrandaki boylarına göre ayarlar: çok küçükler gizlenir, yakınlaşınca
   * çok büyüyenler ortası sabit kalarak küçültülür. Kayıttaki değerler değişmez.
   */
  Harita.prototype._etiketleriAyarla = function (kayitlar) {
    var genislik = this.svg && this.svg.parentNode.clientWidth;
    if (!genislik || !this.view) return;   // gizli kapsayıcı: görünür olunca ResizeObserver çağırır
    var o = this.options, g = this.view, olcek = genislik / this._kutu[2];
    var enAz = o.minLabelPx == null ? this._seviyeler[g.level].enAzEtiket : o.minLabelPx;
    var enCok = o.maxLabelPx == null ? (g.il || g.bolge || g.grup ? 20 : Infinity) : o.maxLabelPx;
    var gorunen = [];
    // Yazma / ölçme / yazma ayrı turlarda: tarayıcı yerleşimi her etikette yeniden hesaplamasın
    (kayitlar || this._kayitlar).forEach(function (k) {
      var e = k.durum.label, kucuk = e.fontsize * olcek < enAz;
      k.text.classList.toggle('kucuk', kucuk);
      if (!kucuk && e.display !== 'none') gorunen.push({ k: k, e: e, oran: 1, en: 0 });
    });
    gorunen.forEach(function (s) {
      // set() ile verilen punto kullanıcının tercihidir, sınırlanmaz
      if (s.e.fontsize !== s.k.ilk.label.fontsize || s.e.fontsize * olcek <= enCok) return;
      s.oran = enCok / (s.e.fontsize * olcek);
      s.en = s.k.text.getComputedTextLength();
    });
    gorunen.forEach(function (s) {
      var kalan = 1 - s.oran;
      s.k.text.setAttribute('transform', 'translate(' + (s.e.x + s.en * kalan / 2) + ' ' +
        (s.e.y - s.e.fontsize * 0.35 * kalan) + ')' + (kalan ? ' scale(' + s.oran + ')' : ''));
    });
  };

  // ---- Kayıtları okuma / değiştirme -------------------------------------------
  /**
   * get()      -> ekrandaki seviyenin bütün kayıtları (dizi)
   * get('6')   -> tek kayıt; bilinmeyen kod için null
   * Harita hazır olmadan [] / null döner. Dönen nesneler kopyadır;
   * değiştirip set() ile geri verebilirsiniz.
   */
  Harita.prototype.get = function (code) {
    if (code == null || code === '') {
      var sonuc = [];
      this._kayitlar.forEach(function (k) { sonuc.push(kopya(k.durum, this._satir(k))); }, this);
      return sonuc;
    }
    var k = this._kayitlar.get(String(code));
    return k ? kopya(k.durum, this._satir(k)) : null;
  };

  /**
   * set({code:'6', bgcolor:'yellow', label:{color:'red'}}) ya da böyle nesnelerin dizisi.
   * Yalnızca verilen alanlar değişir. Ekranda olmayan kodlar sessizce atlanır.
   * Harita hazır değilse sıraya alınır, ilk çizimde uygulanır.
   */
  Harita.prototype.set = function (config) {
    if (!this.svg) return this;
    if (!this.view) { this._bekleyen.push(config); return this; }
    var degisiklikler = this._degisiklikler[this.view.level], etiketi = [];
    (Array.isArray(config) ? config : [config]).forEach(function (c) {
      if (!var_mi(c, 'code')) return;
      var k = this._kayitlar.get(String(c.code));
      if (!k) return;
      this._uygula(k, c);
      degisiklikler[k.ilk.code] = birlestir(degisiklikler[k.ilk.code], c);
      this._yaziRengi(k);
      if (c.label) etiketi.push(k);
    }, this);
    if (etiketi.length) this._etiketleriAyarla(etiketi);
    return this;
  };

  /** Ekrandaki bütün kayıtları (ya da verilen kodu) ilk durumuna döndürür; data() renkleri kalır. */
  Harita.prototype.reset = function (code) {
    if (!this.view) { this._bekleyen = []; return this; }
    var degisiklikler = this._degisiklikler[this.view.level], hepsi = code == null || code === '';
    var secilen = [];
    this._kayitlar.forEach(function (k, kod) {
      if (!hepsi && kod !== String(code)) return;
      delete degisiklikler[kod];
      this._uygula(k, k.ilk);
      this._boya(k);
      secilen.push(k);
    }, this);
    this._etiketleriAyarla(secilen);
    return this;
  };

  // ---- Veri katmanı: değerleri kayıtlara bağlama ---------------------------------
  /**
   * data(satirlar, kural) — değerleri kodlarına göre kayıtlara bağlar ve kurala göre boyar.
   *   satirlar: { '6': 12 } ya da { '6': {value: 12, ...} } ya da [{code: '6', value: 12, ...}]
   *   kural:    {type: 'category', colors: {A: '#..'}, other, patterns, intensity: {field, domain, min}}
   *             {type: 'scale', domain: [enAz, enCok] | 'auto', colors: [c0, c1, ...], steps}
   *             ortak alanlar: level, title, format, noDataColor, noDataPattern, flash
   * Kural seviye başına saklanır: "type" verilmezse eski kuralın yalnızca verilen alanları değişir.
   * "level" verilmezse ekrandaki seviyeye işler. set() ile verilmiş bgcolor'lar düşer.
   * data()     -> seviyenin satırları (dizi, kopya)
   * data(null) -> satırları kaldırır, kural kalır
   */
  Harita.prototype.data = function (satirlar, kural) {
    var gorunen = this.view || this._istenen;
    if (satirlar === undefined) {
      var sonuc = [];
      (this._katmanlar[gorunen.level].satirlar || []).forEach(function (s) { sonuc.push(Object.assign({}, s)); });
      return sonuc;
    }
    if (!this.svg) return this;
    var seviye = (kural && kural.level) || gorunen.level;
    var kat = this._katmanlar[seviye] || {}, eski = kat.satirlar, yeni = satirlariOku(satirlar);
    var ham = kural && kural.type ? kural : Object.assign({}, kat.ham, kural);
    var hazir = kuralHazirla(ham, yeni, this._seviyeler);   // yanlış kuralda hata verir; eski katman bozulmadan kalır
    kat.ham = ham;
    kat.kural = hazir;
    kat.satirlar = yeni;

    // Yeni veri, önceki set() renklerinden üstündür (çizilmeyi bekleyenler dahil)
    var degisiklikler = this._degisiklikler[seviye];
    for (var kod in degisiklikler) delete degisiklikler[kod].bgcolor;
    if (seviye !== gorunen.level) return this;
    if (!this.view) {
      this._bekleyen = [].concat.apply([], this._bekleyen).map(function (c) {
        c = Object.assign({}, c);
        delete c.bgcolor;
        return c;
      });
      return this;
    }

    var self = this, sure = Number(this.options.dataTransition) || 0, hareketli = eski && yeni && !azHareket();
    if (hareketli && sure) {
      this.svg.style.setProperty('--veri-suresi', sure + 'ms');
      this.svg.classList.add('veri-gecisi');
      clearTimeout(this._veriZamani);
      this._veriZamani = setTimeout(function () { self.svg.classList.remove('veri-gecisi'); }, sure + 100);
    }
    this._kayitlar.forEach(function (k, kod) {
      this._boya(k);
      if (!hareketli || !hazir.flash || hazir.type !== 'category') return;
      var a = eski.get(kod), b = yeni.get(kod);
      if (String(a && a.value) !== String(b && b.value) && k.path.animate) {
        k.path.animate([{ fillOpacity: 1 }, { fillOpacity: 0.15 }, { fillOpacity: 1 }], { duration: 500, iterations: 2 });
      }
    }, this);
    this._lejantCiz();
    if (this._ipucuKod != null) this._ipucuAc(this._ipucuKod, this._ipucuYeri);
    return this;
  };

  Harita.prototype._satir = function (k) {
    var satirlar = this._katmanlar[k.ilk.level].satirlar;
    return satirlar && satirlar.get(k.ilk.code);
  };

  // Kaydı değerine göre boyar; değer bağlı değilse ilk rengine döndürür
  Harita.prototype._boya = function (k) {
    var kat = this._katmanlar[k.ilk.level], boyali = kat.satirlar && kat.kural.type;
    var gor = k.gorunus = boyali ? gorunusBul(kat.kural, kat.satirlar.get(k.ilk.code)) : null;
    this._uygula(k, { bgcolor: gor ? gor.renk : k.ilk.bgcolor });
    this._yaziRengi(k);
    if (!gor || !gor.desen) return;
    k.desen = svgEl('path', {
      'class': 'desen', d: k.path.getAttribute('d'), display: k.durum.display,
      style: 'fill:' + this._desenBul(gor, 'harita')
    });
    k.g.appendChild(k.desen);
  };

  // Yazıyı zeminde okunur renge getirir (autoLabelColor). set() ile verilen yazı rengine dokunmaz.
  Harita.prototype._yaziRengi = function (k) {
    var o = this.options, d = this._degisiklikler[k.ilk.level][k.ilk.code];
    if (d && d.label && var_mi(d.label, 'color')) return;
    var elle = !!d && var_mi(d, 'bgcolor'), renk = o.labelColor;
    if (o.autoLabelColor === 'all' ? elle || k.gorunus : o.autoLabelColor && k.gorunus && !elle) {
      renk = okunanRenk(renk, k.durum.bgcolor);
    }
    k.text.setAttribute('fill', k.durum.label.color = renk);
  };

  // Görünüşün deseni için url(#…). Desenler ilk istendiklerinde kurulur: "lejant" olanı piksel
  // ölçülüdür, "harita" olanı aynı karonun harita birimine ölçeklenen halidir.
  Harita.prototype._desenBul = function (gor, yer) {
    var rgb = renkCoz(gor.renk) || [255, 255, 255];
    var koyu = rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11 < 110;
    var ad = gor.desen + (koyu ? '-acik' : '-koyu'), id = ad + '-' + yer;
    if (!this._desenler) {
      this._desenler = svgEl('defs', {});
      this.svg.insertBefore(this._desenler, this.svg.firstChild);
    }
    if (!this._desenler.querySelector('#' + id)) {
      var desen = svgEl('pattern', { id: id, width: 8, height: 8, patternUnits: 'userSpaceOnUse' });
      desen.appendChild(svgEl('path', {
        d: DESENLER[gor.desen], stroke: koyu ? '#fff' : '#000', 'stroke-opacity': koyu ? 0.65 : 0.5,
        'stroke-width': gor.desen === 'nokta' ? 3 : 1.4
      }));
      this._desenler.appendChild(desen);
      this._desenleriAyarla(this._kutu);
    }
    return 'url(#' + id + ')';
  };

  // Desen karoları her yakınlıkta ekranda aynı boyda görünsün
  Harita.prototype._desenleriAyarla = function (kutu) {
    var genislik = this._desenler && this.svg.parentNode.clientWidth;
    if (!genislik) return;
    this._desenler.querySelectorAll('[id$="-harita"]').forEach(function (d) {
      d.setAttribute('patternTransform', 'scale(' + kutu[2] / genislik + ')');
    });
  };

  // ---- Lejant ----------------------------------------------------------------
  // Değerin yazısı; once: öncelikli biçimleyici, yedek: ikinci
  function bicimle(v, once, yedek) {
    var f = once || yedek;
    if (f) return String(f(v));
    return typeof v === 'number' ? v.toLocaleString('tr-TR', { maximumFractionDigits: 2 }) : String(v);
  }

  Harita.prototype._lejantCiz = function () {
    var kutu = this._lejant, self = this;
    if (!kutu) return;
    var kat = this._katmanlar[this.view.level], k = kat.kural, a = this._lejantAyari, turler = {};
    this._kayitlar.forEach(function (kayit) { if (kayit.gorunus) turler[kayit.gorunus.tur] = true; });
    kutu.textContent = '';
    kutu.hidden = !(turler.veri || turler.diger);
    if (kutu.hidden) return;

    function yaz(v) { return bicimle(v, a.format, k.format); }
    function satirEkle(parcalar) {
      var div = document.createElement('div');
      parcalar.forEach(function (p) {
        if (typeof p !== 'string') { div.appendChild(p); return; }
        div.appendChild(document.createElement('span')).textContent = p;
      });
      kutu.appendChild(div);
    }
    function ornek(gor, yazi) {
      var svg = svgEl('svg', { 'aria-hidden': 'true' });
      [gor.renk, gor.desen && self._desenBul(gor, 'lejant')].forEach(function (boya) {
        if (boya) svg.appendChild(svgEl('rect', { width: '100%', height: '100%', style: 'fill:' + boya }));
      });
      satirEkle([svg, yazi]);
    }
    function serit(renkler, aralik, yazici) {
      var i = document.createElement('i');
      i.style.background = 'linear-gradient(to right,' + renkler.join(',') + ')';
      satirEkle([yazici(aralik[0]), i, yazici(aralik[1])]);
    }

    var baslik = k.title || a.title;
    if (baslik) kutu.appendChild(document.createElement('b')).textContent = baslik;
    if (k.type === 'category') {
      Object.keys(k.colors).forEach(function (v) {
        ornek({ renk: k.colors[v], desen: k.patterns && k.patterns[v] }, yaz(v));
      });
      if (turler.diger) ornek({ renk: k.other }, a.otherLabel);
      if (k.yogunluk) {
        satirEkle([k.yogunluk.title || k.yogunluk.field]);
        serit([soldur('#555', 0, k.yogunluk.min), '#555'], k.yogunluk.aralik, bicimle);
      }
    } else if (k.steps) {
      for (var i = 0, en = (k.aralik[1] - k.aralik[0]) / k.steps; i < k.steps; i++) {
        ornek({ renk: olcekRengi(k, (i + 0.5) / k.steps) }, yaz(k.aralik[0] + i * en) + ' – ' + yaz(k.aralik[0] + (i + 1) * en));
      }
    } else {
      serit(k.renkler.map(onaltilik), k.aralik, yaz);
    }
    if (turler.bos) ornek({ renk: k.noDataColor, desen: k.noDataPattern }, a.noDataLabel);
  };

  // ---- İpucu -----------------------------------------------------------------
  // Metinler textContent ile yazılır: veriden gelen HTML çalışmaz. HTML isteyen Node döndürür.
  Harita.prototype._ipucuAc = function (kod, e) {
    if (!this._ipucu) return;
    var kayit = kod == null ? null : this.get(kod), f = this.options.tooltip, icerik = null;
    if (kayit && typeof f === 'function') {
      icerik = f.call(this, kayit);
    } else if (kayit) {
      icerik = kayit.name;
      if (kayit.value != null && kayit.value !== '') {
        icerik += '\n' + bicimle(kayit.value, this._katmanlar[kayit.level].kural.format, this._lejantAyari && this._lejantAyari.format);
      }
    }
    if (!this._ipucu) return;              // işleyici haritayı kapattı
    if (icerik == null || icerik === false || icerik === '') { this._ipucuKapat(); return; }
    this._ipucu.textContent = '';
    this._ipucu.appendChild(icerik.nodeType ? icerik : document.createTextNode(String(icerik)));
    this._ipucu.hidden = false;
    this._ipucuKod = kod;
    this._ipucuYerlestir(e);
  };

  Harita.prototype._ipucuKapat = function () {
    this._ipucuKod = null;
    if (this._ipucu) this._ipucu.hidden = true;
  };

  // İmlecin sağ altına; sığmazsa öbür yanına. Her durumda çerçevenin içinde kalır.
  Harita.prototype._ipucuYerlestir = function (e) {
    var kutu = this._ipucu;
    if (!kutu || kutu.hidden) return;
    this._ipucuYeri = { clientX: e.clientX, clientY: e.clientY };
    var cerceve = kutu.parentNode, r = cerceve.getBoundingClientRect();
    function yer(imlec, boy, sinir) {
      var y = imlec + 14 + boy > sinir ? imlec - 14 - boy : imlec + 14;
      return Math.max(0, Math.min(y, sinir - boy));
    }
    kutu.style.transform = 'translate(' + yer(e.clientX - r.left, kutu.offsetWidth, cerceve.clientWidth) + 'px,' +
      yer(e.clientY - r.top, kutu.offsetHeight, cerceve.clientHeight) + 'px)';
  };

  // ---- Seçim -----------------------------------------------------------------
  /**
   * select('6') / select(['6', '34']) seçer, select(null) seçimi kaldırır. Ekranda olmayan
   * kodlar atlanır. selectable: true iken yalnızca ilk kod seçilir.
   */
  Harita.prototype.select = function (kodlar) {
    if (!this.svg) return this;
    kodlar = (kodlar == null ? [] : [].concat(kodlar)).map(String);
    if (this.view) this._secimiDegistir(null, undefined, kodlar);
    else this._secili[this._istenen.level] = kodlar;   // ilk çizimde uygulanır
    return this;
  };

  /** Ekrandaki seçili kayıtlar (dizi). */
  Harita.prototype.selected = function () {
    if (!this.view) return [];
    return this._secili[this.view.level].map(function (kod) { return this.get(kod); }, this);
  };

  // kod: tıklanan kayıt (seçiliyse bırakılır) ya da kodlar: yeni seçimin tamamı
  Harita.prototype._secimiDegistir = function (kod, e, kodlar) {
    var eski = this._secili[this.view.level];
    if (!kodlar) {
      var kalan = eski.filter(function (s) { return s !== kod; });
      kodlar = this.options.selectable === 'multi' ? kalan : [];
      if (kalan.length === eski.length) kodlar.push(kod);
    }
    this._secimiCiz(kodlar);
    if (this._secili[this.view.level].join() !== eski.join()) this._yay('select', this.selected(), e);
  };

  Harita.prototype._secimiCiz = function (kodlar) {
    var stil = Object.assign({}, SECIM_STILI, this.options.selectedStyle);
    kodlar = kodlar.filter(function (kod, i) { return this._kayitlar.has(kod) && kodlar.indexOf(kod) === i; }, this);
    if (this.options.selectable === true) kodlar = kodlar.slice(0, 1);
    this._secili[this.view.level] = kodlar;
    this._kayitlar.forEach(function (k, kod) {
      var secili = kodlar.indexOf(kod) >= 0;
      if (k.secim && !secili) k.secim = k.secim.remove();
      else if (secili && !k.secim) k.secim = this._cerceveCiz(k, stil.color, stil.width);
      if (this.options.selectable && this.options.keyboard) k.g.setAttribute('aria-pressed', secili);
    }, this);
  };

  // Kaydın çerçevesini şekillerin üstünde ayrı katmana çizer: komşular örtmez, veri rengi görünür kalır.
  // Alttaki beyaz çizgi koyu zeminde de seçilmesini sağlar.
  Harita.prototype._cerceveCiz = function (k, renk, kalinlik) {
    if (!this._cerceveler || this._cerceveler.parentNode !== this._katman) {
      this._cerceveler = this._katman.insertBefore(svgEl('g', { 'class': 'cerceveler', 'aria-hidden': 'true' }), this._etiketler);
    }
    var g = svgEl('g', { display: k.durum.display }), d = k.path.getAttribute('d');
    g.appendChild(svgEl('path', { d: d, stroke: '#fff', 'stroke-width': Number(kalinlik) + 2 }));
    g.appendChild(svgEl('path', { d: d, stroke: renk, 'stroke-width': kalinlik }));
    return this._cerceveler.appendChild(g);
  };

  // ---- Olaylar ---------------------------------------------------------------
  /**
   * Olay dinleyici ekler.
   * 'click', 'enter', 'leave' -> (kayit, domOlayi)
   * 'select' -> (seçili kayıtların dizisi, domOlayi)
   * 'viewchange' -> (gorunum), 'ready' -> (harita), 'error' -> (Error)
   */
  Harita.prototype.on = function (olay, isleyici) {
    if (OLAYLAR.indexOf(olay) < 0) {
      throw hata('bilinmeyen olay "' + olay + '". Geçerli olaylar: ' + OLAYLAR.join(', '));
    }
    if (typeof isleyici !== 'function') throw hata('on() için işleyici bir fonksiyon olmalı.');
    this._dinleyiciler[olay].push(isleyici);
    return this;
  };

  /** off('click', f) tek işleyiciyi, off('click') o olayın hepsini, off() bütün işleyicileri kaldırır. */
  Harita.prototype.off = function (olay, isleyici) {
    var d = this._dinleyiciler;
    if (olay == null) {
      OLAYLAR.forEach(function (o) { d[o] = []; });
    } else if (d[olay]) {
      d[olay] = isleyici ? d[olay].filter(function (f) { return f !== isleyici; }) : [];
    }
    return this;
  };

  Harita.prototype._yay = function (olay, bilgi, domOlayi) {
    // Kopya üzerinde dön: işleyici içinde off() çağrılabilir
    this._dinleyiciler[olay].slice().forEach(function (f) { f.call(this, bilgi, domOlayi); }, this);
  };

  Harita.prototype._yayKayit = function (olay, kod, domOlayi) {
    var bilgi = this._dinleyiciler[olay].length ? this.get(kod) : null;
    if (bilgi) this._yay(olay, bilgi, domOlayi);
  };

  Harita.prototype._vurgula = function (kod, acik) {
    var k = this._kayitlar.get(kod);
    if (!k) return;
    k.g.classList.toggle('ustunde', acik);
    k.text.classList.toggle('ustunde', acik);
    if (this.options.hoverMode !== 'outline' || !this.options.hoverColor) return;
    if (k.cizgi) k.cizgi = k.cizgi.remove();
    if (acik) k.cizgi = this._cerceveCiz(k, this.options.hoverColor, 2);
  };

  Harita.prototype._ustundenAyril = function (e) {
    var kod = this._ustunde;
    if (kod == null) return;
    this._ustunde = null;
    this._vurgula(kod, false);
    this._ipucuKapat();
    this._yayKayit('leave', kod, e);
  };

  // Önce click bildirilir; ardından tıklamanın kendi işi yapılır: inilebilen seviyede inme,
  // inilemeyende seçme. preventDefault() bu işi durdurur; durdurulan inme ise yerine
  // seçme yapılır. İşleyici görünümü kendisi değiştirdiyse ikisi de yapılmaz.
  Harita.prototype._tikla = function (kod, e) {
    var istek = this._istek, drill = this.options.drill;
    var kayit = this.get(kod);
    this._yayKayit('click', kod, e);
    if (!kayit || !this._gecerli(istek)) return;
    var alt = !drill ? null
      : kayit.level === 'il' ? { level: 'ilce', il: kod, bolge: null }
      : this._seviyeler[kayit.level].grup ? { level: 'ilce', il: null, bolge: null, grup: kod, grupSeviyesi: kayit.level }
      : kayit.level === 'bolge' && drill === 'bolge' ? { level: 'il', il: null, bolge: kod } : null;
    if (alt && !e.defaultPrevented) this._git(alt);
    else if (this.options.selectable && (alt || !e.defaultPrevented)) this._secimiDegistir(kod, e);
  };

  Harita.prototype._olaylariBagla = function () {
    var self = this, dokunma = false;
    function kodBul(hedef) {
      var g = hedef && hedef.closest ? hedef.closest('g[data-code]') : null;
      return g ? g.getAttribute('data-code') : null;
    }
    // mouseover/mouseleave ile tek dinleyiciden enter/leave üretilir. Dokunmada tarayıcı
    // sahte mouseover gönderir; vurgu ekranda takılı kalmasın diye o yok sayılır.
    this._isleyiciler = {
      pointerover: function (e) { dokunma = e.pointerType === 'touch'; },
      click: function (e) {
        var kod = kodBul(e.target);
        if (dokunma) self._ipucuAc(kod, e);  // dokunmada ipucu tıklamayla açılır, boşa dokununca kapanır
        if (kod != null) self._tikla(kod, e);
      },
      mouseover: function (e) {
        var kod = dokunma ? null : kodBul(e.target);
        if (kod === self._ustunde) return;
        self._ustundenAyril(e);
        if (kod == null || !self.svg) return;
        self._ustunde = kod;
        self._vurgula(kod, true);
        self._ipucuAc(kod, e);
        self._yayKayit('enter', kod, e);
      },
      mouseleave: function (e) { self._ustundenAyril(e); }
    };
    if (this.options.keyboard) {
      this._isleyiciler.keydown = function (e) {
        var kod = e.key === 'Enter' || e.key === ' ' ? kodBul(e.target) : null;
        if (kod == null) return;
        self._tikla(kod, e);
        e.preventDefault();                // boşluk sayfayı kaydırmasın
      };
    }
    if (this._ipucu) {
      this._isleyiciler.mousemove = function (e) { if (!dokunma) self._ipucuYerlestir(e); };
      this._disariDokunma = function (e) {
        if (self.svg && e.composedPath().indexOf(self.svg) < 0) self._ipucuKapat();
      };
      document.addEventListener('pointerdown', this._disariDokunma, true);
    }
    for (var ad in this._isleyiciler) this.svg.addEventListener(ad, this._isleyiciler[ad]);
  };

  /** Haritayı sayfadan kaldırır; dinleyicileri ve gözlemcileri temizler. */
  Harita.prototype.destroy = function () {
    if (!this.svg) return;
    this._gecisiBitir();
    this._istek++;                         // süren yükleme sonuçlanınca çizmesin
    clearTimeout(this._veriZamani);
    if (this._izleyici) this._izleyici.disconnect();
    if (this._disariDokunma) document.removeEventListener('pointerdown', this._disariDokunma, true);
    for (var ad in this._isleyiciler) this.svg.removeEventListener(ad, this._isleyiciler[ad]);
    this.off();
    this._kok.textContent = '';            // gölge kökü kaldırılamaz, içi boşaltılır
    if (haritalar.get(this.container) === this) haritalar.delete(this.container);
    this._kayitlar.clear();
    this._gecmis = [];
    this._bekleyen = [];
    this.view = this.svg = this._kok = this._katman = this._sekiller = this._etiketler =
      this._geriDugme = this._ileti = this._izleyici = this._cerceveler = this._desenler =
      this._lejant = this._ipucu = null;
  };

  // ---- Dışa açılan arayüz ----------------------------------------------------
  global[KUTUPHANE_ADI] = {
    version: SURUM,
    defaults: VARSAYILAN,
    /** Verilen öğenin (ya da CSS seçicinin) içine harita çizer ve harita nesnesini hemen döndürür. */
    create: function (hedef, secenekler) {
      return new Harita(hedef, secenekler);
    }
  };
})(typeof window !== 'undefined' ? window : this);

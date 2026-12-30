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
 *     map.ready.then(function () { map.set({ code: '6', bgcolor: 'yellow' }); });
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
  var SURUM = '0.2.0';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  // Seviyeye göre değişen varsayılanlar.
  // veri: global veri nesnesindeki anahtar (dosya adı da budur), sinir: çizgi kalınlığı (px),
  // enAzEtiket: bundan küçük görünecek etiketler gizlenir (px)
  var SEVIYELER = {
    bolge: { veri: 'bolgeler', sinir: 1, enAzEtiket: 4 },
    il: { veri: 'iller', sinir: 0.5, enAzEtiket: 4 },
    ilce: { veri: 'ilceler', sinir: 0.3, enAzEtiket: 7 }
  };

  var VARSAYILAN = {
    level: 'il',               // 'bolge' | 'il' | 'ilce' (verilmez de il/bolge verilirse ondan çıkarılır)
    il: null,                  // '35' -> yalnızca o ilin ilçeleri
    bolge: null,               // '3'  -> yalnızca o bölgenin illeri ya da ilçeleri
    drill: false,              // true: il -> ilçe, 'bolge': bölge -> il -> ilçe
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
    keyboard: false,           // Tab ile gezinme, Enter/Boşluk ile tıklama
    dataPath: null,            // veri klasörü; null = kütüphane dosyasına göre ../veri/
    data: null,                // dosya yerine veri: {viewBox, items} ya da {bolgeler, iller, ilceler}
    onClick: null,
    onEnter: null,
    onLeave: null
  };

  var OLAYLAR = ['click', 'enter', 'leave', 'ready', 'error', 'viewchange'];

  var TURKIYE_KUTUSU = [-32.088, -39.87, 5117.533, 2259.092];
  var YEDEK_RENK = '#ddd';     // rengi bilinmeyen kayıtlar

  // Veri klasörü, bu dosyanın adresinden bulunur; currentScript yalnızca yükleme anında doludur
  var VERI_KLASORU = (function () {
    var s = typeof document !== 'undefined' && document.currentScript;
    return s && s.src ? new URL('../veri/', s.src).href : 'veri/';
  })();

  // Gölge kökünün içindeki stil. Sayfanın CSS'i buraya ulaşamaz.
  // Öznitelikle (fill="...") verilen renkleri CSS kuralı ezdiği için,
  // set() ile renk değişse bile .ustunde vurgusu her zaman kazanır.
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
    'svg.vurgu g.ustunde>path{fill:var(--vurgu-rengi)}',
    'svg.vurgu text.ustunde{fill:var(--vurgu-etiket-rengi)}',
    'g[data-code]:focus-visible>path{stroke:#0b57d0;stroke-width:3px}',
    '.geri{all:initial;position:absolute;top:8px;left:8px;padding:6px 12px;cursor:pointer;',
    'font:14px Arial,Helvetica,sans-serif;color:#222;background:#fff;border:1px solid #999;border-radius:4px}',
    '.geri:hover{background:#f0f0f0}',
    '.geri:focus-visible{outline:2px solid #0b57d0;outline-offset:1px}',
    '.ileti{all:initial;position:absolute;left:8px;bottom:8px;max-width:90%;padding:4px 8px;',
    'font:13px Arial,Helvetica,sans-serif;color:#555;background:rgba(255,255,255,.9);border-radius:4px}',
    '.ileti.hata{color:#a11;border:1px solid #d99}',
    '.geri[hidden],.ileti[hidden]{display:none}'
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

  /** İstenen görünümü {level, il, bolge} biçimine getirir ve denetler. */
  function gorunumYap(istek, ozelVeri) {
    var g = {
      level: istek.level || (istek.il != null ? 'ilce' : 'il'),
      il: istek.il == null || istek.il === '' ? null : String(istek.il),
      bolge: istek.bolge == null || istek.bolge === '' ? null : String(istek.bolge)
    };
    if (!Object.prototype.hasOwnProperty.call(SEVIYELER, g.level)) {
      throw hata('bilinmeyen seviye "' + g.level + '". Geçerli seviyeler: ' + Object.keys(SEVIYELER).join(', ') + '.');
    }
    if (g.il && g.level !== 'ilce') {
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
    return a.level === b.level && a.il === b.il && a.bolge === b.bolge;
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

  // Dışarıya verilen kopya
  function kopya(d) {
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
    return s;
  }

  // ---- Harita ----------------------------------------------------------------
  function Harita(hedef, secenekler) {
    var o = this.options = Object.assign({}, VARSAYILAN, secenekler || {});
    var d = o.data;
    if (d && !veriGecerli(d) && !veriGecerli(d.bolgeler) && !veriGecerli(d.iller) && !veriGecerli(d.ilceler)) {
      throw hata('"data" seçeneği geçersiz. {viewBox, items} ya da {bolgeler, iller, ilceler} bekleniyor.');
    }
    // Seviye açıkça verilmediyse kapsamdan çıkar (il: '35' -> ilçeler)
    var ilk = gorunumYap({
      level: secenekler && secenekler.level, il: o.il, bolge: o.bolge
    }, d);
    o.level = ilk.level;

    // Önce doğrula; hata olursa sayfaya dokunulmasın
    if (!this._eksikler(ilk).length) this._sec(ilk);
    var kapsayici = this.container = kapsayiciBul(hedef);

    // Bu kapsayıcıda eski bir harita varsa kapat
    var eski = haritalar.get(kapsayici);
    if (eski) eski.destroy();
    haritalar.set(kapsayici, this);

    /** Ekrandaki görünüm {level, il, bolge}; ilk çizime kadar null */
    this.view = null;
    this._kayitlar = new Map();            // kod -> { g, path, text, durum, ilk }
    this._dinleyiciler = {};
    this.off();
    this._ustunde = null;                  // imlecin altındaki kaydın kodu
    this._gecmis = [];                     // back() için önceki görünümler
    this._degisiklikler = { bolge: {}, il: {}, ilce: {} };  // set() ile verilenler; görünüm değişince kaybolmaz
    this._bekleyen = [];                   // hazır olmadan gelen set() çağrıları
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
    this._git(ilk);
  }

  // ---- Veri ------------------------------------------------------------------
  Harita.prototype._veri = function (seviye) {
    var d = this.options.data, anahtar = SEVIYELER[seviye].veri;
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
    if (g.level === 'ilce' && (o.colors === 'original' || (o.parentBorders && !g.il))) gerek.push('il');
    if (g.level !== 'bolge' && (o.colors === 'bolge' || o.regionBorders)) gerek.push('bolge');
    return gerek.filter(function (s) { return !this._veri(s); }, this);
  };

  // Görünümün kapsamına giren kayıtlar; kapsam boşsa hata
  Harita.prototype._sec = function (g) {
    var kayitlar = this._veri(g.level).items.filter(function (k) {
      return (!g.il || String(k.il) === g.il) && (!g.bolge || String(k.bolge) === g.bolge);
    });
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
   * Verilmeyen alanlar boş sayılır (önceki kapsam korunmaz).
   */
  Harita.prototype.show = function (gorunum) {
    if (!this.svg) return this;
    var g = gorunumYap(gorunum || {}, this.options.data);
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
    var eksik = this._eksikler(g);
    if (!eksik.length) {
      this._goster(g, this._sec(g), geri);
      return;
    }
    this._iletiYaz('Harita yükleniyor…');
    var klasor = this.options.dataPath || VERI_KLASORU;
    Promise.all(eksik.map(function (s) {
      var soz = dosyaYukle(klasor, SEVIYELER[s].veri);
      return s === g.level ? soz : soz.catch(function (e) { console.warn(e.message); });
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
    this._ciz(g, kayitlar);
    var kutu = geri ? geri.kutu : this._kutuHesapla(g, kayitlar, onceki ? eskiKutu : null);
    this._golgeAyarla(kutu);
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
    if (!g.il && !g.bolge) return tum;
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
    var azHareket = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
    };
    if (!sure || azHareket || document.hidden) {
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
    if (o.hoverColor) {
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
    kok.appendChild(cerceve);

    // Genişlik değişince hangi etiketlerin sığdığı yeniden hesaplanır
    if (global.ResizeObserver) {
      this._izleyici = new global.ResizeObserver(function () { self._etiketleriAyarla(); });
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
      if (!renk && g.level === 'ilce') renk = (ust = this._ustKayit('il', kayit.il)) && ust.fill;
    } else if (renk === 'bolge') {
      ust = g.level === 'bolge' ? kayit : this._ustKayit('bolge', kayit.bolge);
      renk = ust && ust.fill;
    }
    // Tek il gösterilirken ilçe sınırları il haritasındaki kalınlıkta olsun
    var sinir = g.il ? SEVIYELER.il.sinir : SEVIYELER[g.level].sinir;
    return {
      code: String(kayit.code),
      name: kayit.name,
      level: g.level,
      il: kayit.il,
      bolge: kayit.bolge,
      merkez: kayit.merkez,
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
      var baslik = svgEl('title', {});
      baslik.textContent = kayit.name;
      var path = svgEl('path', { d: kayit.d });
      var text = svgEl('text', { 'data-label': durum.code });
      grup.appendChild(baslik);
      grup.appendChild(path);
      sekiller.appendChild(grup);
      etiketler.appendChild(text);
      var k = { g: grup, path: path, text: text, durum: null, ilk: durum };
      self._kayitlar.set(durum.code, k);
      self._uygula(k, durum);
      var degisiklik = self._degisiklikler[g.level][durum.code];
      if (degisiklik) self._uygula(k, degisiklik);
    });

    if (g.level === 'ilce' && !g.il && o.parentBorders) this._sinirCiz(sinirlar, 'il', g, 1);
    if (g.level !== 'bolge' && !g.il && o.regionBorders) this._sinirCiz(sinirlar, 'bolge', g, 2);

    katman.appendChild(sekiller);
    katman.appendChild(sinirlar);
    katman.appendChild(etiketler);
    this.svg.appendChild(katman);

    var kapsam = g.il ? this._ustKayit('il', g.il) : this._ustKayit('bolge', g.bolge);
    this.svg.setAttribute('aria-label', 'Türkiye haritası' + (kapsam ? ' — ' + kapsam.name : ''));
  };

  Harita.prototype._sinirCiz = function (hedef, seviye, g, kat) {
    var veri = this._veri(seviye), o = this.options;
    if (!veri) return;
    veri.items.forEach(function (k) {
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
      code: i.code, name: i.name, level: i.level, il: i.il, bolge: i.bolge, merkez: i.merkez, label: {}
    });
    var p = k.path, t = k.text;
    if (var_mi(yeni, 'bgcolor')) p.setAttribute('fill', d.bgcolor = yeni.bgcolor);
    if (var_mi(yeni, 'bordercolor')) p.setAttribute('stroke', d.bordercolor = yeni.bordercolor);
    if (var_mi(yeni, 'borderwidth')) p.setAttribute('stroke-width', d.borderwidth = yeni.borderwidth);
    if (var_mi(yeni, 'display')) p.setAttribute('display', d.display = yeni.display);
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
    var enAz = o.minLabelPx == null ? SEVIYELER[g.level].enAzEtiket : o.minLabelPx;
    var enCok = o.maxLabelPx == null ? (g.il || g.bolge ? 20 : Infinity) : o.maxLabelPx;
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
      this._kayitlar.forEach(function (k) { sonuc.push(kopya(k.durum)); });
      return sonuc;
    }
    var k = this._kayitlar.get(String(code));
    return k ? kopya(k.durum) : null;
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
      if (c.label) etiketi.push(k);
    }, this);
    if (etiketi.length) this._etiketleriAyarla(etiketi);
    return this;
  };

  /** Ekrandaki bütün kayıtları (ya da verilen kodu) ilk durumuna döndürür. */
  Harita.prototype.reset = function (code) {
    if (!this.view) { this._bekleyen = []; return this; }
    var degisiklikler = this._degisiklikler[this.view.level], hepsi = code == null || code === '';
    var secilen = [];
    this._kayitlar.forEach(function (k, kod) {
      if (!hepsi && kod !== String(code)) return;
      delete degisiklikler[kod];
      this._uygula(k, k.ilk);
      secilen.push(k);
    }, this);
    this._etiketleriAyarla(secilen);
    return this;
  };

  // ---- Olaylar ---------------------------------------------------------------
  /**
   * Olay dinleyici ekler.
   * 'click', 'enter', 'leave' -> (kayit, domOlayi)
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
  };

  Harita.prototype._ustundenAyril = function (e) {
    var kod = this._ustunde;
    if (kod == null) return;
    this._ustunde = null;
    this._vurgula(kod, false);
    this._yayKayit('leave', kod, e);
  };

  // Önce click bildirilir. İşleyici olayı preventDefault() ile durdurduysa
  // ya da görünümü kendisi değiştirdiyse alt seviyeye inilmez.
  Harita.prototype._tikla = function (kod, e) {
    var istek = this._istek, drill = this.options.drill;
    var kayit = this.get(kod);
    this._yayKayit('click', kod, e);
    if (!drill || !kayit || e.defaultPrevented || !this._gecerli(istek)) return;
    if (kayit.level === 'il') this._git({ level: 'ilce', il: kod, bolge: null });
    else if (kayit.level === 'bolge' && drill === 'bolge') this._git({ level: 'il', il: null, bolge: kod });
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
        if (kod != null) self._tikla(kod, e);
      },
      mouseover: function (e) {
        var kod = dokunma ? null : kodBul(e.target);
        if (kod === self._ustunde) return;
        self._ustundenAyril(e);
        if (kod == null || !self.svg) return;
        self._ustunde = kod;
        self._vurgula(kod, true);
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
    for (var ad in this._isleyiciler) this.svg.addEventListener(ad, this._isleyiciler[ad]);
  };

  /** Haritayı sayfadan kaldırır; dinleyicileri ve gözlemcileri temizler. */
  Harita.prototype.destroy = function () {
    if (!this.svg) return;
    this._gecisiBitir();
    this._istek++;                         // süren yükleme sonuçlanınca çizmesin
    if (this._izleyici) this._izleyici.disconnect();
    for (var ad in this._isleyiciler) this.svg.removeEventListener(ad, this._isleyiciler[ad]);
    this.off();
    this._kok.textContent = '';            // gölge kökü kaldırılamaz, içi boşaltılır
    if (haritalar.get(this.container) === this) haritalar.delete(this.container);
    this._kayitlar.clear();
    this._gecmis = [];
    this._bekleyen = [];
    this.view = this.svg = this._kok = this._katman = this._sekiller = this._etiketler =
      this._geriDugme = this._ileti = this._izleyici = null;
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

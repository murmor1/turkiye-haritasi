# Türkiye Haritası

Web sayfasına gömülen, etkileşimli SVG Türkiye haritası kütüphanesi: bölge, il ve ilçe seviyelerinde çizer, üzerine gelinen yeri vurgular, tıklamayı bildirir.
Tek bir JavaScript dosyası ile üç veri dosyasından oluşur; başka kütüphaneye, derlemeye ya da sunucuya ihtiyaç duymaz.

**Canlı demo:** https://murmor1.github.io/turkiye-haritasi/demo/

Sürüm: 0.2.0. Genel nesnenin adı `TurkiyeHaritasi` (çalışma adı).

## Hızlı başlangıç

```html
<!DOCTYPE html>
<meta charset="utf-8">
<div id="harita"></div>
<script src="kutuphane/turkiye-haritasi.js"></script>
<script>
  TurkiyeHaritasi.create('#harita', { onClick: function (il) { alert(il.code + ' ' + il.name); } });
</script>
```

Harita, konduğu öğenin genişliğini doldurur; yüksekliği kendisi ayarlar. Sayfanın UTF-8 olması gerekir (Türkçe harfler için).

Çalışan örnekler: [canlı demo](https://murmor1.github.io/turkiye-haritasi/demo/) ya da [demo/index.html](demo/index.html) (indirilen kopyada dosyaya çift tıklamak yeterli).

## Kopyalanacak dosyalar

```
kutuphane/turkiye-haritasi.js
veri/bolgeler.js
veri/iller.js
veri/ilceler.js
```

`kutuphane` ve `veri` klasörleri yan yana kalmalıdır: kütüphane veriyi kendi dosyasına göre `../veri/` klasöründe arar.
Veri başka yerdeyse `dataPath` verin (yol sayfaya göredir). Kütüphaneyi bir paketleyiciyle birleştirir ya da `type="module"` ile yüklerseniz kendi yerini bulamaz, sayfaya göre `veri/` klasörüne bakar; bu durumda da `dataPath` verin.

- Sayfa bilgisayardan (`file://`) da, herhangi bir web sitesinden de açılabilir.
- Veri dosyaları gerektikçe yüklenir: bölge haritası `bolgeler.js`, il haritası `iller.js`, ilçe haritası `ilceler.js` ile (renkler ve il sınırları için) `iller.js` ister.
- Veri dosyasını sayfaya kendiniz de ekleyebilirsiniz (`<script src="veri/iller.js"></script>`). O zaman harita `create()` içinde hemen çizilir, `get()` beklemeden çalışır.
- Aynı dosyayı isteyen birden çok harita olsa da dosya bir kez yüklenir.

Ayrıca `kutuphane/turkiye-haritasi.min.js` bulunur (19 KB, gzip ile yaklaşık 7 KB): aynı kütüphanenin küçültülmüş halidir, istenirse asıl dosyanın yerine eklenir.

## Harita oluşturma

`TurkiyeHaritasi.create(hedef, secenekler)` — `hedef` bir CSS seçici ya da öğedir. Harita nesnesini hemen döndürür.
Öğe bulunamazsa ya da seçenekler geçersizse (bilinmeyen seviye, il kodu gibi) hata fırlatır; bilinmeyen seçenek adları sessizce yok sayılır.
Aynı öğeye ikinci kez harita kurulursa öncekini kapatır.

### Seçenekler

| Seçenek | Tür | Varsayılan | Anlamı |
|---|---|---|---|
| `level` | metin | `'il'` | `'bolge'`, `'il'` ya da `'ilce'`. Verilmez ama `il` verilirse `'ilce'` sayılır |
| `il` | metin/sayı | `null` | Yalnızca bu ilin ilçeleri (plaka). Yalnızca `'ilce'` seviyesinde |
| `bolge` | metin/sayı | `null` | Yalnızca bu bölgenin illeri ya da ilçeleri. `'bolge'` seviyesinde kullanılamaz |
| `drill` | `true`/`false`/`'bolge'` | `false` | `true`: ile tıklayınca ilçelerine iner. `'bolge'`: bölge → il → ilçe (`level: 'bolge'` ile başlatın) |
| `backButton` | `true`/`false`/metin | `true` | `drill` açıkken çıkan geri düğmesi; metin verilirse düğmenin yazısı olur (yoksa “← Geri”) |
| `animation` | sayı | `450` | Görünüm geçişinin süresi (ms); `0` ya da `false` kapatır. İşletim sisteminde “hareketi azalt” açıksa geçiş yapılmaz |
| `hoverColor` | renk/`false` | `'red'` | Üzerine gelinenin rengi; `false` vurguyu kapatır |
| `hoverLabelColor` | renk | `'#fff'` | Üzerine gelinenin yazı rengi |
| `shadow` | `true`/`false` | `true` | Harita ve yazı gölgesi |
| `labels` | `true`/`false` | `true` | Adlar yazılsın mı |
| `minLabelPx` | sayı | `null` | Ekranda bundan küçük kalacak adlar gizlenir. `null`: bölge 4, il 4, ilçe 7 piksel |
| `maxLabelPx` | sayı | `null` | Adların ekranda çıkabileceği en büyük boy. `null`: tek il/bölge gösterilirken 20, Türkiye genelinde sınırsız |
| `fontFamily` | metin | `'Arial, Helvetica, sans-serif'` | Yazı tipi |
| `colors` | metin | `'original'` | `'original'`: verideki renkler (ilçeler ilinin rengini alır); `'bolge'`: bölge renkleri; ya da tek renk (`'#5c9cca'`) |
| `borderColor` | renk | `'#666'` | Sınır rengi |
| `borderWidth` | sayı | `null` | Sınır kalınlığı, **ekran pikseli**. `null`: bölge 1, il 0,5, ilçe 0,3 (tek ilin ilçelerinde 0,5) |
| `parentBorders` | `true`/`false` | `true` | İlçe haritasında il sınırlarını kalın çizer (tek il gösterilirken çizilmez) |
| `regionBorders` | `true`/`false` | `false` | İl ve ilçe haritasında bölge sınırlarını kalın çizer (tek il gösterilirken çizilmez) |
| `parentBorderColor` | renk | `'#444'` | Kalın sınırların rengi |
| `parentBorderWidth` | sayı | `1` | Kalın il sınırı, ekran pikseli; bölge sınırı bunun iki katıdır |
| `labelColor` | renk | `'#000'` | Yazı rengi |
| `keyboard` | `true`/`false` | `false` | Tab ile gezinme, Enter/Boşluk ile tıklama |
| `dataPath` | metin | `null` | Veri klasörü; `null`: kütüphane dosyasına göre `../veri/` |
| `data` | nesne | `null` | Dosya yerine kendi veriniz: `{viewBox, items}` ya da `{bolgeler, iller, ilceler}` |
| `onClick`, `onEnter`, `onLeave` | fonksiyon | `null` | `click`, `enter`, `leave` olaylarının kısa yolu |

`TurkiyeHaritasi.defaults` bu varsayılanları tutar; değiştirirseniz sonra kurulan haritalar yeni değeri kullanır.
`TurkiyeHaritasi.version` sürüm numarasıdır.

### Yöntemler

| Yöntem | Ne yapar |
|---|---|
| `get()` | Ekrandaki bütün kayıtları dizi olarak verir |
| `get(kod)` | Tek kayıt; ekranda yoksa `null` |
| `set(kayit)` / `set([kayit, …])` | `code` ile gösterilen kayıtların yalnızca verilen alanlarını değiştirir |
| `reset()` / `reset(kod)` | Ekrandaki kayıtları (ya da birini) ilk haline döndürür |
| `show({level, il, bolge})` | Başka görünüme geçer. Verilmeyen alan boş sayılır, önceki kapsam korunmaz |
| `back()` | Önceki görünüme döner; önceki yoksa bir şey yapmaz |
| `on(olay, f)` | Olay dinler |
| `off(olay, f)` / `off(olay)` / `off()` | Bir işleyiciyi / olayın bütün işleyicilerini / hepsini kaldırır |
| `destroy()` | Haritayı sayfadan kaldırır |

`set`, `reset`, `show`, `back`, `on`, `off` harita nesnesini döndürür (zincirlenebilir).
Özellikler: `map.ready` (ilk çizimde çözülen, veri yüklenemezse reddedilen Promise) ve `map.view` (ekrandaki görünüm `{level, il, bolge}`; ilk çizime kadar `null`).

Bilinmesi gerekenler:

- **Hazır olmadan:** Veri henüz yüklenmediyse `get()` boş dizi, `get(kod)` `null` döndürür; `set()` ise sıraya alınır ve ilk çizimde uygulanır. `get()` kullanacaksanız `map.ready.then(…)` içinde çağırın ya da veri dosyasını sayfaya kendiniz ekleyin.
- **`get()` kopya verir:** Dönen nesneyi değiştirmek haritayı değiştirmez; `set()` ile geri verin.
- **`set()` yalnızca ekrandakilere işler:** Ekranda olmayan kodlar uyarı vermeden atlanır. Uygulanan değişiklikler seviye başına saklanır: başka görünüme geçip dönünce kaybolmaz. İlçeleri boyamak için o ilçeler ekrana geldikten sonra (`viewchange` olayında) `set()` çağırın.
- **Kalınlıklar:** `borderwidth` ekran pikselidir; harita büyüyüp yakınlaşınca çizgi kalınlaşmaz.
- **`display: 'none'`** yalnızca şekli gizler; yazıyı da gizlemek için `label: { display: 'none' }` verin.

### Olaylar

| Olay | İşleyiciye gelen | Ne zaman |
|---|---|---|
| `click` | `(kayit, domOlayi)` | Tıklama; `keyboard: true` ise Enter/Boşluk da |
| `enter` | `(kayit, domOlayi)` | Fare üzerine geldi |
| `leave` | `(kayit, domOlayi)` | Fare ayrıldı; görünüm değiştiği için ayrıldıysa `domOlayi` boştur |
| `viewchange` | `(gorunum)` | Görünüm değişti (ilk çizimde gelmez). Yeni kayıtlar hazırdır, geçiş hareketi sürüyor olabilir |
| `ready` | `(harita)` | İlk çizim bitti |
| `error` | `(hata)` | Veri dosyası yüklenemedi; aynı ileti haritanın üzerinde de görünür |

- **İnmeyi engelleme:** `drill` açıkken önce `click` bildirilir, sonra alt seviyeye inilir. İşleyicide `domOlayi.preventDefault()` çağırırsanız inilmez.
- **Dokunmatik ekran:** Yalnızca `click` gelir; `enter`/`leave` ve vurgu yoktur.

### Kayıt biçimi

`get('35')`, il haritasında:

```json
{
  "code": "35", "name": "İzmir",
  "bgcolor": "#FFD4D4", "borderwidth": 0.5, "bordercolor": "#666", "display": "inline",
  "label": { "color": "#000", "fontsize": 48, "text": "İzmir", "display": "inline", "x": 410, "y": 1360 },
  "level": "il", "bolge": "3"
}
```

`get('43-kutahya')`, Türkiye geneli ilçe haritasında (merkez ilçe olduğu için `merkez` alanı da var; diğer ilçelerde bu alan yoktur):

```json
{
  "code": "43-kutahya", "name": "Kütahya",
  "bgcolor": "#FFDEA9", "borderwidth": 0.3, "bordercolor": "#666", "display": "inline",
  "label": { "color": "#000", "fontsize": 26, "text": "Kütahya", "display": "inline", "x": 1112.1, "y": 913 },
  "level": "ilce", "il": "43", "bolge": "3", "merkez": true
}
```

`set()` ile değişebilen alanlar: `bgcolor`, `borderwidth`, `bordercolor`, `display` ve `label` içindekiler. `fontsize`, `x`, `y` harita birimidir (haritanın tam genişliği yaklaşık 5117 birim); `x` yazının sol başı, `y` taban çizgisidir.

### Kodlar

- **Bölge:** `1` Akdeniz, `2` Doğu Anadolu, `3` Ege, `4` Güneydoğu Anadolu, `5` İç Anadolu, `6` Karadeniz, `7` Marmara.
- **İl:** plaka kodu, başında sıfır olmadan: `'6'` Ankara, `'34'` İstanbul (`'06'` geçersizdir).
- **İlçe:** `<plaka>-<ad>`; ad küçük harfli, Türkçe harfsiz ve tireli yazılır: `'35-cesme'`, `'34-eyupsultan'`, `'55-19-mayis'`. Merkez ilçede ad, il adıdır: `'43-kutahya'`.

Bir ilçenin kodunu bulmak için `veri/ilceler.js` dosyasında adını aratın (`"code"` alanı) ya da ilin ilçelerini listeleyin:

```js
var map = TurkiyeHaritasi.create('#harita', { level: 'ilce', il: '35' });
map.ready.then(function () {
  map.get().forEach(function (ilce) { console.log(ilce.code, ilce.name); });
});
```

## Tarifler

Örnekler sayfada `<div id="harita"></div>` olduğunu ve kütüphanenin eklendiğini varsayar.

**İlleri veriye göre boyama**

```js
var satis = { '6': 120, '34': 480, '35': 210 };      // plaka: değer
var map = TurkiyeHaritasi.create('#harita', { colors: '#eeeeee' });
map.set(Object.keys(satis).map(function (kod) {
  return { code: kod, bgcolor: satis[kod] > 200 ? '#0d4a82' : '#74add9', label: { color: '#fff' } };
}));
```

**Tek ilin ilçeleri**

```js
TurkiyeHaritasi.create('#harita', { il: '35' });
```

**İlden ilçeye inme** (inince o ilin bir ilçesini boyar)

```js
var map = TurkiyeHaritasi.create('#harita', { drill: true, backButton: '← Türkiye' });
map.on('viewchange', function (gorunum) {
  if (gorunum.level === 'ilce') map.set({ code: '34-kadikoy', bgcolor: 'gold' });
});
```

**Bölge haritası** (bölge → il → ilçe inişli)

```js
TurkiyeHaritasi.create('#harita', { level: 'bolge', drill: 'bolge' });
```

**Tıklamaya tepki verme** (Ankara'da ilçelere inmeyi engeller)

```js
var map = TurkiyeHaritasi.create('#harita', { drill: true });
map.on('click', function (kayit, olay) {
  console.log(kayit.level, kayit.code, kayit.name);
  if (kayit.code === '6') olay.preventDefault();
});
```

**Haritadaki yazıyı değiştirme** (kayıttaki `name` değişmez)

```js
var map = TurkiyeHaritasi.create('#harita');
map.set({ code: '34', label: { text: 'İSTANBUL', color: 'navy' } });
```

**Aynı sayfada birden çok harita**

```html
<div id="sol"></div>
<div id="sag"></div>
<script>
  var sol = TurkiyeHaritasi.create('#sol', { bolge: '6' });
  var sag = TurkiyeHaritasi.create('#sag', { il: '61' });
</script>
```

**Geri düğmesini biçimleme** — harita sayfanın CSS'inden yalıtılmıştır (Shadow DOM); geri düğmesine `::part(geri)`, yükleme/hata iletisine `::part(ileti)` ile ulaşılır.

```html
<style>
  #harita::part(geri) { background: #1f5f99; color: #fff; }
</style>
<script>
  TurkiyeHaritasi.create('#harita', { drill: true });
</script>
```

## Veri

- 7 bölge, 81 il, 973 ilçe. İlçe sayısı ve adları, İçişleri Bakanlığı Mülki İdare Envanteri ile 30.12.2026'da karşılaştırıldı.
- Projedeki eşleştirme listesi İngilizce Vikipedi'nin ilçe listesidir (29.12.2026); ilçelerin haritadaki yerleri OpenStreetMap koordinatlarıyla sınandı.
- 51 merkez ilçe il adını taşır ve `merkez: true` alanı vardır.

| Dosya | Boyut (bayt) | gzip ile yaklaşık |
|---|---|---|
| `kutuphane/turkiye-haritasi.js` | 37.764 | 12.260 |
| `veri/bolgeler.js` | 59.347 | 22.651 |
| `veri/iller.js` | 124.729 | 45.768 |
| `veri/ilceler.js` | 402.070 | 138.719 |

`veri/` altında “orta” ayrıntı düzeyi bulunur. Veriyi üreten araçlar bu depoya dahil değildir.

## Bilinen sınırlar

- Yalnızca Chrome'da (ekransız kipte) denendi; Firefox, Safari, Edge ve gerçek telefonlarda denenmedi.
- Türkiye geneli ilçe haritasında ilçe adları, harita yaklaşık 1380 pikselden darken görünmez; daha genişte de yalnızca büyük ilçelerinki görünür. Tek ile inince ya da `minLabelPx` düşürülünce çıkar.
- İl adları da harita yaklaşık 430 pikselden darken (telefonda dik ekran) görünmez.
- “Marmara Bölgesi”, “Akdeniz Bölgesi” ve “Kahramanmaraş” yazılarının yeri kusurludur. `set()` ile `label: { x, y }` verilerek kaydırılabilir.
- Sınırlar sadeleştirilmiştir; ölçüm ya da resmî işlem için uygun değildir. Kaynak harita Kasım 2020 tarihlidir.

## Lisans

- Kütüphane kodu (`kutuphane/` ve `demo/`): MIT lisansı, bkz. [LICENSE](LICENSE).
- Harita verisi (`veri/`): MIT kapsamında değildir; kaynağının koşullarına tabidir ve atıf satırlarının gösterilmesi gerekir. Kaynak ve atıf bilgisi: [LISANS-ATIF.md](LISANS-ATIF.md). Demo sayfası atıf satırını gösterir; haritayı gömen siteler de göstermelidir (bkz. [LISANS-ATIF.md](LISANS-ATIF.md)).

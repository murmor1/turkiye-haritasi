# Türkiye Haritası

Web sayfasına gömülen, etkileşimli SVG Türkiye haritası kütüphanesi: bölge, il ve ilçe seviyelerinde çizer, üzerine gelinen yeri vurgular, tıklamayı bildirir; verdiğiniz değerlere göre boyar, lejant ve ipucu gösterir.
Tek bir JavaScript dosyası ile üç veri dosyasından oluşur; başka kütüphaneye, derlemeye ya da sunucuya ihtiyaç duymaz.

**Canlı demo:** [murmor1.github.io/turkiye-haritasi/demo](https://murmor1.github.io/turkiye-haritasi/demo/)

Sürüm: 0.3.0 ([değişiklikler](DEGISIKLIKLER.md)). Genel nesnenin adı `TurkiyeHaritasi` (çalışma adı).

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

Bütün özellikler bir arada: [canlı demo](https://murmor1.github.io/turkiye-haritasi/demo/) ya da [demo/index.html](demo/index.html) (indirilen kopyada dosyaya çift tıklamak yeterli).

## Örnekler

Her biri tek HTML dosyasıdır, kullandığı kodu altında gösterir. Hepsi: [canlı](https://murmor1.github.io/turkiye-haritasi/ornekler/), [ornekler/index.html](ornekler/index.html).

- **Tek il panosu** ([canlı](https://murmor1.github.io/turkiye-haritasi/ornekler/tek-il.html), [dosya](ornekler/tek-il.html)): bir ilin ilçelerini uydurma değerlere göre boyar; harita, kart ve sıralı tablo birlikte seçilir, il adreste kalır (`#il=35`).
- **İl / ilçe seçici** ([canlı](https://murmor1.github.io/turkiye-haritasi/ornekler/il-ilce-secici.html), [dosya](ornekler/il-ilce-secici.html)): adres formu için, haritayla birbirini izleyen iki liste.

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

Ayrıca `kutuphane/turkiye-haritasi.min.js` bulunur (36 KB, gzip ile yaklaşık 13 KB): aynı kütüphanenin küçültülmüş halidir, istenirse asıl dosyanın yerine eklenir.

## Harita oluşturma

`TurkiyeHaritasi.create(hedef, secenekler)` — `hedef` bir CSS seçici ya da öğedir. Harita nesnesini hemen döndürür.
Öğe bulunamazsa ya da seçenekler geçersizse (bilinmeyen seviye, il kodu gibi) hata fırlatır; bilinmeyen seçenek adları sessizce yok sayılır.
Aynı öğeye ikinci kez harita kurulursa öncekini kapatır.

### Seçenekler

| Seçenek | Tür | Varsayılan | Anlamı |
|---|---|---|---|
| `level` | metin | `'il'` | `'bolge'`, `'il'`, `'ilce'` ya da `groups` ile eklediğiniz bir seviye. Verilmez ama `il` ya da `grup` verilirse `'ilce'` sayılır |
| `il` | metin/sayı | `null` | Yalnızca bu ilin ilçeleri (plaka). Yalnızca `'ilce'` ve grup seviyelerinde |
| `bolge` | metin/sayı | `null` | Yalnızca bu bölgenin illeri ya da ilçeleri. `'bolge'` seviyesinde kullanılamaz |
| `groups` | metin/nesne/dizi | `null` | Kendi seviyeleriniz (bkz. [Kendi gruplarınız](#kendi-gruplarınız)): veri dosyasının adı ya da `{level, viewBox, items}` |
| `grup`, `grupSeviyesi` | metin | `null` | Yalnızca bu grubun ilçeleri. `grupSeviyesi` boşsa `groups` içindeki ilk seviye |
| `drill` | `true`/`false`/`'bolge'` | `false` | `true`: ile ya da gruba tıklayınca ilçelerine iner. `'bolge'`: bölge → il → ilçe (`level: 'bolge'` ile başlatın) |
| `backButton` | `true`/`false`/metin | `true` | `drill` açıkken çıkan geri düğmesi; metin verilirse düğmenin yazısı olur (yoksa “← Geri”) |
| `animation` | sayı | `450` | Görünüm geçişinin süresi (ms); `0` ya da `false` kapatır. İşletim sisteminde “hareketi azalt” açıksa geçiş yapılmaz |
| `hoverMode` | metin | `'color'` | Vurgu biçimi. `'color'`: `hoverColor` ile boyar; `'outline'`: `hoverColor` renginde çerçeve çizer; `'brighten'`: rengi açar, kenarı koyulaştırır. Son ikisinde veri rengi görünür kalır |
| `hoverColor` | renk/`false` | `'red'` | Üzerine gelinenin (ya da çerçevesinin) rengi; `false` her kipte vurguyu kapatır |
| `hoverLabelColor` | renk | `'#fff'` | Üzerine gelinenin yazı rengi; yalnızca `hoverMode: 'color'` |
| `shadow` | `true`/`false` | `true` | Harita ve yazı gölgesi |
| `labels` | `true`/`false` | `true` | Adlar yazılsın mı |
| `minLabelPx` | sayı | `null` | Ekranda bundan küçük kalacak adlar gizlenir. `null`: bölge 4, il 4, ilçe 7 piksel |
| `maxLabelPx` | sayı | `null` | Adların ekranda çıkabileceği en büyük boy. `null`: tek il/bölge gösterilirken 20, Türkiye genelinde sınırsız |
| `fontFamily` | metin | `'Arial, Helvetica, sans-serif'` | Yazı tipi |
| `colors` | metin | `'original'` | `'original'`: verideki renkler (ilçeler ilinin rengini alır); `'bolge'`: bölge renkleri; ya da tek renk (`'#5c9cca'`) |
| `borderColor` | renk | `'#666'` | Sınır rengi |
| `borderWidth` | sayı | `null` | Sınır kalınlığı, **ekran pikseli**. `null`: bölge 1, il 0,5, ilçe 0,3 (tek ilin ilçelerinde 0,5) |
| `parentBorders` | `true`/`false` | `true` | İlçe ve grup haritasında il sınırlarını kalın çizer (tek il gösterilirken çizilmez) |
| `regionBorders` | `true`/`false` | `false` | İl ve ilçe haritasında bölge sınırlarını kalın çizer (tek il gösterilirken çizilmez) |
| `parentBorderColor` | renk | `'#444'` | Kalın sınırların rengi |
| `parentBorderWidth` | sayı | `1` | Kalın il sınırı, ekran pikseli; bölge sınırı bunun iki katıdır |
| `labelColor` | renk | `'#000'` | Yazı rengi |
| `autoLabelColor` | `true`/`false`/`'all'` | `true` | `data()` ile boyanan kayıtta yazı rengi zeminde okunmuyorsa (karşıtlık 4,5'in altındaysa) siyah ya da beyaz yapar. `'all'`: `set()` ile boyananda da. `false`: yazı rengi hiç değişmez |
| `keyboard` | `true`/`false` | `false` | Tab ile gezinme, Enter/Boşluk ile tıklama |
| `dataPath` | metin | `null` | Veri klasörü; `null`: kütüphane dosyasına göre `../veri/` |
| `data` | nesne | `null` | Dosya yerine kendi veriniz: `{viewBox, items}` ya da `{bolgeler, iller, ilceler}` |
| `values` | nesne/dizi | `null` | Kayıtlara bağlanacak değerler; `map.data(values, rule)` ile aynı (bkz. [Veri katmanı](#veri-katmanı)) |
| `rule` | nesne | `null` | Değerlerin renk kuralı |
| `dataTransition` | sayı | `300` | Değerler yenilenince renk geçişinin süresi (ms); `0` kapatır |
| `legend` | `true`/`false`/nesne | `false` | Lejant; ayarları: `{position, title, format, otherLabel, noDataLabel}` |
| `tooltip` | `true`/`false`/fonksiyon | `false` | İmleci izleyen ipucu; fonksiyon `(kayit)` alır, metin ya da Node döndürür |
| `selectable` | `true`/`false`/`'multi'` | `false` | Tıklayınca seçme: `true` tek, `'multi'` çok kayıt |
| `selectedStyle` | nesne | `null` | Seçim çerçevesi `{color, width}` (kalınlık ekran pikseli). `null`: `{color: '#111', width: 2.5}` |
| `onClick`, `onEnter`, `onLeave`, `onSelect` | fonksiyon | `null` | `click`, `enter`, `leave`, `select` olaylarının kısa yolu |

`TurkiyeHaritasi.defaults` bu varsayılanları tutar; değiştirirseniz sonra kurulan haritalar yeni değeri kullanır.
`TurkiyeHaritasi.version` sürüm numarasıdır.

### Yöntemler

| Yöntem | Ne yapar |
|---|---|
| `get()` | Ekrandaki bütün kayıtları dizi olarak verir |
| `get(kod)` | Tek kayıt; ekranda yoksa `null` |
| `set(kayit)` / `set([kayit, …])` | `code` ile gösterilen kayıtların yalnızca verilen alanlarını değiştirir |
| `reset()` / `reset(kod)` | Ekrandaki kayıtları (ya da birini) ilk haline döndürür; bağlı değerlerin rengi kalır |
| `data(satirlar, kural)` | Değerleri kayıtlara bağlar ve boyar; `data(null)` kaldırır, `data()` ekrandaki seviyenin satırlarını verir |
| `select(kod)` / `select([kod, …])` / `select(null)` | Seçimi değiştirir / kaldırır |
| `selected()` | Ekrandaki seçili kayıtlar (her zaman dizi) |
| `show({level, il, bolge, grup, grupSeviyesi})` | Başka görünüme geçer. Verilmeyen alan boş sayılır, önceki kapsam korunmaz |
| `back()` | Önceki görünüme döner; önceki yoksa bir şey yapmaz |
| `on(olay, f)` | Olay dinler |
| `off(olay, f)` / `off(olay)` / `off()` | Bir işleyiciyi / olayın bütün işleyicilerini / hepsini kaldırır |
| `destroy()` | Haritayı sayfadan kaldırır |

`set`, `reset`, `data` (satır verildiğinde), `select`, `show`, `back`, `on`, `off` harita nesnesini döndürür (zincirlenebilir).
Özellikler: `map.ready` (ilk çizimde çözülen, veri yüklenemezse reddedilen Promise) ve `map.view` (ekrandaki görünüm `{level, il, bolge}`, grup kapsamında ayrıca `grup` ve `grupSeviyesi`; ilk çizime kadar `null`).

Bilinmesi gerekenler:

- **Hazır olmadan:** Veri henüz yüklenmediyse `get()` boş dizi, `get(kod)` `null` döndürür; `set()` ise sıraya alınır ve ilk çizimde uygulanır. `data()` ve `select()` de beklemeden çağrılabilir. `get()` kullanacaksanız `map.ready.then(…)` içinde çağırın ya da veri dosyasını sayfaya kendiniz ekleyin.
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
| `select` | `(kayitlar, domOlayi)` | Seçim değişti. `kayitlar` her zaman dizidir, seçim kalktıysa boştur; `select()` çağrısından geldiyse `domOlayi` boştur |
| `viewchange` | `(gorunum)` | Görünüm değişti (ilk çizimde gelmez). Yeni kayıtlar hazırdır, geçiş hareketi sürüyor olabilir |
| `ready` | `(harita)` | İlk çizim bitti |
| `error` | `(hata)` | Veri dosyası yüklenemedi; aynı ileti haritanın üzerinde de görünür |

- **İnmeyi engelleme:** `drill` açıkken önce `click` bildirilir, sonra alt seviyeye inilir. İşleyicide `domOlayi.preventDefault()` çağırırsanız inilmez (`selectable` açıksa kayıt bunun yerine seçilir).
- **Dokunmatik ekran:** `click` (ve `selectable` açıksa `select`) gelir; `enter`/`leave` ve vurgu yoktur. İpucu dokununca açılır, harita dışına ya da haritanın boş yerine dokununca kapanır.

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

`data()` ile satırı olan kayıtlarda iki alan daha bulunur: `value` (değer) ve `datum` (satırın bütün alanlarıyla kopyası).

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

## Veri katmanı

`map.data(satirlar, kural)` değerleri kodlarına göre kayıtlara bağlar, renkleri kurala göre kendisi hesaplar. Kurulurken vermek için `values` ve `rule` seçeneklerini kullanın.

**Satırlar** üç biçimde verilebilir; ek alanlar saklanır, işleyicilere ve ipucuna `kayit.datum` içinde gelir:

```js
map.data({ '6': 12, '34': 40 }, kural);
map.data({ '6': { value: 12, not: 'ek alan' } }, kural);
map.data([{ code: '6', value: 12, not: 'ek alan' }], kural);
```

**Kural** alanları:

| Alan | Tür | Anlamı |
|---|---|---|
| `type` | metin | `'category'` ya da `'scale'` |
| `colors` | nesne/dizi | `category`: `{deger: renk}`; `scale`: en az iki renk, küçükten büyüğe |
| `other` | renk | `category`: `colors` içinde olmayan değerler (varsayılan `'#ccc'`) |
| `patterns` | nesne | `category`: `{deger: desen}`. Desenler: `'cizgi'`, `'ters-cizgi'`, `'kare'`, `'nokta'` |
| `intensity` | nesne | `category`: `{field, domain, min, title}`. Rengi satırın `field` alanına göre açar: aralığın altında rengin `min` kadarı (varsayılan `0.35`), üstünde tamamı. Alan boşsa renk açılmaz. `title` lejantta yazar |
| `domain` | dizi/`'auto'` | `scale` ve `intensity`: `[enAz, enCok]`; `'auto'` ya da boş: seviyenin bütün satırlarından bulunur. Dışındaki değerler uçtaki rengi alır |
| `steps` | sayı/`null` | `scale`: eşit aralıklı basamak sayısı; boşsa sürekli |
| `noDataColor`, `noDataPattern` | renk, desen | Satırı olmayan, değeri boş ya da (`scale`) sayı olmayan kayıtlar. Varsayılan `'#e4e4e4'`, desensiz |
| `title`, `format` | metin, fonksiyon | Bu seviyenin lejant başlığı ve değer yazısı (`format(deger)`) |
| `flash` | `true`/`false` | `category`: yenilemede kategorisi değişenler kısa süre yanıp söner |
| `level` | metin | Verinin seviyesi; boşsa ekrandaki seviye |

Bilinmesi gerekenler:

- **Seviye başına ayrı veri:** İl ve ilçe verisi birlikte durur; inip çıkınca her seviye kendi verisi ve kuralıyla çizilir. Ekranda olmayan seviyeye `level` ile veri verebilirsiniz.
- **Yenileme:** `type` içermeyen kural eskisini korur, yalnızca verilen alanları değiştirir: `map.data(yeniSatirlar)` yeterlidir. Satırların tamamı değişir, birleştirilmez. `data(null)` satırları kaldırır, kural kalır.
- **Boş veri:** `data([])` bütün kayıtları “veri yok” görünümüne geçirir; `data(null)` ilk renklere döndürür.
- **Öncelik:** ilk renk < veri rengi < veriden sonra `set()` ile verilen `bgcolor` (deseni de kaldırır). Bu `bgcolor`, `reset()` ya da o seviyeye yeni `data()` gelene kadar geçerlidir; `set()` ile verilen öbür alanlar kalır.
- **Geçiş:** Renk geçişi ve `flash` yalnızca var olan veri yenilenince çalışır; işletim sisteminde “hareketi azalt” açıksa çalışmaz.
- **Yazı rengi** koyu zeminde kendiliğinden beyaza (açık renkli `labelColor` seçtiyseniz açık zeminde siyaha) döner; `autoLabelColor: false` bunu kapatır. `set()` ile verdiğiniz `label: { color }` her zaman geçerli kalır.
- **Hatalı kural** (bilinmeyen tür ya da desen; `scale` ve `intensity` için çözülemeyen renk) hata fırlatır; haritadaki veri değişmez.

**Lejant** etkin kurala göre kendiliğinden kurulur; ekranda değeri olan kayıt yoksa gizlenir. `position`: `'bottom-left'` (varsayılan), `'bottom-right'`, `'top-left'`, `'top-right'` haritanın üzerine, `'below'` altına koyar. Türkiye genelinde köşedeki lejant kıyı illerini örter; orada ve dar ekranda `'below'` kullanın. `format(deger)` yazıları, `otherLabel` ve `noDataLabel` “Diğer” ile “Veri yok” yazılarını değiştirir. Kuraldaki `title` lejantınkinden önce gelir; `format` için lejantta `legend.format`, ipucunda kuraldaki `format` önce gelir, yoksa öbürü kullanılır.

**İpucu** `true` ise adı ve varsa değeri yazar. Metinler HTML olarak değil düz metin olarak eklenir: veride HTML varsa çalışmaz, olduğu gibi görünür (`\n` satır başı yapar). Biçimli içerik için fonksiyondan bir DOM öğesi döndürün; onun içine koyduğunuz verinin güvenliği size aittir. `null` ya da boş metin döndürülürse ipucu çıkmaz.

**Seçim** şekillerin üstüne çizilen bir çerçevedir, veri rengini kapatmaz. Seçili kayda yeniden tıklamak seçimi kaldırır. Veri yenilenince korunur ve seviye başına tutulur; yeni görünümde bulunmayan kayıtlar seçimden düşer. Görünüm değişince `select` olayı gelmez; `viewchange` içinde `selected()` okuyun. `drill` açıkken inilebilen seviyede tıklama iner, inilemeyen seviyede seçer; `preventDefault()` inmeyi engellerse kayıt seçilir, inilemeyen seviyede çağrılırsa seçme engellenir. `select()` yöntemi `selectable: false` iken de çalışır; `selectable: true` iken yalnızca ilk kodu seçer.

## Kendi gruplarınız

İlçeleri birleştirip kendi seviyenizi ekleyebilirsiniz: satış bölgeleri, servis alanları, müdürlük bölgeleri… Grup seviyesi hazır seviyeler gibi çalışır: `get`/`set`/`reset`, veri katmanı, lejant, ipucu, seçim, vurgu, `show()`, `back()` ve `drill` (gruptan yalnızca kendi ilçelerine iner).

**1. Tanımı yazın** (`satis.json`). `members` ilçe kodları ve/veya plakalardır; plaka ilin bütün ilçeleri demektir:

```json
{
  "level": "satis-bolgeleri",
  "items": [
    { "code": "ist-dogu", "name": "İstanbul Doğu", "label": "Doğu", "members": ["34-kadikoy", "34-uskudar", "34-atasehir"] },
    { "code": "bati", "name": "Batı Bölgesi", "members": ["17", "10", "35-bergama"], "fill": "#cfe8d5" }
  ]
}
```

**2. Veri dosyasını üretin** (yalnızca Node.js ister):

```
node araclar/grup-uret.js satis.json veri/satis-bolgeleri.js
```

Betik üyelerin sınırlarını birleştirir, yazının yerini ve boyunu bulur; `label` ve `fill` isteğe bağlıdır, tanımadığı alanları dosyaya aynen geçirir. Bir ilçe iki grupta geçerse ya da kod yanlışsa durur; hiçbir grupta olmayan ilçeleri uyarı olarak yazar (haritada boş kalırlar). Üçüncü değişken veri klasörüdür (varsayılan `veri/`).

**3. Haritada kullanın.** Dosya adı seviyenin adıyla aynı olmalı ve veri klasöründe durmalıdır; gerektiğinde kendiliğinden yüklenir:

```js
var map = TurkiyeHaritasi.create('#harita', {
  groups: 'satis-bolgeleri',            // birden çoksa dizi
  level: 'satis-bolgeleri',
  drill: true
});
map.data({ 'ist-dogu': 40, 'bati': 25 }, { type: 'scale', colors: ['#deebf7', '#08519c'] });
map.show({ level: 'ilce', grup: 'bati', grupSeviyesi: 'satis-bolgeleri' });
```

- Kayıtta ayrıca `members` bulunur; `il` ve `bolge` yalnızca bütün üyeler aynı ildeyse / bölgedeyse vardır.
- `il` ve `bolge` kapsamı bu alanlara bakar: `show({ level: 'satis-bolgeleri', il: '34' })` yalnızca İstanbul'un içindeki grupları gösterir.
- `parentBorders` il sınırını, bir ilin içinde kalan grupların üzerine çizer; birden çok ile yayılan grubun içinden il sınırı geçmez.
- Birleştirme tarayıcıda yapılmaz; her grubun hazır çizimi (`d`) dosyada bulunmalıdır.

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

**Kategoriye göre boyama** (renk kategoriyi, koyuluk farkı gösterir)

```js
var map = TurkiyeHaritasi.create('#harita', {
  values: { '6': { value: 'A', fark: 12 }, '34': { value: 'B', fark: 3 }, '35': { value: 'A', fark: 30 } },
  rule: {
    type: 'category',
    colors: { A: '#2a78d6', B: '#eb6834' },
    intensity: { field: 'fark', title: 'Fark', domain: [0, 40] },
    patterns: { B: 'nokta' }
  },
  legend: { title: 'Kategoriler', position: 'below' },
  tooltip: true,
  selectable: true,
  hoverMode: 'outline',
  onSelect: function (secili) { console.log(secili.length ? secili[0].name : 'seçim yok'); }
});
map.data({ '6': { value: 'B', fark: 5 } });   // güncelleme: satırların tamamı yenilenir, kural aynı kalır
```

**Sayıya göre boyama** (bir ilin ilçeleri)

```js
TurkiyeHaritasi.create('#harita', {
  il: '35',
  values: [{ code: '35-cesme', value: 18 }, { code: '35-bornova', value: 64 }, { code: '35-odemis', value: 41 }],
  rule: {
    type: 'scale', domain: [0, 100], colors: ['#e8f1fa', '#5a9fd4'], steps: 5,
    noDataPattern: 'cizgi',
    format: function (deger) { return '%' + deger; }
  },
  legend: { title: 'Oran', position: 'top-right' },
  tooltip: function (ilce) { return ilce.name + (ilce.value == null ? '' : ': %' + ilce.value); },
  hoverMode: 'brighten'
});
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

**Geri düğmesini biçimleme** — harita sayfanın CSS'inden yalıtılmıştır (Shadow DOM); geri düğmesine `::part(geri)`, yükleme/hata iletisine `::part(ileti)`, lejanta `::part(legend)`, ipucuna `::part(tooltip)` ile ulaşılır.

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
| `kutuphane/turkiye-haritasi.js` | 68.672 | 21.738 |
| `kutuphane/turkiye-haritasi.min.js` | 35.810 | 12.768 |
| `veri/bolgeler.js` | 59.385 | 22.714 |
| `veri/iller.js` | 124.764 | 45.824 |
| `veri/ilceler.js` | 402.109 | 138.997 |

`veri/` altında “orta” ayrıntı düzeyi bulunur. Bu üç dosyayı üreten araçlar depoya dahil değildir; `araclar/grup-uret.js` yalnızca bunlardan grup üretir.

## Bilinen sınırlar

- Yalnızca Chrome'da (ekransız kipte) denendi; Firefox, Safari, Edge ve gerçek telefonlarda denenmedi. Dokunma yalnızca Chrome'un dokunma benzetimiyle sınandı.
- Lejant, ipucu ve desenler ekran okuyucuyla, yazdırmada ve CSS ile ölçeklenmiş (`transform: scale`) sayfalarda denenmedi.
- İpucu klavyeyle gezinirken açılmaz (`keyboard: true` iken Enter ile seçme çalışır).
- Türkiye geneli ilçe haritasında bütün ilçeler desenliyken veri geçişi yavaş makinelerde takılabilir; gerekirse `dataTransition: 0` verin.
- Türkiye geneli ilçe haritasında ilçe adları, harita yaklaşık 1380 pikselden darken görünmez; daha genişte de yalnızca büyük ilçelerinki görünür. Tek ile inince ya da `minLabelPx` düşürülünce çıkar.
- İl adları da harita yaklaşık 430 pikselden darken (telefonda dik ekran) görünmez.
- “Marmara Bölgesi”, “Akdeniz Bölgesi” ve “Kahramanmaraş” yazılarının yeri kusurludur. `set()` ile `label: { x, y }` verilerek kaydırılabilir.
- Sınırlar sadeleştirilmiştir; ölçüm ya da resmî işlem için uygun değildir. Kaynak harita Kasım 2020 tarihlidir.

## Lisans

- Kütüphane kodu (`kutuphane/`, `araclar/`, `demo/` ve `ornekler/`): MIT lisansı, bkz. [LICENSE](LICENSE).
- Harita verisi (`veri/`) ve ondan `araclar/grup-uret.js` ile üretilen dosyalar: MIT kapsamında değildir; kaynağının koşullarına tabidir ve atıf satırlarının gösterilmesi gerekir. Kaynak ve atıf bilgisi: [LISANS-ATIF.md](LISANS-ATIF.md). Demo sayfası atıf satırını gösterir; haritayı gömen siteler de göstermelidir (bkz. [LISANS-ATIF.md](LISANS-ATIF.md)).

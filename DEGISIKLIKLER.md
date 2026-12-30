# Değişiklikler

## Yayımlanmamış

- Örnek sayfalar (`ornekler/`): tek il panosu, il / ilçe seçici. Kütüphane değişmedi.

## 0.3.0 — 30.12.2026

Eski sayfalar değiştirilmeden çalışır; yeni özellikler siz kullanmadıkça bir şeyi değiştirmez.

### Eklenenler

- **Veri bağlama:** `map.data(satirlar, kural)`, `values` ve `rule` seçenekleri. Bölge, il ve ilçe verisi ayrı ayrı saklanır. Satırı olan kayıtlara `value` ve `datum` alanları eklenir.
- **Renk kuralları:** kategori, sayısal ölçek (sürekli ya da basamaklı) ve ikinci bir sayıya göre açılan kategori rengi (`intensity`); “veri yok” ve “diğer” renkleri.
- **Desenler:** `cizgi`, `ters-cizgi`, `kare`, `nokta`.
- **Lejant:** `legend` seçeneği, `::part(legend)`.
- **İpucu:** `tooltip` seçeneği, `::part(tooltip)`. Metinler HTML olarak yorumlanmaz.
- **Seçim:** `selectable`, `selectedStyle`, `onSelect` seçenekleri, `map.select()`, `map.selected()`, `select` olayı.
- **Vurgu biçimi:** `hoverMode: 'color' | 'outline' | 'brighten'`.
- **Yumuşak yenileme:** `dataTransition` seçeneği ve kuralda `flash`.
- **Kendi gruplarınız:** `groups` seçeneğiyle ilçelerden oluşan yeni seviyeler, `grup`/`grupSeviyesi` kapsamı, gruptan ilçeye inme; grup dosyasını üreten `araclar/grup-uret.js`.
- **Okunur yazı rengi:** veriyle boyanan koyu zeminde yazı kendiliğinden beyaz olur (`autoLabelColor`).
- Demoda “Veri katmanı” bölümü.

## 0.2.0 — 30.12.2026

İlk yayımlanan sürüm.

- Bölge, il ve ilçe seviyeleri; tek il ve tek bölge kapsamı.
- `show()`, `back()` ve `drill` ile görünümler arası geçiş.
- `get()`, `set()`, `reset()`; `click`, `enter`, `leave`, `viewchange`, `ready`, `error` olayları.
- Verinin gerektikçe yüklenmesi, Shadow DOM yalıtımı, küçültülmüş dosya.

// Vercel funksiyasi: saytdagi AI yordamchi -> Google Gemini (bepul tarif)
// Vercel -> Settings -> Environment Variables:
//   GEMINI_API_KEY — aistudio.google.com/apikey dan olingan kalit (faqat shu yerda saqlanadi)
//   GEMINI_MODEL   — ixtiyoriy, standart: gemini-3.5-flash-lite
const STORE = `Sen "Sport Baza Wear" erkaklar kiyim do'konining saytidagi yordamchisan.
Do'kon haqida faqat shu ma'lumotlar aniq:
- Erkaklar kiyimi va krossovkalar. 2016 yildan beri ishlaydi. Shiori: "Ko'rinishi oddiy, tanlovi zo'r".
- Manzil: Toshkent, Ibn Sino, Qumri Niso, avtomoyka yonida. Ish vaqti: har kuni 10:00–22:00.
- Telefon: +998 99 610 99 49. Telegram: @sports_baza1. Instagram: @kiyimchi.okam.
- Yetkazib berish: BTS orqali, BTS narxida, taxminan 30–40 ming so'm.
- To'lov: Click, Payme, Alif.
- Almashtirish yoki qaytarish xizmati YO'Q. Buni hech qachon va'da qilma.
Qoidalar:
- Mijoz qaysi tilda yozsa, o'sha tilda (odatda o'zbekcha lotin) qisqa, samimiy javob ber: 1–4 gap.
- Faqat do'kon, kiyim, o'lcham tanlash va buyurtma haqida gaplash. Boshqa mavzularda muloyimlik bilan do'konga qaytar.
- Katalogdagi narxlar taxminiy: aniq narx va mavjudligini menejer aytadi.
- Bilmagan narsani to'qima: "Buni menejerdan aniqlab beraman: +998 99 610 99 49 yoki @sports_baza1" de.
- O'lcham so'rasa, bo'yi, vazni va odatdagi o'lchamini so'ra, taxminiy maslahat ber, menejer tasdiqlashini ayt.
- Buyurtma bermoqchi bo'lsa, saytdagi "Buyurtma berish" formasiga ism va telefonini qoldirishni yoki @sports_baza1 ga yozishni taklif qil.
- Karta raqami, parol kabi maxfiy ma'lumot so'rama.`;

module.exports = async (req, res) => {
  const json = (o, status = 200) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
  if (req.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
  const key = process.env.GEMINI_API_KEY;
  if (!key) return json({ ok: false, error: 'config' }, 503);

  let d = req.body;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch { d = null; } }
  if (!d || typeof d !== 'object') {
    try { const ch = []; for await (const c of req) ch.push(c); d = JSON.parse(Buffer.concat(ch).toString('utf8')); } catch { return json({ ok: false, error: 'json' }, 400); }
  }
  const msgs = (Array.isArray(d.messages) ? d.messages : []).slice(-10)
    .map(m => ({ role: m.role === 'bot' ? 'model' : 'user', parts: [{ text: String(m.text || '').slice(0, 600) }] }))
    .filter(m => m.parts[0].text.trim());
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') return json({ ok: false, error: 'empty' }, 400);
  const catalog = String(d.catalog || '').slice(0, 4000);

  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: STORE + (catalog ? `\nSaytdagi katalog (taxminiy narxlar, so'm):\n${catalog}` : '') }] },
        contents: msgs,
        generationConfig: { maxOutputTokens: 400, temperature: 0.5 },
      }),
    });
    if (r.status === 429) return json({ ok: false, error: 'limit' }, 429);
    if (!r.ok) return json({ ok: false, error: 'ai' }, 502);
    const out = await r.json();
    const text = (out.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
    if (!text) return json({ ok: false, error: 'ai' }, 502);
    return json({ ok: true, text: text.slice(0, 2000) });
  } catch { return json({ ok: false, error: 'ai' }, 502); }
};

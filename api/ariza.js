// Vercel funksiyasi: sayt formasi -> Telegram bot
// Vercel -> Project -> Settings -> Environment Variables:
//   BOT_TOKEN — @BotFather bergan token (faqat shu yerda saqlanadi, kodga yozilmaydi)
//   CHAT_ID   — arizalar boradigan chat yoki guruh ID (bir nechta bo'lsa vergul bilan)
module.exports = async (req, res) => {
  const json = (o, status = 200) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
  // Tekshiruv: brauzerda /api/ariza ni oching -> sozlamalar holati ko'rinadi (kalitning o'zi ko'rinmaydi)
  if (req.method === 'GET') return json({ ok: true, info: 'ariza funksiyasi ishlayapti', BOT_TOKEN: process.env.BOT_TOKEN ? 'bor' : "YO'Q", CHAT_ID: process.env.CHAT_ID ? 'bor' : "YO'Q" });
  if (req.method !== 'POST') return json({ ok: false, error: 'method' }, 405);
  if (!process.env.BOT_TOKEN || !process.env.CHAT_ID) { console.error('ariza: BOT_TOKEN yoki CHAT_ID Vercel sozlamalarida yo\'q (yoki qo\'shilgandan keyin Redeploy qilinmagan)'); return json({ ok: false, error: 'config' }, 500); }

  let d = req.body;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch { d = null; } }
  if (!d || typeof d !== 'object') {
    try { const chunks = []; for await (const c of req) chunks.push(c); d = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return json({ ok: false, error: 'json' }, 400); }
  }
  if (d.website) return json({ ok: true }); // spam tuzog'i

  const s = (v, n = 200) => String(v ?? '').trim().slice(0, n);
  const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const name = s(d.name, 100), phone = s(d.phone, 30), comment = s(d.comment, 1000);
  const digits = phone.replace(/\D/g, '');
  if (!name || digits.length < 9 || digits.length > 15) return json({ ok: false, error: 'invalid' }, 400);

  const src = [d.utm_source, d.utm_campaign].map(v => s(v, 100)).filter(Boolean).join(' / ');
  const lines = [
    `🆕 <b>Yangi ariza</b>${d.page ? ' — ' + esc(s(d.page, 100)) : ''}`,
    `👤 Ism: ${esc(name)}`,
    `📞 Tel: ${esc(phone)}`,
  ];
  if (comment) lines.push(`💬 Izoh: ${esc(comment)}`);
  if (src) lines.push(`📍 Manba: ${esc(src)}`);
  const text = lines.join('\n');

  const ids = String(process.env.CHAT_ID).split(',').map(x => x.trim()).filter(Boolean);
  let sent = 0;
  for (const chat_id of ids) {
    try {
      const r = await fetch(`https://api.telegram.org/bot${process.env.BOT_TOKEN}/sendMessage`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id, text, parse_mode: 'HTML', disable_web_page_preview: true }),
      });
      if (r.ok) sent++;
      else { const t = await r.text().catch(() => ''); console.error(`ariza: Telegram rad etdi (chat ${chat_id}): ${r.status} ${t.slice(0, 200)}`); }
    } catch (e) { console.error('ariza: Telegramga ulanib bo\'lmadi:', e && e.message); }
  }
  return sent ? json({ ok: true }) : json({ ok: false, error: 'telegram' }, 502);
};

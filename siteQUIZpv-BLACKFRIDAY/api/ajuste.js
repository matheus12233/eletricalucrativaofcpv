// Ajuste manual do painel (temporário): só diminui contadores do dia de hoje. Protegido pela senha do painel.
const crypto = require('crypto');
const { configured, pipeline, dayKey } = require('./_redis');
function same(a, b) { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); }
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  const pass = process.env.PAINEL_SENHA;
  if (!pass || !same(req.headers['x-painel-senha'] || '', pass)) return res.status(401).json({ ok: false });
  if (!configured()) return res.status(500).json({ ok: false });
  try {
    let b = req.body; if (typeof b === 'string') b = JSON.parse(b || '{}');
    const pre = 'q:' + dayKey() + ':';
    const cmds = [];
    for (const o of (b.ops || [])) {
      const [k, f, d] = o;
      if (typeof k !== 'string' || !k.startsWith(pre) || !/^[a-z0-9_]+$/.test(f) || !Number.isInteger(d) || d > 0 || d < -5000) return res.status(400).json({ ok: false, bad: o });
      cmds.push(['HINCRBY', k, f, d]);
    }
    for (const k of (b.del || [])) {
      if (typeof k !== 'string' || !k.startsWith(pre + 's:')) return res.status(400).json({ ok: false, bad: k });
      cmds.push(['DEL', k]);
    }
    if (!cmds.length) return res.status(400).json({ ok: false });
    const out = await pipeline(cmds);
    return res.status(200).json({ ok: true, n: cmds.length, out });
  } catch (e) { return res.status(500).json({ ok: false, erro: String(e) }); }
};

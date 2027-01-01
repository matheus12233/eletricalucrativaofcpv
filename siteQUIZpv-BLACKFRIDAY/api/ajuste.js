// Ajuste manual do painel: só DIMINUI contagens do dia (tirar visitas de bot).
// Protegido pela mesma senha do painel (PAINEL_SENHA). Usado em 01/01/2027 e desativado em seguida.
const { pipeline, dayKey } = require('./_redis');
const same = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length && a === b;
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const pass = process.env.PAINEL_SENHA;
  if (!pass || !same(req.headers['x-painel-senha'] || '', pass)) return res.status(401).end();
  if (req.method !== 'POST') return res.status(405).end();
  let body = req.body; if (typeof body === 'string') body = JSON.parse(body || '{}');
  const P = 'q:' + dayKey() + ':';
  const ops = Array.isArray(body && body.ops) ? body.ops.slice(0, 50) : [];
  const cmds = ops.filter(o => Array.isArray(o) && /^[\w:. \-]+$/.test(o[0]) && /^\w+$/.test(o[1]))
    .map(([k, f, n]) => ['HINCRBY', P + k, f, -Math.abs(parseInt(n, 10) || 0)]);
  const r = cmds.length ? await pipeline(cmds) : [];
  return res.status(200).json({ ok: true, n: cmds.length, r });
};

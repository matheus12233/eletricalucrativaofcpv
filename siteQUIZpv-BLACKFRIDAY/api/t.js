// Recebe os eventos do quiz e da página de vendas e soma no Redis.
const { configured, pipeline, dayKey, cleanSrc } = require('./_redis');

const VALID = /^(view|start|fin|s_([1-9]|1[0-9]|2[0-5])|r_([1-9]|1[0-9]|2[0-5])_[0-5]|a_([1-9]|1[0-9]|2[0-5])|ans_([1-9]|1[0-9]|2[0-5])_[0-5]|sales_view|sales_direto|buy_click|buy_direto|pop_view|buy_pop|pv_[bscmv]|bp_[bscmv]|buy_norm|pop_pos_ck)$/;
const TTL = 60 * 60 * 24 * 400;

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  try {
    let body = req.body;
    if (typeof body === 'string') body = JSON.parse(body || '{}');
    const e = body && body.e;
    if (typeof e !== 'string' || !VALID.test(e)) return res.status(400).end();
    if (!configured()) return res.status(204).end(); // sem banco ainda: ignora em silêncio

    const day = dayKey();
    const src = cleanSrc(body.s);
    const dv = body.d === 'm' || body.d === 'c' ? body.d : null;
    const vr = body.v === 'a' || body.v === 'b' || body.v === 'c' || body.v === 'd' || body.v === 'e' || body.v === 'f' || body.v === 'g' || body.v === 'h' || body.v === 'i' || body.v === 'j' ? body.v : null;
    const kAll = `q:${day}:all`;
    const cmds = [
      ['HINCRBY', kAll, e, 1],
      ['EXPIRE', kAll, TTL],
    ];
    if (src !== 'all') {
      const kSrc = `q:${day}:s:${src}`;
      cmds.push(['HINCRBY', kSrc, e, 1], ['EXPIRE', kSrc, TTL], ['SADD', 'q:sources', src]);
    }
    if (dv) {
      const kDv = `q:${day}:dv:${dv}`;
      cmds.push(['HINCRBY', kDv, e, 1], ['EXPIRE', kDv, TTL]);
      if (src !== 'all') {
        const kSd = `q:${day}:s:${src}:dv:${dv}`;
        cmds.push(['HINCRBY', kSd, e, 1], ['EXPIRE', kSd, TTL]);
      }
    }
    if (vr) {
      const kV = `q:${day}:v:${vr}`;
      cmds.push(['HINCRBY', kV, e, 1], ['EXPIRE', kV, TTL]);
      if (dv) {
        const kVd = `q:${day}:v:${vr}:dv:${dv}`;
        cmds.push(['HINCRBY', kVd, e, 1], ['EXPIRE', kVd, TTL]);
      }
    }
    if (body.f === 1 || body.f === '1') {
      const F = `q:${day}:fb`;
      cmds.push(['HINCRBY', `${F}:all`, e, 1], ['EXPIRE', `${F}:all`, TTL]);
      if (dv) cmds.push(['HINCRBY', `${F}:dv:${dv}`, e, 1], ['EXPIRE', `${F}:dv:${dv}`, TTL]);
      if (vr) {
        cmds.push(['HINCRBY', `${F}:v:${vr}`, e, 1], ['EXPIRE', `${F}:v:${vr}`, TTL]);
        if (dv) cmds.push(['HINCRBY', `${F}:v:${vr}:dv:${dv}`, e, 1], ['EXPIRE', `${F}:v:${vr}:dv:${dv}`, TTL]);
      }
    }
    await pipeline(cmds);
    return res.status(204).end();
  } catch (err) {
    return res.status(204).end(); // nunca atrapalha o visitante
  }
};

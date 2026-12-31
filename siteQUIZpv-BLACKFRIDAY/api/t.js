// Recebe os eventos do quiz e da página de vendas e soma no Redis.
const { configured, pipeline, dayKey, cleanSrc } = require('./_redis');

const VALID = /^(view|start|fin|s_([1-9]|1[0-9]|2[0-5])|r_([1-9]|1[0-9]|2[0-5])_[0-5]|a_([1-9]|1[0-9]|2[0-5])|ans_([1-9]|1[0-9]|2[0-5])_[0-5]|sales_view|sales_direto|buy_click|buy_direto|pop_view|buy_pop|pv_[bscmv]|bp_[bscmv]|buy_norm|pop_pos_ck|up_view|up_buy|up_no|ds_view|ds_buy|ds_no)$/;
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
    // Economia de comandos: só soma (HINCRBY). A validade (EXPIRE) e a lista de origens
    // são gravadas uma vez por visita, no evento "view" / "sales_view".
    const first = e === 'view' || e === 'sales_view';
    const keys = [`q:${day}:all`];
    if (src !== 'all') keys.push(`q:${day}:s:${src}`);
    if (dv) {
      keys.push(`q:${day}:dv:${dv}`);
      if (src !== 'all') keys.push(`q:${day}:s:${src}:dv:${dv}`);
    }
    if (vr) {
      keys.push(`q:${day}:v:${vr}`);
      if (dv) keys.push(`q:${day}:v:${vr}:dv:${dv}`);
    }
    if (body.f === 1 || body.f === '1') {
      const F = `q:${day}:fb`;
      keys.push(`${F}:all`);
      if (dv) keys.push(`${F}:dv:${dv}`);
      if (vr) {
        keys.push(`${F}:v:${vr}`);
        if (dv) keys.push(`${F}:v:${vr}:dv:${dv}`);
      }
    }
    const cmds = keys.map((k) => ['HINCRBY', k, e, 1]);
    if (first) {
      keys.forEach((k) => cmds.push(['EXPIRE', k, TTL]));
      if (src !== 'all') cmds.push(['SADD', 'q:sources', src]);
    }
    await pipeline(cmds);
    return res.status(204).end();
  } catch (err) {
    return res.status(204).end(); // nunca atrapalha o visitante
  }
};

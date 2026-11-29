// Agenda da empresa: agendas externas (Google, iPhone/iCloud, Outlook) importadas por link iCal, bloqueios manuais,
// intervalo entre reuniões, feed para assinar no celular e convite "adicionar à minha agenda" para o cliente.
// Todos os horários internos são de Brasília no formato 'AAAA-MM-DD HH:MM'.
import crypto from 'node:crypto';
import { db } from './db.js';

const cols = db.prepare('PRAGMA table_info(tenants)').all().map((c) => c.name);
for (const [c, d] of [['agenda_intervalo_min', 'INTEGER NOT NULL DEFAULT 0'], ['agenda_feed_token', 'TEXT']])
  if (!cols.includes(c)) db.exec(`ALTER TABLE tenants ADD COLUMN ${c} ${d}`);

db.exec(`
CREATE TABLE IF NOT EXISTS agenda_calendarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  url TEXT NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1,
  ultimo_sync TEXT,
  eventos INTEGER NOT NULL DEFAULT 0,
  erro TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS agenda_ocupado (
  calendario_id INTEGER NOT NULL REFERENCES agenda_calendarios(id) ON DELETE CASCADE,
  tenant_id INTEGER NOT NULL,
  inicio TEXT NOT NULL,
  fim TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_agocup ON agenda_ocupado(tenant_id, inicio);
CREATE TABLE IF NOT EXISTS agenda_bloqueios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  inicio TEXT NOT NULL,
  fim TEXT NOT NULL,
  motivo TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_agbloq ON agenda_bloqueios(tenant_id, inicio);
`);

// ---------- Fuso ----------
const BR = -180; // Brasília, sem horário de verão desde 2019
const utcParaLocal = (d) => new Date(d.getTime() + BR * 60000).toISOString().slice(0, 16).replace('T', ' ');
export const localParaUTC = (l) => new Date(l.replace(' ', 'T') + ':00-03:00');
export const somaMin = (l, m) => utcParaLocal(new Date(localParaUTC(l).getTime() + m * 60000));
const agoraLocal = () => utcParaLocal(new Date());

/** Converte data/hora "de parede" num fuso IANA para UTC. */
function zonaParaUTC(y, mo, d, h, mi, s, tz) {
  const chute = Date.UTC(y, mo - 1, d, h, mi, s);
  try {
    const off = (t) => {
      const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
        .formatToParts(new Date(t)).map((x) => [x.type, x.value]));
      return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t;
    };
    let t = chute - off(chute); t = chute - off(t);
    return new Date(t);
  } catch { return new Date(chute - BR * 60000); } // fuso desconhecido: assume Brasília
}

// ---------- Leitura de iCal (RFC 5545, o que Google, iCloud e Outlook publicam) ----------
function lerData(valor, params = {}) {
  const v = String(valor).trim();
  let m = v.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m || params.VALUE === 'DATE') { m = m || v.match(/^(\d{4})(\d{2})(\d{2})/); return { data: zonaParaUTC(+m[1], +m[2], +m[3], 0, 0, 0, 'America/Sao_Paulo'), diaInteiro: true }; }
  m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, z] = m.map((x, i) => (i && i < 7 ? +x : x));
  if (z) return { data: new Date(Date.UTC(y, mo - 1, d, h, mi, s)) };
  return { data: zonaParaUTC(y, mo, d, h, mi, s, params.TZID || 'America/Sao_Paulo') };
}

function duracaoMs(v) {
  const m = String(v || '').match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!m) return null;
  return ((+m[2] || 0) * 7 * 864e5) + ((+m[3] || 0) * 864e5) + ((+m[4] || 0) * 36e5) + ((+m[5] || 0) * 6e4) + ((+m[6] || 0) * 1e3);
}

const DIAS_RR = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

/** Devolve os intervalos ocupados (UTC) entre `de` e `ate`, expandindo repetições simples. */
export function lerICS(texto, de = new Date(), ate = new Date(Date.now() + 90 * 864e5)) {
  const linhas = String(texto).replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
  const eventos = []; let ev = null;
  for (const l of linhas) {
    if (l === 'BEGIN:VEVENT') { ev = { exdates: [] }; continue; }
    if (l === 'END:VEVENT') { if (ev) eventos.push(ev); ev = null; continue; }
    if (!ev) continue;
    const i = l.indexOf(':'); if (i < 0) continue;
    const [nome, ...ps] = l.slice(0, i).split(';');
    const params = Object.fromEntries(ps.map((p) => { const [k, ...v] = p.split('='); return [k.toUpperCase(), v.join('=').replace(/^"|"$/g, '')]; }));
    const valor = l.slice(i + 1);
    const N = nome.toUpperCase();
    if (N === 'DTSTART') ev.ini = lerData(valor, params);
    else if (N === 'DTEND') ev.fim = lerData(valor, params);
    else if (N === 'DURATION') ev.dur = duracaoMs(valor);
    else if (N === 'RRULE') ev.rrule = Object.fromEntries(valor.split(';').map((p) => p.split('=')));
    else if (N === 'EXDATE') for (const x of valor.split(',')) { const d = lerData(x, params); if (d) ev.exdates.push(d.data.getTime()); }
    else if (N === 'STATUS') ev.status = valor.toUpperCase();
    else if (N === 'TRANSP') ev.transp = valor.toUpperCase();
    else if (N === 'RECURRENCE-ID') ev.recId = lerData(valor, params)?.data.getTime();
    else if (N === 'UID') ev.uid = valor;
  }
  // Ocorrências alteradas (RECURRENCE-ID) substituem a original da série.
  const substituidas = new Set(eventos.filter((e) => e.recId).map((e) => `${e.uid}|${e.recId}`));
  const out = [];
  const add = (a, b) => { if (b > de && a < ate) out.push({ inicio: a, fim: b }); };
  for (const e of eventos) {
    if (!e.ini || e.status === 'CANCELLED' || e.transp === 'TRANSPARENT') continue;
    const ini = e.ini.data;
    const dur = e.fim ? e.fim.data - ini : e.dur ?? (e.ini.diaInteiro ? 864e5 : 0);
    if (dur <= 0) continue;
    if (!e.rrule || e.recId) { add(ini, new Date(ini.getTime() + dur)); continue; }
    const r = e.rrule; const freq = r.FREQ; const passo = Math.max(1, +r.INTERVAL || 1);
    const until = r.UNTIL ? lerData(r.UNTIL)?.data : null; let restam = r.COUNT ? +r.COUNT : Infinity;
    const porDia = r.BYDAY ? r.BYDAY.split(',').map((x) => DIAS_RR[x.slice(-2)]).filter((x) => x !== undefined) : null;
    const pode = (t) => (!until || t <= until) && restam > 0;
    const emite = (t) => { restam--; if (!e.exdates.includes(t.getTime()) && !substituidas.has(`${e.uid}|${t.getTime()}`)) add(t, new Date(t.getTime() + dur)); };
    if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(freq)) { add(ini, new Date(ini.getTime() + dur)); continue; }
    for (let k = 0; k < 2000; k++) {
      let base;
      if (freq === 'DAILY') base = new Date(ini.getTime() + k * passo * 864e5);
      else if (freq === 'WEEKLY') base = new Date(ini.getTime() + k * passo * 7 * 864e5);
      else if (freq === 'MONTHLY') { base = new Date(ini); base.setUTCMonth(ini.getUTCMonth() + k * passo); if (base.getUTCDate() !== ini.getUTCDate()) continue; }
      else { base = new Date(ini); base.setUTCFullYear(ini.getUTCFullYear() + k * passo); }
      if (base > ate || !pode(base)) break;
      if (freq === 'WEEKLY' && porDia && porDia.length) {
        // Semana da ocorrência: começa no dia de DTSTART; cada BYDAY gera uma ocorrência na mesma hora.
        const local0 = new Date(ini.getTime() + BR * 60000).getUTCDay();
        for (const dia of [...porDia].sort((a, b) => ((a - local0 + 7) % 7) - ((b - local0 + 7) % 7))) {
          const t = new Date(base.getTime() + ((dia - local0 + 7) % 7) * 864e5);
          if (t > ate || !pode(t)) break;
          emite(t);
        }
      } else emite(base);
    }
  }
  return out;
}

// ---------- Agendas externas ----------
export function urlSegura(u) {
  let s = String(u || '').trim().replace(/^webcals?:\/\//i, 'https://');
  let url; try { url = new URL(s); } catch { return null; }
  if (url.protocol !== 'https:') return null;
  const h = url.hostname.toLowerCase();
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[)/.test(h) || !h.includes('.')) return null;
  return url.toString();
}

export async function sincronizarCalendario(cal) {
  try {
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 15000);
    const r = await fetch(cal.url, { signal: ctl.signal, headers: { accept: 'text/calendar, */*' }, redirect: 'follow' });
    clearTimeout(to);
    if (!r.ok) throw new Error(`a agenda respondeu ${r.status}${r.status === 404 ? ' (link não encontrado)' : r.status === 401 || r.status === 403 ? ' (link sem permissão; use o endereço secreto/público)' : ''}`);
    const txt = await r.text();
    if (txt.length > 8e6) throw new Error('agenda grande demais (máx. 8 MB)');
    if (!txt.includes('BEGIN:VCALENDAR')) throw new Error('o link não é de uma agenda (iCal/.ics)');
    const evs = lerICS(txt, new Date(Date.now() - 864e5), new Date(Date.now() + 120 * 864e5));
    db.exec('BEGIN');
    try {
      db.prepare('DELETE FROM agenda_ocupado WHERE calendario_id = ?').run(cal.id);
      const ins = db.prepare('INSERT INTO agenda_ocupado (calendario_id, tenant_id, inicio, fim) VALUES (?,?,?,?)');
      for (const e of evs.slice(0, 5000)) ins.run(cal.id, cal.tenant_id, utcParaLocal(e.inicio), utcParaLocal(e.fim));
      db.prepare("UPDATE agenda_calendarios SET ultimo_sync = datetime('now','-3 hours'), eventos = ?, erro = NULL WHERE id = ?").run(evs.length, cal.id);
      db.exec('COMMIT');
    } catch (e) { db.exec('ROLLBACK'); throw e; }
    return { ok: true, eventos: evs.length };
  } catch (e) {
    const msg = e.name === 'AbortError' ? 'a agenda demorou para responder' : e.message;
    db.prepare("UPDATE agenda_calendarios SET ultimo_sync = datetime('now','-3 hours'), erro = ? WHERE id = ?").run(msg, cal.id);
    return { ok: false, erro: msg };
  }
}

export async function sincronizarTodos() {
  for (const c of db.prepare('SELECT * FROM agenda_calendarios WHERE ativo = 1').all()) await sincronizarCalendario(c);
}
let timer = null;
export function iniciarSincronizacao(min = Number(process.env.AGENDA_SYNC_MIN || 10)) {
  if (timer || !(min > 0)) return;
  timer = setInterval(() => sincronizarTodos().catch((e) => console.error('[agenda] sync', e.message)), min * 60000);
  timer.unref?.();
  setTimeout(() => sincronizarTodos().catch(() => {}), 20000).unref?.();
}

// ---------- Ocupação consolidada ----------
/** Tudo que ocupa a agenda a partir de `desde` (local): reuniões, bloqueios e agendas externas. */
export function ocupacao(tenantId, desde) {
  const dia = String(desde).slice(0, 10);
  return [
    ...db.prepare("SELECT inicio, fim, 'reuniao' tipo FROM appointments WHERE tenant_id = ? AND status = 'agendada' AND fim >= ?").all(tenantId, dia),
    ...db.prepare("SELECT inicio, fim, 'bloqueio' tipo FROM agenda_bloqueios WHERE tenant_id = ? AND fim >= ?").all(tenantId, dia),
    ...db.prepare("SELECT o.inicio, o.fim, 'externa' tipo FROM agenda_ocupado o JOIN agenda_calendarios c ON c.id = o.calendario_id WHERE o.tenant_id = ? AND c.ativo = 1 AND o.fim >= ?").all(tenantId, dia),
  ];
}
export const conflita = (ini, fim, ocup, intervalo = 0) =>
  ocup.some((o) => ini < (intervalo && o.tipo === 'reuniao' ? somaMin(o.fim, intervalo) : o.fim) && fim > (intervalo && o.tipo === 'reuniao' ? somaMin(o.inicio, -intervalo) : o.inicio));

// ---------- Feed e convites ----------
const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (m) => '\\' + m);
const icsData = (local) => localParaUTC(local).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
const dobrar = (l) => { const out = []; let s = l; while (s.length > 74) { out.push(s.slice(0, 74)); s = ' ' + s.slice(74); } out.push(s); return out.join('\r\n'); };
function vevento(a, empresa, local, metodo) {
  return ['BEGIN:VEVENT', `UID:ava-${a.id}-${a.tenant_id}@avaconnect.com.br`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART:${icsData(a.inicio)}`, `DTEND:${icsData(a.fim)}`, `SUMMARY:${esc(a.titulo || a.assunto || 'Reunião')}`,
    a.descricao ? `DESCRIPTION:${esc(a.descricao)}` : null, local ? `LOCATION:${esc(local)}` : null,
    `STATUS:${a.status === 'cancelada' ? 'CANCELLED' : 'CONFIRMED'}`, `ORGANIZER;CN=${esc(empresa)}:mailto:agenda@avaconnect.com.br`,
    metodo ? 'BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:Lembrete\r\nTRIGGER:-PT30M\r\nEND:VALARM' : null, 'END:VEVENT'].filter(Boolean).map(dobrar).join('\r\n');
}
const calendario = (nome, eventos, metodo) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//AVA Connect//Agenda//PT-BR', 'CALSCALE:GREGORIAN',
  metodo ? `METHOD:${metodo}` : null, `X-WR-CALNAME:${esc(nome)}`, 'X-WR-TIMEZONE:America/Sao_Paulo', 'REFRESH-INTERVAL;VALUE=DURATION:PT15M', 'X-PUBLISHED-TTL:PT15M',
  ...eventos, 'END:VCALENDAR'].filter(Boolean).join('\r\n') + '\r\n';

export function tokenFeed(tenantId, novo = false) {
  const t = db.prepare('SELECT agenda_feed_token FROM tenants WHERE id = ?').get(tenantId);
  if (t?.agenda_feed_token && !novo) return t.agenda_feed_token;
  const tok = 'ag' + crypto.randomBytes(18).toString('hex');
  db.prepare('UPDATE tenants SET agenda_feed_token = ? WHERE id = ?').run(tok, tenantId);
  return tok;
}
export function tokenConvite(appointmentId) {
  const a = db.prepare('SELECT convite_token FROM appointments WHERE id = ?').get(appointmentId);
  if (a?.convite_token) return a.convite_token;
  const tok = 'cv' + crypto.randomBytes(14).toString('hex');
  db.prepare('UPDATE appointments SET convite_token = ? WHERE id = ?').run(tok, appointmentId);
  return tok;
}
const base = () => (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/$/, '');

/** Links para o cliente salvar a reunião na agenda dele. */
export function linksConvite(tenant, a) {
  const tok = tokenConvite(a.id);
  const g = new URL('https://calendar.google.com/calendar/render');
  g.searchParams.set('action', 'TEMPLATE');
  g.searchParams.set('text', `${a.assunto || 'Reunião'} — ${tenant.nome}`);
  g.searchParams.set('dates', `${icsData(a.inicio)}/${icsData(a.fim)}`);
  if (tenant.reuniao_local) g.searchParams.set('location', tenant.reuniao_local);
  g.searchParams.set('details', `Reunião com ${tenant.nome}. Agendada pelo WhatsApp.`);
  return { google: g.toString(), ics: `${base()}/agenda/convite/${tok}.ics`, pagina: `${base()}/agenda/convite/${tok}` };
}

export function rotasAgenda(app) {
  // Feed para a equipe assinar no Google Agenda, iPhone ou Outlook (atualiza sozinho).
  app.get('/agenda/:token.ics', (req, res) => {
    const t = db.prepare('SELECT * FROM tenants WHERE agenda_feed_token = ?').get(String(req.params.token));
    if (!t || !/^ag[0-9a-f]{36}$/.test(req.params.token)) return res.sendStatus(404);
    const as = db.prepare(`SELECT a.*, ct.nome contato_nome, ct.telefone FROM appointments a JOIN contacts ct ON ct.id = a.contact_id
      WHERE a.tenant_id = ? AND a.inicio >= date('now','-60 days') AND a.status IN ('agendada','realizada','cancelada') ORDER BY a.inicio LIMIT 2000`).all(t.id);
    const bl = db.prepare("SELECT * FROM agenda_bloqueios WHERE tenant_id = ? AND fim >= date('now','-60 days')").all(t.id);
    const evs = [...as.map((a) => vevento({ ...a, titulo: `${a.assunto || 'Reunião'} — ${a.contato_nome || a.telefone}`, descricao: `Cliente: ${a.contato_nome || ''} ${a.telefone || ''}\nMarcada pela AVA.` }, t.nome, t.reuniao_local)),
      ...bl.map((b) => vevento({ id: 'b' + b.id, tenant_id: t.id, inicio: b.inicio, fim: b.fim, titulo: `Bloqueado${b.motivo ? ': ' + b.motivo : ''}` }, t.nome))];
    res.set('content-type', 'text/calendar; charset=utf-8').set('cache-control', 'no-cache').send(calendario(`Reuniões AVA — ${t.nome}`, evs));
  });
  // Convite do cliente: arquivo .ics (iPhone/Outlook abrem direto) e página com os botões.
  app.get('/agenda/convite/:token.ics', (req, res) => {
    const a = db.prepare('SELECT * FROM appointments WHERE convite_token = ?').get(String(req.params.token));
    if (!a) return res.sendStatus(404);
    const t = db.prepare('SELECT * FROM tenants WHERE id = ?').get(a.tenant_id);
    res.set('content-type', 'text/calendar; charset=utf-8').set('content-disposition', 'inline; filename="reuniao.ics"')
      .send(calendario(t.nome, [vevento({ ...a, titulo: `${a.assunto || 'Reunião'} — ${t.nome}` }, t.nome, t.reuniao_local, true)], 'PUBLISH'));
  });
  app.get('/agenda/convite/:token', (req, res) => {
    const a = db.prepare('SELECT * FROM appointments WHERE convite_token = ?').get(String(req.params.token));
    if (!a) return res.status(404).send('Convite não encontrado.');
    const t = db.prepare('SELECT * FROM tenants WHERE id = ?').get(a.tenant_id);
    const l = linksConvite(t, a);
    const h = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const d = new Date(a.inicio.replace(' ', 'T') + ':00Z');
    const quando = `${['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'][d.getUTCDay()]}, ${a.inicio.slice(8, 10)}/${a.inicio.slice(5, 7)}/${a.inicio.slice(0, 4)}, das ${a.inicio.slice(11)} às ${a.fim.slice(11)}`;
    res.send(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${h(a.assunto || 'Reunião')} — ${h(t.nome)}</title><style>body{font-family:system-ui,sans-serif;background:#f4f6fb;margin:0;padding:24px;color:#0b1220}
.c{max-width:440px;margin:30px auto;background:#fff;border-radius:16px;padding:24px;box-shadow:0 6px 24px rgba(0,0,0,.08)}h1{font-size:20px;margin:0 0 6px}
.b{display:block;text-align:center;padding:14px;border-radius:12px;margin-top:10px;text-decoration:none;font-weight:600}.g{background:#1a73e8;color:#fff}.i{background:#0b1220;color:#fff}.m{color:#5b6475}</style></head>
<body><div class="c"><h1>${h(a.assunto || 'Reunião')}</h1><div class="m">${h(t.nome)}</div><p><b>${h(quando)}</b> (horário de Brasília)${t.reuniao_local ? `<br>Local/link: ${/^https?:\/\//.test(t.reuniao_local) ? `<a href="${h(t.reuniao_local)}">${h(t.reuniao_local)}</a>` : h(t.reuniao_local)}` : ''}</p>
${a.status === 'cancelada' ? '<p><b>Esta reunião foi cancelada.</b></p>' : `<a class="b g" href="${h(l.google)}">Adicionar ao Google Agenda</a><a class="b i" href="${h(l.ics)}">Adicionar ao iPhone / Outlook</a>`}</div></body></html>`);
  });
}

// ---------- API do painel ----------
export function apiAgenda(r, tenantOk, podeConfigurar) {
  const cfg = (req, res) => { if (!tenantOk(req, res)) return false; if (podeConfigurar && !podeConfigurar(req)) { res.status(403).json({ erro: 'Sem permissão para configurar' }); return false; } return true; };
  r.get('/tenants/:id/agenda/config', (req, res) => { if (!cfg(req, res)) return;
    res.json({ feed: `${base()}/agenda/${tokenFeed(req.params.id)}.ics`,
      calendarios: db.prepare('SELECT id, nome, ativo, ultimo_sync, eventos, erro FROM agenda_calendarios WHERE tenant_id = ? ORDER BY id').all(req.params.id),
      bloqueios: db.prepare('SELECT * FROM agenda_bloqueios WHERE tenant_id = ? AND fim >= ? ORDER BY inicio LIMIT 200').all(req.params.id, agoraLocal()) }); });
  r.post('/tenants/:id/agenda/feed/novo', (req, res) => { if (!cfg(req, res)) return; res.json({ feed: `${base()}/agenda/${tokenFeed(req.params.id, true)}.ics` }); });
  r.post('/tenants/:id/agenda/calendarios', async (req, res) => { if (!cfg(req, res)) return;
    const url = urlSegura(req.body?.url);
    if (!url) return res.status(400).json({ erro: 'Cole o link iCal da agenda (começa com https:// ou webcal://).' });
    if (db.prepare('SELECT COUNT(*) n FROM agenda_calendarios WHERE tenant_id = ?').get(req.params.id).n >= 10) return res.status(400).json({ erro: 'Limite de 10 agendas conectadas' });
    const nome = String(req.body?.nome || '').trim().slice(0, 60) || (url.includes('google.com') ? 'Google Agenda' : url.includes('icloud.com') ? 'iPhone (iCloud)' : /outlook|office365|live\.com/.test(url) ? 'Outlook' : 'Agenda externa');
    const id = db.prepare('INSERT INTO agenda_calendarios (tenant_id, nome, url) VALUES (?,?,?)').run(req.params.id, nome, url).lastInsertRowid;
    const r2 = await sincronizarCalendario(db.prepare('SELECT * FROM agenda_calendarios WHERE id = ?').get(id));
    res.status(201).json({ id, nome, ...r2 }); });
  const doCal = (req, res) => { const c = db.prepare('SELECT * FROM agenda_calendarios WHERE id = ?').get(req.params.cid);
    if (!c || String(c.tenant_id) !== String(req.params.id)) { res.sendStatus(404); return null; } return c; };
  r.post('/tenants/:id/agenda/calendarios/:cid/sincronizar', async (req, res) => { if (!cfg(req, res)) return; const c = doCal(req, res); if (c) res.json(await sincronizarCalendario(c)); });
  r.delete('/tenants/:id/agenda/calendarios/:cid', (req, res) => { if (!cfg(req, res)) return; const c = doCal(req, res); if (!c) return;
    db.prepare('DELETE FROM agenda_ocupado WHERE calendario_id = ?').run(c.id); db.prepare('DELETE FROM agenda_calendarios WHERE id = ?').run(c.id); res.json({ ok: true }); });
  r.post('/tenants/:id/agenda/bloqueios', (req, res) => { if (!cfg(req, res)) return;
    const n = (v) => String(v || '').replace('T', ' ').slice(0, 16);
    const ini = n(req.body?.inicio), fim = n(req.body?.fim);
    const ok = (v) => /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(v);
    if (!ok(ini) || !ok(fim) || fim <= ini) return res.status(400).json({ erro: 'Informe início e fim do bloqueio (o fim depois do início).' });
    const id = db.prepare('INSERT INTO agenda_bloqueios (tenant_id, inicio, fim, motivo) VALUES (?,?,?,?)').run(req.params.id, ini, fim, String(req.body?.motivo || '').slice(0, 120) || null).lastInsertRowid;
    res.status(201).json({ id }); });
  r.delete('/tenants/:id/agenda/bloqueios/:bid', (req, res) => { if (!cfg(req, res)) return;
    db.prepare('DELETE FROM agenda_bloqueios WHERE id = ? AND tenant_id = ?').run(req.params.bid, req.params.id); res.json({ ok: true }); });
  // Visão da semana: tudo que ocupa a agenda nos próximos dias.
  r.get('/tenants/:id/agenda/ocupacao', (req, res) => { if (!tenantOk(req, res)) return;
    const desde = agoraLocal().slice(0, 10); const ate = somaMin(desde + ' 00:00', 14 * 1440).slice(0, 10);
    res.json(ocupacao(req.params.id, desde).filter((o) => o.inicio < ate).sort((a, b) => a.inicio.localeCompare(b.inicio))); });
}

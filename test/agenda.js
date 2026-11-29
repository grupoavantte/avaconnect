// Teste da agenda: iCal externo (Google/iPhone/Outlook), bloqueios, intervalo, remarcação, cancelamento, convite e planos editáveis.
process.env.DB_PATH = `/tmp/ava-agenda-${Date.now()}.db`;
let icsResposta = '';
globalThis.fetch = async (url) => {
  url = String(url);
  if (url.startsWith('https://agenda.exemplo.com/')) return { ok: true, status: 200, text: async () => icsResposta };
  if (url.includes('graph.facebook.com')) return { ok: true, status: 200, json: async () => ({ messages: [{ id: 'w1' }] }), headers: new Map() };
  throw new Error('URL inesperada ' + url);
};
const { db } = await import('../src/db.js');
const v = await import('../src/vendas.js');
const ag = await import('../src/agenda.js');
const { PLANS } = await import('../src/plans.js');
const pa = await import('../src/planos-admin.js');
let ok = 0;
const check = (c, m) => { if (!c) { console.error('FALHOU:', m); process.exit(1); } ok++; console.log('ok -', m); };

// ---------- Leitura de iCal ----------
const de = new Date('2030-01-01T00:00:00Z'), ate = new Date('2030-03-01T00:00:00Z');
const ics = (corpo) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${corpo}END:VCALENDAR\r\n`;
const ev = (linhas) => `BEGIN:VEVENT\r\n${linhas.join('\r\n')}\r\nEND:VEVENT\r\n`;
let r = ag.lerICS(ics(ev(['UID:a', 'DTSTART:20300107T130000Z', 'DTEND:20300107T140000Z', 'SUMMARY:Dentista'])), de, ate);
check(r.length === 1 && r[0].inicio.toISOString() === '2030-01-07T13:00:00.000Z', 'evento em UTC');
r = ag.lerICS(ics(ev(['UID:b', 'DTSTART;TZID=America/Sao_Paulo:20300107T100000', 'DTEND;TZID=America/Sao_Paulo:20300107T110000'])), de, ate);
check(r[0].inicio.toISOString() === '2030-01-07T13:00:00.000Z', 'evento com fuso de São Paulo vira o UTC certo');
r = ag.lerICS(ics(ev(['UID:c', 'DTSTART;TZID=Europe/Lisbon:20300107T150000', 'DURATION:PT1H30M'])), de, ate);
check(r[0].inicio.toISOString() === '2030-01-07T15:00:00.000Z' && r[0].fim - r[0].inicio === 90 * 60000, 'outro fuso e DURATION');
r = ag.lerICS(ics(ev(['UID:d', 'DTSTART;VALUE=DATE:20300110', 'DTEND;VALUE=DATE:20300111'])), de, ate);
check(r.length === 1 && r[0].fim - r[0].inicio === 864e5, 'dia inteiro bloqueia o dia');
r = ag.lerICS(ics(ev(['UID:e', 'DTSTART:20300107T130000Z', 'DTEND:20300107T140000Z', 'STATUS:CANCELLED']) + ev(['UID:f', 'DTSTART:20300108T130000Z', 'DTEND:20300108T140000Z', 'TRANSP:TRANSPARENT'])), de, ate);
check(r.length === 0, 'cancelado e "disponível" não ocupam a agenda');
r = ag.lerICS(ics(ev(['UID:g', 'DTSTART;TZID=America/Sao_Paulo:20300107T090000', 'DTEND;TZID=America/Sao_Paulo:20300107T093000', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=4',
  'EXDATE;TZID=America/Sao_Paulo:20300109T090000'])), de, ate);
check(r.length === 3 && r.map((x) => x.inicio.toISOString().slice(0, 10)).join() === '2030-01-07,2030-01-14,2030-01-16', 'repetição semanal (seg e qua), COUNT e exceção');
r = ag.lerICS(ics(ev(['UID:h', 'DTSTART:20300101T120000Z', 'DTEND:20300101T130000Z', 'RRULE:FREQ=DAILY;UNTIL=20300105T235959Z']) +
  ev(['UID:h', 'RECURRENCE-ID:20300103T120000Z', 'DTSTART:20300103T180000Z', 'DTEND:20300103T190000Z'])), de, ate);
check(r.length === 5 && r.some((x) => x.inicio.toISOString() === '2030-01-03T18:00:00.000Z') && !r.some((x) => x.inicio.toISOString() === '2030-01-03T12:00:00.000Z'), 'repetição diária com ocorrência alterada');
r = ag.lerICS(ics('BEGIN:VEVENT\r\nUID:i\r\nDTSTART:20300107T13\r\n 0000Z\r\nDTEND:20300107T140000Z\r\nEND:VEVENT\r\n'), de, ate);
check(r.length === 1, 'linhas dobradas (RFC 5545)');

// ---------- Agenda da empresa ----------
const tid = db.prepare("INSERT INTO tenants (nome, plano, painel_token, vendas_ativo, agenda_dias, agenda_inicio, agenda_fim, reuniao_minutos) VALUES ('Clínica', 'profissional', 'tk', 1, '0,1,2,3,4,5,6', '09:00', '12:00', 60)").run().lastInsertRowid;
let tenant = db.prepare('SELECT * FROM tenants WHERE id = ?').get(tid);
const amanha = (() => { const d = new Date(Date.now() - 3 * 36e5 + 2 * 864e5); return d.toISOString().slice(0, 10); })();
const livres0 = v.horariosLivres(tenant, 50, 0, { desde: amanha }).filter((h) => h.startsWith(amanha));
check(livres0.join() === ['09:00', '09:30', '10:00', '10:30', '11:00'].map((h) => `${amanha} ${h}`).join(), 'grade de 30 em 30 dentro do expediente');

// Agenda externa (Google) ocupando 10:00–11:00
const utc = (l) => ag.localParaUTC(l).toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
icsResposta = ics(ev(['UID:x', `DTSTART:${utc(amanha + ' 10:00')}`, `DTEND:${utc(amanha + ' 11:00')}`]));
check(['http://agenda.exemplo.com/a.ics', 'https://localhost/a.ics', 'https://192.168.0.1/a.ics', 'ftp://x', 'https://intranet/a.ics'].every((u) => !ag.urlSegura(u)), 'links inseguros recusados');
check(ag.urlSegura('webcal://p01-caldav.icloud.com/published/2/abc') === 'https://p01-caldav.icloud.com/published/2/abc', 'link webcal do iPhone aceito');
const calId = db.prepare("INSERT INTO agenda_calendarios (tenant_id, nome, url) VALUES (?, 'Google', 'https://agenda.exemplo.com/basic.ics')").run(tid).lastInsertRowid;
let s = await ag.sincronizarCalendario(db.prepare('SELECT * FROM agenda_calendarios WHERE id = ?').get(calId));
check(s.ok && s.eventos === 1, 'agenda externa sincronizada');
let livres = v.horariosLivres(tenant, 50, 0, { desde: amanha }).filter((h) => h.startsWith(amanha));
check(!livres.some((h) => /(09:30|10:00|10:30)$/.test(h)) && livres.includes(`${amanha} 09:00`) && livres.includes(`${amanha} 11:00`), 'IA não oferece horário que bate com o Google Agenda');
icsResposta = 'não é agenda';
s = await ag.sincronizarCalendario(db.prepare('SELECT * FROM agenda_calendarios WHERE id = ?').get(calId));
check(!s.ok && /não é de uma agenda/.test(s.erro) && db.prepare('SELECT COUNT(*) n FROM agenda_ocupado').get().n === 1, 'erro no link mantém os compromissos já lidos');

// Bloqueio manual
db.prepare('INSERT INTO agenda_bloqueios (tenant_id, inicio, fim, motivo) VALUES (?,?,?,?)').run(tid, `${amanha} 11:00`, `${amanha} 12:00`, 'médico');
livres = v.horariosLivres(tenant, 50, 0, { desde: amanha }).filter((h) => h.startsWith(amanha));
check(livres.join() === `${amanha} 09:00`, 'bloqueio manual respeitado');

// Reunião + intervalo
const cid = db.prepare("INSERT INTO contacts (tenant_id, telefone, nome) VALUES (?, '5511999990000', 'Bia')").run(tid).lastInsertRowid;
const conv = db.prepare("INSERT INTO conversations (tenant_id, contact_id, canal) VALUES (?, ?, 'whatsapp')").run(tid, cid).lastInsertRowid;
const ctx = { tenant, contact: db.prepare('SELECT * FROM contacts WHERE id = ?').get(cid), conv: db.prepare('SELECT * FROM conversations WHERE id = ?').get(conv) };
const dia2 = (() => { const d = new Date(Date.now() - 3 * 36e5 + 3 * 864e5); return d.toISOString().slice(0, 10); })();
let msg = await v.agendarReuniao(ctx, { data_hora: `${dia2}T09:00`, assunto: 'Avaliação' });
check(/confirmada/.test(msg) && /\/agenda\/convite\/cv[0-9a-f]+/.test(msg), 'reunião marcada com link para o cliente salvar na agenda');
msg = await v.agendarReuniao(ctx, { data_hora: `${dia2}T10:00` });
check(/já tem reunião marcada/.test(msg), 'não duplica reunião do mesmo cliente sem pedir remarcação');
db.prepare('UPDATE tenants SET agenda_intervalo_min = 30 WHERE id = ?').run(tid);
tenant = db.prepare('SELECT * FROM tenants WHERE id = ?').get(tid);
livres = v.horariosLivres(tenant, 50, 0, { desde: dia2 }).filter((h) => h.startsWith(dia2));
check(!livres.includes(`${dia2} 10:00`) && livres.includes(`${dia2} 10:30`), 'intervalo de 30 min depois da reunião');
check(!livres.includes(`${dia2} 09:30`), 'horário sobreposto nunca é oferecido');
const outro = db.prepare("INSERT INTO contacts (tenant_id, telefone, nome) VALUES (?, '5511999990001', 'Caio')").run(tid).lastInsertRowid;
const ctx2 = { ...ctx, tenant, contact: db.prepare('SELECT * FROM contacts WHERE id = ?').get(outro) };
msg = await v.agendarReuniao(ctx2, { data_hora: `${dia2}T09:30` });
check(/não está livre/.test(msg), 'outro cliente não consegue marcar por cima');

// Remarcação e cancelamento
ctx.tenant = tenant;
msg = await v.agendarReuniao(ctx, { data_hora: `${dia2}T11:00`, remarcar: true });
check(/remarcada/.test(msg), 'remarcação');
const sts = db.prepare('SELECT status, inicio FROM appointments WHERE contact_id = ? ORDER BY id').all(cid);
check(sts[0].status === 'remarcada' && sts[1].status === 'agendada' && sts[1].inicio === `${dia2} 11:00`, 'reunião antiga sai da agenda');
check(v.horariosLivres(tenant, 50, 0, { desde: dia2 }).includes(`${dia2} 09:30`), 'horário antigo volta a ficar livre');
msg = await v.agendarReuniao(ctx, { data_hora: `${dia2}T09:00`, remarcar: true });
check(/remarcada/.test(msg), 'pode remarcar para perto do horário antigo');
const sug = v.sugerirHorarios(tenant, 6);
check(new Set(sug.map((h) => h.slice(0, 10))).size >= 3, 'sugestões espalhadas por vários dias');
check(v.sugerirHorarios(tenant, 6, { periodo: 'tarde' }).length === 0, 'filtro de período (expediente só de manhã)');

// Convite e feed
const ap = db.prepare("SELECT * FROM appointments WHERE contact_id = ? AND status = 'agendada'").get(cid);
const l = ag.linksConvite(tenant, ap);
check(l.google.startsWith('https://calendar.google.com/calendar/render?action=TEMPLATE') && l.google.includes(utc(ap.inicio)), 'link do Google Agenda com horário certo');
const tok = ag.tokenFeed(tid);
check(/^ag[0-9a-f]{36}$/.test(tok) && ag.tokenFeed(tid) === tok && ag.tokenFeed(tid, true) !== tok, 'token do feed estável e trocável');

// ---------- Planos editáveis ----------
check(pa.validarAjuste('essencial', { preco_mensal: 'abc' }).erro, 'valor inválido recusado');
check(pa.validarAjuste('xpto', {}).erro, 'plano inexistente recusado');
pa.salvarAjuste('essencial', { preco_mensal: 597, recursos: 'A\nB\n' }, 'teste');
check(PLANS.essencial.preco_mensal === 597 && PLANS.essencial.preco_anual === 5970 && PLANS.essencial.recursos.join() === 'A,B', 'preço editado vale na hora (anual acompanha)');
pa.aplicarAjustes();
check(PLANS.essencial.preco_mensal === 597, 'ajuste persiste no banco');
pa.restaurarPadrao('essencial');
check(PLANS.essencial.preco_mensal === 497 && PLANS.essencial.recursos.length > 2, 'voltar ao padrão');

console.log(`\n${ok} verificações de agenda e planos OK`);

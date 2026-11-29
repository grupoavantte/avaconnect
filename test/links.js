// Teste dos links de campanha: um número, uma frase por canal, origem marcada e relatório (APIs externas simuladas).
process.env.DB_PATH = `/tmp/ava-links-${Date.now()}.db`;
process.env.ANTHROPIC_API_KEY = 'teste';
const realFetch = globalThis.fetch;
const claude = [];
const json = (d) => ({ ok: true, status: 200, json: async () => d, headers: new Map() });
globalThis.fetch = async (url, opts = {}) => {
  url = String(url);
  if (url.startsWith('http://127.0.0.1')) return realFetch(url, opts);
  if (url.includes('api.anthropic.com')) { claude.push(JSON.parse(opts.body)); return json({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Oi! Como você se chama?' }] }); }
  if (url.includes('graph.facebook.com')) return json({ messages: [{ id: 'wamid.1' }] });
  throw new Error('URL inesperada ' + url);
};
const http = await import('node:http');
const express = (await import('express')).default;
const { db } = await import('../src/db.js');
const { criarAgente } = await import('../src/agents.js');
const { handleIncoming } = await import('../src/engine.js');
const { linksRouter, acharLink } = await import('../src/links.js');
let ok = 0;
const check = (c, m) => { if (!c) { console.error('FALHOU:', m); process.exit(1); } ok++; console.log('ok -', m); };

const tid = db.prepare(`INSERT INTO tenants (nome, plano, painel_token, wa_phone_number_id, wa_token, telefone_responsavel, vendas_ativo)
  VALUES ('Clínica Sol', 'profissional', 'tk', 'PN1', 'tok', '5511999990000', 1)`).run().lastInsertRowid;
criarAgente(tid, { modelo: 'vendas', nome: 'AVA' });
db.prepare("INSERT INTO whatsapp_numbers (tenant_id, telefone, principal, phone_number_id) VALUES (?, '5511988880000', 1, 'PN1')").run(tid);
const T = () => db.prepare('SELECT * FROM tenants WHERE id = ?').get(tid);
let papel = 'dono';
const app = express(); app.use(express.json());
app.use('/api', (req, _r, next) => { req.user = { admin: false, papel, tenantId: tid }; next(); }, linksRouter((req, id) => Number(id) === tid));
const srv = http.createServer(app).listen(0); await new Promise((r) => setTimeout(r, 50));
const BASE = `http://127.0.0.1:${srv.address().port}`;
const call = async (path, method = 'GET', body) => { const r = await realFetch(BASE + '/api' + path, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) }); return { status: r.status, data: await r.json().catch(() => null) }; };

let r = await call(`/tenants/${tid}/links`, 'POST', { nome: 'Instagram', frase: 'Oi! Vim pelo Instagram e quero saber mais.' });
check(r.status === 201, 'link do Instagram criado');
const ig = r.data.id;
const gg = (await call(`/tenants/${tid}/links`, 'POST', { nome: 'Google', frase: 'Oi! Encontrei vocês no Google e quero saber mais.' })).data.id;
check((await call(`/tenants/${tid}/links`, 'POST', { nome: 'X', frase: 'oi' })).status === 400, 'frase curta demais é recusada');
check((await call(`/tenants/${tid}/links`, 'POST', { nome: 'Insta 2', frase: 'oi vim pelo instagram e quero saber mais' })).status === 400, 'frase que se confunde com outra é recusada');
papel = 'atendente';
check((await call(`/tenants/${tid}/links`, 'POST', { nome: 'Y', frase: 'Oi! Vim pelo panfleto da clínica.' })).status === 403, 'atendente não cria link');
papel = 'dono';

let lista = (await call(`/tenants/${tid}/links`)).data;
const lIg = lista.links.find((l) => l.id === ig);
check(lista.numero === '5511988880000' && lIg.url === 'https://wa.me/5511988880000?text=' + encodeURIComponent('Oi! Vim pelo Instagram e quero saber mais.'), 'mesmo número para todos, frase no link');
check(lIg.qr.startsWith('<svg'), 'QR Code gerado');

check(acharLink(tid, 'oi vim pelo INSTAGRAM, e quero saber mais!!')?.id === ig, 'reconhece a frase mesmo com pontuação e maiúsculas diferentes');
check(!acharLink(tid, 'oi, quero saber mais'), 'mensagem comum não é confundida com link');

await handleIncoming(T(), { telefone: '5521911112222', texto: 'Oi! Vim pelo Instagram e quero saber mais.' });
const c1 = db.prepare('SELECT * FROM contacts WHERE telefone = ?').get('5521911112222');
const lead1 = db.prepare('SELECT * FROM leads WHERE contact_id = ?').get(c1.id);
check(lead1?.link_id === ig, 'negócio marcado com o canal Instagram');
check(db.prepare('SELECT link_id FROM conversations WHERE contact_id = ?').get(c1.id).link_id === ig, 'conversa marcada com o canal');
check(JSON.stringify(claude.at(-1).system).includes('link de campanha \\"Instagram'), 'IA sabe de onde o cliente veio e não comenta a frase');
check(db.prepare("SELECT 1 FROM activities WHERE lead_id = ? AND descricao LIKE '%Instagram%'").get(lead1.id), 'histórico do CRM registra a origem');

// Mesmo cliente volta pelo Google: o negócio continua com o primeiro canal
await handleIncoming(T(), { telefone: '5521911112222', texto: 'Oi! Encontrei vocês no Google e quero saber mais.' });
check(db.prepare('SELECT link_id FROM leads WHERE id = ?').get(lead1.id).link_id === ig, 'primeiro canal fica no negócio');

await handleIncoming(T(), { telefone: '5521933334444', texto: 'Oi! Encontrei vocês no Google e quero saber mais.' });
const c2 = db.prepare('SELECT id FROM contacts WHERE telefone = ?').get('5521933334444');
db.prepare("UPDATE leads SET etapa = 'fechado' WHERE contact_id = ?").run(c2.id);
db.prepare("INSERT INTO charges (tenant_id, contact_id, token, descricao, valor, forma, status) VALUES (?, ?, 'cob_t1', 'consulta', 350, 'pix', 'pago')").run(tid, c2.id);
await handleIncoming(T(), { telefone: '5521955556666', texto: 'boa tarde, vocês atendem sábado?' });

lista = (await call(`/tenants/${tid}/links`)).data;
const rg = lista.links.find((l) => l.id === gg), ri = lista.links.find((l) => l.id === ig);
check(ri.contatos === 1 && ri.negocios === 1 && ri.vendas === 0, 'relatório do Instagram');
check(rg.contatos === 1 && rg.negocios === 1 && rg.vendas === 1 && rg.recebido === 350, 'relatório do Google com venda e valor recebido');

// Desligar e editar
await call(`/links/${gg}`, 'PUT', { ativo: false });
check(!acharLink(tid, 'Oi! Encontrei vocês no Google e quero saber mais.'), 'link desligado não marca origem');
check((await call(`/links/${ig}`, 'PUT', { frase: 'Oi! Encontrei vocês no Google e quero saber mais.' })).status === 400, 'edição não pode repetir frase de outro link');
check((await call(`/links/${ig}`, 'DELETE')).status === 200 && !(await call(`/tenants/${tid}/links`)).data.links.some((l) => l.id === ig), 'link apagado');

srv.close();
console.log(`\n${ok} verificações dos links de campanha passaram.`);
process.exit(0);

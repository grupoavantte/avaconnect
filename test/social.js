// Teste da etapa 2a das redes sociais (Instagram e Facebook): só RECEBER os avisos da Meta.
// Nenhuma chamada externa é permitida: qualquer fetch para fora derruba o teste.
process.env.DB_PATH = `/tmp/ava-social-${Date.now()}.db`;
process.env.META_APP_SECRET = 'segredo-de-teste';
process.env.META_VERIFY_TOKEN = 'senha-de-teste';
const realFetch = globalThis.fetch;
const saidas = [];
globalThis.fetch = async (url, opts = {}) => {
  url = String(url);
  if (url.startsWith('http://127.0.0.1')) return realFetch(url, opts);
  saidas.push(url);
  throw new Error('Chamada externa proibida no teste: ' + url);
};

import crypto from 'node:crypto';
const http = await import('node:http');
const express = (await import('express')).default;
const { db } = await import('../src/db.js');
const { rotasSocial, assinaturaValida, verificarEndereco, interpretarAviso, processarEventos } = await import('../src/social.js');
let ok = 0;
const check = (c, m) => { if (!c) { console.error('FALHOU:', m); process.exit(1); } ok++; console.log('ok -', m); };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const assina = (corpo, segredo = process.env.META_APP_SECRET) => 'sha256=' + crypto.createHmac('sha256', segredo).update(corpo).digest('hex');

// ---------- Tabelas ----------
const tabelas = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((t) => t.name);
check(['social_contas', 'social_gatilhos', 'social_comentarios'].every((t) => tabelas.includes(t)), 'as 3 tabelas novas foram criadas');
const antes = db.prepare('SELECT COUNT(*) n FROM conversations').get().n;

// ---------- Assinatura ----------
const corpoX = Buffer.from('{"a":1}');
check(assinaturaValida(corpoX, assina(corpoX)) === true, 'assinatura correta é aceita');
check(assinaturaValida(corpoX, assina(corpoX, 'outro-segredo')) === false, 'assinatura de outro segredo é recusada');
check(assinaturaValida(corpoX, undefined) === false && assinaturaValida(corpoX, '') === false && assinaturaValida(corpoX, 'sha256=abc') === false, 'assinatura ausente, vazia ou curta é recusada');
check(assinaturaValida(Buffer.from('{"a":2}'), assina(corpoX)) === false, 'corpo alterado é recusado');
check(assinaturaValida(corpoX, assina(corpoX), '') === false, 'sem segredo configurado, recusa tudo');

// ---------- Verificação do endereço ----------
check(verificarEndereco({ 'hub.mode': 'subscribe', 'hub.verify_token': 'senha-de-teste', 'hub.challenge': '123' }) === '123', 'verificação com a senha certa devolve o desafio');
check(verificarEndereco({ 'hub.mode': 'subscribe', 'hub.verify_token': 'errada', 'hub.challenge': '123' }) === null, 'senha errada é recusada');
check(verificarEndereco({ 'hub.mode': 'subscribe', 'hub.verify_token': 'x', 'hub.challenge': '1' }, '') === null, 'sem META_VERIFY_TOKEN configurado, recusa');
check(verificarEndereco({ 'hub.verify_token': 'senha-de-teste', 'hub.challenge': '1' }) === null, 'sem o modo subscribe, recusa');

// ---------- Leitura dos avisos ----------
const igMsg = { object: 'instagram', entry: [{ id: 'IG_EMPRESA', time: 1, messaging: [
  { sender: { id: 'IGSID_CLIENTE' }, recipient: { id: 'IG_EMPRESA' }, timestamp: 1700000000, message: { mid: 'm1', text: 'Oi, quero saber o preço' } },
  { sender: { id: 'IG_EMPRESA' }, recipient: { id: 'IGSID_CLIENTE' }, timestamp: 1700000001, message: { mid: 'm2', text: 'Resposta nossa', is_echo: true } },
  { sender: { id: 'IGSID_CLIENTE' }, recipient: { id: 'IG_EMPRESA' }, timestamp: 1700000002, message: { mid: 'm3', reply_to: { story: { id: 's1' } }, attachments: [{ type: 'image' }] } },
] }] };
const ev1 = interpretarAviso(igMsg);
check(ev1.length === 2 && ev1[0].tipo === 'mensagem' && ev1[0].rede === 'instagram' && ev1[0].de === 'IGSID_CLIENTE' && ev1[0].mid === 'm1' && ev1[0].texto === 'Oi, quero saber o preço', 'mensagem do Direct é lida e o eco da empresa é ignorado');
check(ev1[1].resposta_story === true && ev1[1].anexos[0] === 'image', 'resposta a story e anexo são identificados');

const igCom = { object: 'instagram', entry: [{ id: 'IG_EMPRESA', changes: [
  { field: 'comments', value: { id: 'c1', text: 'QUERO', from: { id: 'IGSID_B', username: 'maria_teste' }, media: { id: 'post1' } } },
  { field: 'comments', value: { id: 'c2', text: 'obrigado!', from: { id: 'IG_EMPRESA', username: 'empresa' }, media: { id: 'post1' } } },
  { field: 'mentions', value: { comment_id: 'c9', media_id: 'post2' } },
] }] };
const ev2 = interpretarAviso(igCom);
check(ev2.length === 2 && ev2[0].tipo === 'comentario' && ev2[0].comentarioId === 'c1' && ev2[0].postId === 'post1' && ev2[0].autorNome === 'maria_teste', 'comentário do Instagram é lido');
check(!ev2.some((e) => e.comentarioId === 'c2') && ev2[1].tipo === 'mencao', 'comentário da própria conta é ignorado e menção é lida');

const fbMsg = { object: 'page', entry: [{ id: 'PAGINA1', messaging: [
  { sender: { id: 'PSID_CLIENTE' }, recipient: { id: 'PAGINA1' }, timestamp: 1, message: { mid: 'f1', text: 'Olá' } },
  { sender: { id: 'PSID_CLIENTE' }, recipient: { id: 'PAGINA1' }, timestamp: 2, postback: { title: 'Começar', payload: 'INICIO' } },
] }] };
const ev3 = interpretarAviso(fbMsg);
check(ev3.length === 2 && ev3[0].rede === 'facebook' && ev3[0].de === 'PSID_CLIENTE' && ev3[1].tipo === 'botao', 'mensagem e botão do Messenger são lidos');

const fbCom = { object: 'page', entry: [{ id: 'PAGINA1', changes: [
  { field: 'feed', value: { item: 'comment', verb: 'add', comment_id: 'fc1', post_id: 'P_1', from: { id: 'U1', name: 'João Teste' }, message: 'Qual o valor?' } },
  { field: 'feed', value: { item: 'comment', verb: 'add', comment_id: 'fc2', post_id: 'P_1', from: { id: 'PAGINA1', name: 'Página' }, message: 'Nossa resposta' } },
  { field: 'feed', value: { item: 'comment', verb: 'remove', comment_id: 'fc3', post_id: 'P_1', from: { id: 'U1' } } },
  { field: 'feed', value: { item: 'status', verb: 'add', post_id: 'P_2' } },
] }] };
const ev4 = interpretarAviso(fbCom);
check(ev4.length === 1 && ev4[0].comentarioId === 'fc1' && ev4[0].autorNome === 'João Teste' && ev4[0].texto === 'Qual o valor?', 'comentário da Página é lido; da própria Página, remoção e post comum são ignorados');

check(interpretarAviso(null).length === 0 && interpretarAviso({}).length === 0 && interpretarAviso({ object: 'whatsapp_business_account', entry: [{ id: '1' }] }).length === 0 && interpretarAviso({ object: 'page', entry: 'lixo' }).length === 0, 'avisos vazios, estranhos ou de outro produto não quebram nada');
check(interpretarAviso({ object: 'instagram', entry: [{ id: 'IG', messaging: [{ sender: { id: 'X' }, message: { mid: 'm', text: 'a'.repeat(5000) } }] }] })[0].texto.length === 2000, 'texto muito longo é cortado');

// ---------- Conta conectada x descartada (ainda sem resposta) ----------
const tid = db.prepare("INSERT INTO tenants (nome, plano, painel_token) VALUES ('Embalagens Sul', 'profissional', 'tk')").run().lastInsertRowid;
db.prepare("INSERT INTO social_contas (tenant_id, rede, conta_id, token) VALUES (?, 'instagram', 'IG_EMPRESA', 'token-falso')").run(tid);
const r = processarEventos([...ev1, ...ev3]);
check(r.recebidos === 4 && r.deContasConectadas === 2 && r.descartados === 2, 'eventos de conta conectada e de conta desconhecida são separados');

// ---------- Rotas ----------
const app = express();
app.use(express.json({ limit: '4mb', verify: (req, _res, buf) => { req.rawBody = buf; } }));
rotasSocial(app);
const srv = http.createServer(app).listen(0); await espera(50);
const BASE = `http://127.0.0.1:${srv.address().port}`;
const post = (corpo, cab = {}) => fetch(`${BASE}/webhooks/meta`, { method: 'POST', headers: { 'content-type': 'application/json', ...cab }, body: corpo });

check((await fetch(`${BASE}/webhooks/meta?hub.mode=subscribe&hub.verify_token=senha-de-teste&hub.challenge=987`)).status === 200, 'GET com a senha certa responde 200');
check(await (await fetch(`${BASE}/webhooks/meta?hub.mode=subscribe&hub.verify_token=senha-de-teste&hub.challenge=987`)).text() === '987', 'GET devolve o desafio');
check((await fetch(`${BASE}/webhooks/meta?hub.mode=subscribe&hub.verify_token=errada&hub.challenge=987`)).status === 403, 'GET com senha errada responde 403');

const corpo = JSON.stringify(igMsg);
check((await post(corpo)).status === 401, 'POST sem assinatura responde 401');
check((await post(corpo, { 'x-hub-signature-256': assina(corpo, 'outro') })).status === 401, 'POST com assinatura errada responde 401');
check((await post(corpo, { 'x-hub-signature-256': assina(corpo) })).status === 200, 'POST com assinatura certa responde 200');
check((await post('{ lixo', { 'x-hub-signature-256': assina('{ lixo') })).status >= 400, 'corpo quebrado não derruba o servidor');
check((await post(JSON.stringify({ object: 'page', entry: [] }), { 'x-hub-signature-256': assina(JSON.stringify({ object: 'page', entry: [] })) })).status === 200, 'aviso vazio com assinatura certa responde 200');
await espera(100);

// ---------- Nada é enviado nem gravado nesta etapa ----------
check(saidas.length === 0, 'nenhuma chamada saiu para a Meta nem para outro lugar');
check(db.prepare('SELECT COUNT(*) n FROM conversations').get().n === antes && db.prepare("SELECT COUNT(*) n FROM contacts WHERE telefone LIKE 'ig_%' OR telefone LIKE 'fb_%'").get().n === 0, 'nenhuma conversa nem contato foi criado');

srv.close();
console.log(`\n${ok} verificações das redes sociais (etapa 2a) passaram.`);
process.exit(0);

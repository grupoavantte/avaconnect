// Teste das redes sociais (Instagram e Facebook): 2a (receber os avisos da Meta), 2b (atender no privado)
// e 2c (conectar pelo painel, token cifrado, renovação e alertas).
// Tudo é simulado: a IA, a Meta e o WhatsApp. Qualquer outra chamada externa derruba o teste.
process.env.DB_PATH = `/tmp/ava-social-${Date.now()}.db`;
process.env.META_APP_SECRET = 'segredo-de-teste';
process.env.META_VERIFY_TOKEN = 'senha-de-teste';
process.env.ANTHROPIC_API_KEY = 'teste';
process.env.SOCIAL_TOKEN_KEY = 'chave-de-teste-bem-longa-123456';
process.env.INSTAGRAM_APP_ID = 'IGAPP'; process.env.INSTAGRAM_APP_SECRET = 'igsegredo';
process.env.META_APP_ID = 'FBAPP';
process.env.PUBLIC_URL = 'https://painel.exemplo.test';
const realFetch = globalThis.fetch;
const saidas = []; const fila = []; const claude = []; const wa = []; const meta = []; const graph = [];
let falhaMeta = null; // quando preenchido, a Meta devolve este erro
let falhaRenovar = false; let falhaFb = false; let falhaAssinar = false;
let perfilIg = { user_id: 'IG_GRUPO', username: 'grupo_teste', name: 'Grupo Teste', account_type: 'BUSINESS' };
let paginasFb = [{ id: 'PAG_A', name: 'Página A', access_token: 'tok-pag-a' }];
const json = (d, ok = true) => ({ ok, status: ok ? 200 : 400, json: async () => d, headers: new Map() });
// Login, troca de token, renovação e assinatura de avisos da Meta (simulados).
const respostaGraph = (url) => {
  if (url.includes('api.instagram.com/oauth/access_token')) return json({ access_token: 'curto-ig', user_id: 'IG_GRUPO' });
  if (url.includes('ig_exchange_token')) return json({ access_token: 'longo-ig', token_type: 'bearer', expires_in: 5184000 });
  if (url.includes('refresh_access_token')) return falhaRenovar ? json({ error: { message: 'não renovou', code: 400 } }, false) : json({ access_token: 'renovado-ig', expires_in: 5184000 });
  if (/graph\.instagram\.com\/v[\d.]+\/me\?/.test(url)) return json(perfilIg);
  if (url.includes('/subscribed_apps')) return falhaAssinar ? json({ error: { message: 'sem permissão para registrar os avisos', code: 200 } }, false) : json({ success: true });
  if (url.includes('fb_exchange_token')) return json({ access_token: 'longo-fb' });
  if (url.includes('/oauth/access_token')) return json({ access_token: 'curto-fb' });
  if (url.includes('/me/accounts')) return json({ data: paginasFb });
  if (/graph\.facebook\.com\/v[\d.]+\/me\?/.test(url)) return falhaFb ? json({ error: { message: 'token inválido', code: 190 } }, false) : json({ id: 'u1' });
  return json({}, false);
};
globalThis.fetch = async (url, opts = {}) => {
  url = String(url);
  if (url.startsWith('http://127.0.0.1')) return realFetch(url, opts);
  if (!/\/me\/messages$/.test(url) && /instagram\.com|graph\.facebook\.com\/v[\d.]+\/(oauth\/access_token|me\/accounts|me\?|[^/]+\/subscribed_apps)/.test(url)) {
    graph.push({ url, method: opts.method || 'GET', auth: opts.headers?.authorization, body: opts.body ? String(opts.body) : null });
    return respostaGraph(url);
  }
  if (url.includes('api.anthropic.com')) { claude.push(JSON.parse(opts.body)); return json(fila.shift() || { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Claro! Como posso ajudar?' }] }); }
  if (/\/me\/messages$/.test(url) && /graph\.(instagram|facebook)\.com/.test(url)) {
    meta.push({ url, auth: opts.headers?.authorization, body: JSON.parse(opts.body) });
    return falhaMeta ? json({ error: falhaMeta }, false) : json({ recipient_id: 'x', message_id: 'm_' + meta.length });
  }
  if (url.includes('graph.facebook.com')) { wa.push(JSON.parse(opts.body)); return json({ messages: [{ id: 'wamid.' + wa.length }] }); }
  saidas.push(url);
  throw new Error('Chamada externa proibida no teste: ' + url);
};
const fala = (text) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text }] });
let nTool = 0;
const usa = (name, input) => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'tu_' + (++nTool), name, input }] });

import crypto from 'node:crypto';
const http = await import('node:http');
const express = (await import('express')).default;
const { db } = await import('../src/db.js');
const { rotasSocial, socialRouter, assinaturaValida, verificarEndereco, interpretarAviso, processarEventos, partirTexto, enviarSocial,
  cifrarToken, abrirToken, criarSelo, lerSelo, rotinaTokens } = await import('../src/social.js');
const { criarAgente } = await import('../src/agents.js');
const { handleIncoming, humanReply } = await import('../src/engine.js');
const { enviarAoCliente } = await import('../src/vendas.js');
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

// ---------- Conta não conectada: tudo é descartado ----------
const tid = db.prepare(`INSERT INTO tenants (nome, plano, painel_token, wa_phone_number_id, wa_token, telefone_responsavel, vendas_ativo)
  VALUES ('Embalagens Sul', 'profissional', 'tk', 'PN1', 'tok', '5511999990000', 1)`).run().lastInsertRowid;
criarAgente(tid, { modelo: 'vendas', nome: 'AVA' });
const T = () => db.prepare('SELECT * FROM tenants WHERE id = ?').get(tid);
const r0 = await processarEventos([...ev1, ...ev3]);
check(r0.recebidos === 4 && r0.deContasConectadas === 0 && r0.descartados === 4 && meta.length === 0 && claude.length === 0, 'sem conta conectada, os avisos são descartados sem atender nem enviar nada');
check(db.prepare('SELECT COUNT(*) n FROM conversations').get().n === antes, 'sem conta conectada, nenhuma conversa é criada');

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

// =================== ETAPA 2b: atender no privado ===================
const contaIg = db.prepare("INSERT INTO social_contas (tenant_id, rede, conta_id, token) VALUES (?, 'instagram', 'IG_EMPRESA', 'token-falso')").run(tid).lastInsertRowid;
const msg = (de, texto, mid, extra = {}) => ({ object: 'instagram', entry: [{ id: 'IG_EMPRESA', messaging: [{ sender: { id: de }, recipient: { id: 'IG_EMPRESA' }, timestamp: 1, message: { mid, text: texto, ...extra } }] }] });
const manda = (corpo) => processarEventos(interpretarAviso(corpo));
const contatoIg = (id) => db.prepare('SELECT * FROM contacts WHERE tenant_id = ? AND telefone = ?').get(tid, 'ig_' + id);
const ultimaMeta = () => meta.at(-1);

// --- primeira mensagem
fila.push(fala('Olá! Eu sou a AVA. Como posso te chamar?'));
const rA = await manda(msg('IGSID_MARIA', 'Oi, quero saber o preço das caixas', 'mid_1'));
check(rA.atendidos === 1 && meta.length === 1, 'mensagem do Direct é atendida e gera uma resposta');
check(/^https:\/\/graph\.instagram\.com\/v[\d.]+\/me\/messages$/.test(meta[0].url) && meta[0].auth === 'Bearer token-falso' && meta[0].body.recipient.id === 'IGSID_MARIA' && meta[0].body.message.text.includes('Como posso te chamar'), 'resposta sai pela API do Instagram, para a pessoa certa, com o token da conta');
const maria = contatoIg('IGSID_MARIA');
const convMaria = db.prepare('SELECT * FROM conversations WHERE contact_id = ?').get(maria.id);
check(maria && convMaria.canal === 'instagram' && maria.social_conta_id === contaIg, 'contato ig_… e conversa do canal instagram foram criados');
check(JSON.stringify(claude.at(-1)).includes('Direct do Instagram') && JSON.stringify(claude.at(-1)).includes('Oi, quero saber o preço'), 'a IA recebe as regras do canal e a mensagem do cliente');
check(db.prepare("SELECT 1 FROM messages WHERE wa_id = 'mid_1' AND autor = 'cliente'").get() && db.prepare("SELECT 1 FROM messages WHERE conversation_id = ? AND autor = 'ia'").get(convMaria.id), 'mensagens do cliente e da IA ficam gravadas na conversa');

// --- mesma mensagem duas vezes (a Meta repete avisos)
const nClaude = claude.length; const nMeta = meta.length;
const rDup = await manda(msg('IGSID_MARIA', 'Oi, quero saber o preço das caixas', 'mid_1'));
check(rDup.atendidos === 1 && claude.length === nClaude && meta.length === nMeta, 'mensagem repetida (mesmo id) é processada uma vez só');

// --- uso do plano
const uso = db.prepare('SELECT conversas, conversas_canais FROM usage WHERE tenant_id = ?').get(tid);
check(uso.conversas === 1 && !uso.conversas_canais, 'conversa do Instagram conta no limite de conversas do plano, junto com o WhatsApp');

// --- qualifica e leva para o CRM
fila.push(usa('registrar_lead', { nome: 'Maria Teste', interesse: 'caixas de papelão', etapa: 'qualificado', resumo: 'quer preço de 500 caixas' }), fala('Prazer, Maria! Quantas caixas você precisa?'));
await manda(msg('IGSID_MARIA', 'Meu nome é Maria Teste, preciso de 500 caixas', 'mid_2'));
const leadMaria = db.prepare('SELECT * FROM leads WHERE tenant_id = ? AND contact_id = ?').get(tid, maria.id);
check(leadMaria && leadMaria.origem === 'instagram' && leadMaria.etapa === 'qualificado' && leadMaria.interesse === 'caixas de papelão', 'a IA registra o lead no CRM com origem Instagram');
check(contatoIg('IGSID_MARIA').nome === 'Maria Teste' && ultimaMeta().body.message.text.includes('Prazer, Maria'), 'o nome vira o do cliente e a resposta é entregue');

// --- imagem recebida
fila.push(fala('Pode me contar por escrito o que precisa?'));
await manda(msg('IGSID_MARIA', '', 'mid_3', { attachments: [{ type: 'image' }] }));
check(JSON.stringify(claude.at(-1)).includes('enviou uma imagem'), 'imagem sem texto vira aviso para a IA pedir que escreva');

// --- cliente informa o WhatsApp e já existe como contato de WhatsApp: junta tudo
const waMaria = db.prepare("INSERT INTO contacts (tenant_id, telefone) VALUES (?, '5511988887777')").run(tid).lastInsertRowid;
await manda(msg('IGSID_MARIA', 'meu whatsapp é (11) 98888-7777', 'mid_4'));
check(contatoIg('IGSID_MARIA').whatsapp_informado === '5511988887777', 'o WhatsApp informado fica guardado no contato');
check(db.prepare('SELECT contact_id FROM leads WHERE id = ?').get(leadMaria.id).contact_id === waMaria && db.prepare('SELECT nome FROM contacts WHERE id = ?').get(waMaria).nome === 'Maria Teste', 'o negócio e o nome passam para o contato do WhatsApp (sem duplicar)');

// --- cliente informa o WhatsApp antes de falar no WhatsApp: junta quando ele chegar
fila.push(usa('registrar_lead', { nome: 'João Teste', interesse: 'sacolas', etapa: 'qualificado' }), fala('Ok, João!'));
await manda(msg('IGSID_JOAO', 'Sou João Teste e quero sacolas. Meu whats: 11 97777-6666', 'mid_5'));
const joao = contatoIg('IGSID_JOAO');
check(joao.whatsapp_informado === '5511977776666' && db.prepare("SELECT 1 FROM leads WHERE interesse = 'sacolas' AND contact_id = ?").get(joao.id), 'João deixou o número; negócio ainda está no contato do Instagram');
const waAntes = wa.length;
await handleIncoming(T(), { telefone: '5511977776666', texto: 'Oi, sou eu do Instagram', canal: 'whatsapp', phoneNumberId: 'PN1', waId: 'wamid.in1' });
const waJoao = db.prepare("SELECT id FROM contacts WHERE tenant_id = ? AND telefone = '5511977776666'").get(tid);
check(waJoao && db.prepare("SELECT 1 FROM leads WHERE interesse = 'sacolas' AND contact_id = ?").get(waJoao.id) && wa.length > waAntes, 'quando ele chama no WhatsApp, o negócio do Instagram vem junto');
// mesmo número sem o 9 (a Meta às vezes entrega assim)
fila.push(usa('registrar_lead', { nome: 'Ana Teste', interesse: 'etiquetas', etapa: 'qualificado' }), fala('Ok, Ana!'));
await manda(msg('IGSID_ANA', 'Sou Ana Teste, quero etiquetas. Whats 11 96666-5555', 'mid_6'));
await handleIncoming(T(), { telefone: '551166665555', texto: 'Oi', canal: 'whatsapp', phoneNumberId: 'PN1', waId: 'wamid.in2' });
check(db.prepare("SELECT 1 FROM leads l JOIN contacts c ON c.id = l.contact_id WHERE l.interesse = 'etiquetas' AND c.telefone = '551166665555'").get(), 'a junção funciona também com o número sem o 9');

// --- envio da empresa: foto vira imagem e texto longo é partido
const n1 = meta.length;
const rImg = await enviarSocial(T(), maria, '📷 Caixa média https://exemplo.test/caixa.jpg');
check(rImg.enviado && meta[n1].body.message.attachment?.type === 'image' && meta[n1].body.message.attachment.payload.url === 'https://exemplo.test/caixa.jpg' && meta[n1 + 1].body.message.text === 'Caixa média', 'foto sai como imagem anexada, seguida da legenda');
const longo = Array.from({ length: 60 }, (_, i) => `Frase número ${i} com acentuação, emoji 😀 e bastante texto.`).join(' ');
const partes = partirTexto(longo);
check(partes.length > 1 && partes.every((p) => Buffer.byteLength(p) <= 900) && partes.join(' ').replace(/\s+/g, ' ') === longo.replace(/\s+/g, ' '), 'texto longo é partido em mensagens menores, sem perder nada');
check(partirTexto('') .length === 0 && partirTexto('x'.repeat(2500)).every((p) => Buffer.byteLength(p) <= 900), 'texto vazio e palavra gigante não quebram');

// --- atendente humano responde pelo painel
const convM = db.prepare('SELECT * FROM conversations WHERE contact_id = ?').get(maria.id);
const n2 = meta.length;
await humanReply(convM, 'Oi Maria, aqui é a Ana da equipe!');
check(meta.length === n2 + 1 && ultimaMeta().body.message.text === 'Oi Maria, aqui é a Ana da equipe!' && ultimaMeta().body.recipient.id === 'IGSID_MARIA', 'a resposta do atendente sai pelo Instagram');
const nClaude2 = claude.length;
await manda(msg('IGSID_MARIA', 'Obrigada!', 'mid_7'));
check(claude.length === nClaude2, 'com atendente na conversa, a IA fica em silêncio');

// --- fora da janela de 24h: não envia e vira tarefa
db.prepare("UPDATE messages SET criado_em = datetime('now', '-2 days') WHERE autor = 'cliente' AND conversation_id IN (SELECT id FROM conversations WHERE contact_id = ?)").run(joao.id);
const n3 = meta.length;
const rFora = await enviarSocial(T(), joao, 'Oi João, tudo certo?', { tarefa: 'Retomar conversa parada' });
check(rFora.enviado === false && meta.length === n3 && /24h/.test(rFora.motivo), 'fora da janela de 24h a mensagem não é enviada');
check(db.prepare("SELECT 1 FROM activities a JOIN leads l ON l.id = a.lead_id WHERE l.interesse = 'sacolas' AND a.tipo = 'tarefa' AND a.descricao LIKE '%Retomar conversa parada%'").get(), 'e vira tarefa no negócio (mesmo depois de ele passar para o WhatsApp)');
const wa2 = wa.length;
const rLemb = await enviarAoCliente(T(), joao, 'Lembrete automático', { motivoTarefa: 'Lembrar proposta' });
check(rLemb === 'tarefa' && meta.length === n3 && wa.length === wa2, 'lembrete automático fora da janela vira tarefa e não tenta WhatsApp nem Instagram');
const rDentro = await enviarAoCliente(T(), maria, 'Passando para lembrar da proposta', { motivoTarefa: 'Lembrar proposta' });
check(rDentro === 'enviado' && ultimaMeta().body.message.text === 'Passando para lembrar da proposta' && wa.length === wa2, 'lembrete dentro da janela sai pelo Instagram, não pelo WhatsApp');

// --- token vencido: a conta fica com erro e para de atender
falhaMeta = { code: 190, message: 'token vencido' };
fila.push(fala('Resposta que não vai chegar'));
await manda(msg('IGSID_CARLOS', 'Oi', 'mid_8'));
check(db.prepare('SELECT status FROM social_contas WHERE id = ?').get(contaIg).status === 'erro', 'token recusado pela Meta marca a conta com erro');
falhaMeta = null;
const nClaude3 = claude.length;
const rErro = await manda(msg('IGSID_CARLOS', 'Oi de novo', 'mid_9'));
check(rErro.descartados === 1 && claude.length === nClaude3, 'conta com erro não atende mais (até ser conectada de novo)');

// --- Messenger (Facebook)
const contaFb = db.prepare("INSERT INTO social_contas (tenant_id, rede, conta_id, token) VALUES (?, 'facebook', 'PAGINA1', 'token-pagina')").run(tid).lastInsertRowid;
fila.push(fala('Oi! Tudo bem?'));
const n4 = meta.length;
await processarEventos(interpretarAviso({ object: 'page', entry: [{ id: 'PAGINA1', messaging: [{ sender: { id: 'PSID_CLIENTE' }, recipient: { id: 'PAGINA1' }, timestamp: 1, message: { mid: 'f_mid1', text: 'Olá, tudo bem?' } }] }] }));
check(meta.length === n4 + 1 && /^https:\/\/graph\.facebook\.com\/v[\d.]+\/me\/messages$/.test(ultimaMeta().url) && ultimaMeta().auth === 'Bearer token-pagina' && ultimaMeta().body.messaging_type === 'RESPONSE' && ultimaMeta().body.recipient.id === 'PSID_CLIENTE', 'mensagem do Messenger é respondida pela API do Facebook');
check(db.prepare("SELECT 1 FROM conversations c JOIN contacts k ON k.id = c.contact_id WHERE c.canal = 'facebook' AND k.telefone = 'fb_PSID_CLIENTE'").get(), 'contato fb_… e conversa do canal facebook foram criados');

// --- ponta a ponta pela rota, com assinatura
fila.push(fala('Resposta pela rota'));
const n5 = meta.length;
const corpoRota = JSON.stringify(msg('IGSID_ROTA', 'Oi pela rota', 'mid_rota'));
// a conta do Instagram está com erro: reativa para o teste da rota
db.prepare("UPDATE social_contas SET status = 'ativa', erro = NULL WHERE id = ?").run(contaIg);
check((await post(corpoRota, { 'x-hub-signature-256': assina(corpoRota) })).status === 200, 'a rota aceita o aviso assinado e responde na hora');
for (let i = 0; i < 40 && meta.length === n5; i++) await espera(50);
check(meta.length === n5 + 1 && ultimaMeta().body.message.text === 'Resposta pela rota', 'e o atendimento acontece em segundo plano pela rota');
// =================== ETAPA 2c: conectar pelo painel ===================
// --- cifra do token
const seg = 'tok-secreto-123';
const cif = cifrarToken(seg);
check(cif.startsWith('enc:v1:') && !cif.includes(seg) && abrirToken(cif) === seg && cifrarToken(seg) !== cif, 'o token é cifrado (e cada cifra é diferente) e volta ao original');
const adulterado = cif.slice(0, -4) + (cif.endsWith('AAAA') ? 'BBBB' : 'AAAA');
check((() => { try { abrirToken(adulterado); return false; } catch { return true; } })(), 'token adulterado não abre');
const chaveOriginal = process.env.SOCIAL_TOKEN_KEY;
process.env.SOCIAL_TOKEN_KEY = 'outra-chave-completamente-diferente';
check((() => { try { abrirToken(cif); return false; } catch { return true; } })(), 'com outra chave o token não abre');
delete process.env.SOCIAL_TOKEN_KEY;
check((() => { try { cifrarToken('x'); return false; } catch { return true; } })(), 'sem a chave de cifra, o sistema recusa guardar token');
process.env.SOCIAL_TOKEN_KEY = chaveOriginal;

// --- selo do login
const selo = criarSelo({ t: 7, r: 'instagram' });
check(lerSelo(selo)?.t === 7 && lerSelo(selo) === null, 'o selo vale uma vez só');
check(lerSelo(criarSelo({ t: 7 }), Date.now() + 11 * 60e3) === null, 'selo vencido (mais de 10 minutos) é recusado');
const s2 = criarSelo({ t: 7 });
check(lerSelo(s2.replace(/^./, (c) => (c === 'e' ? 'f' : 'e'))) === null && lerSelo('lixo') === null && lerSelo('') === null, 'selo adulterado ou inválido é recusado');

// --- rotas do painel (usuário simulado por cabeçalho)
const tid2 = db.prepare("INSERT INTO tenants (nome, plano, painel_token) VALUES ('Outra Empresa Teste', 'profissional', 'tk2')").run().lastInsertRowid;
criarAgente(tid2, { modelo: 'vendas', nome: 'Agente da outra' });
const agenteDe = (t) => db.prepare('SELECT id FROM agents WHERE tenant_id = ? ORDER BY id LIMIT 1').get(t).id;
const app2 = express();
app2.use(express.json());
rotasSocial(app2);
app2.use('/api', (req, _res, next) => { req.user = JSON.parse(req.get('x-user') || '{}'); next(); }, socialRouter((req, id) => req.user.admin || req.user.tenantId === Number(id)));
const srv2 = http.createServer(app2).listen(0); await espera(50);
const B2 = `http://127.0.0.1:${srv2.address().port}`;
const ADM = { admin: true, papel: 'plataforma', userId: 1 };
const DONO1 = { admin: false, papel: 'dono', tenantId: tid, userId: 2 };
const DONO2 = { admin: false, papel: 'dono', tenantId: tid2, userId: 3 };
const req2 = (m, p, user, body) => fetch(B2 + p, { method: m, headers: { 'content-type': 'application/json', 'x-user': JSON.stringify(user) }, body: body ? JSON.stringify(body) : undefined });
const estadoDe = (url) => new URL(url).searchParams.get('state');
const volta = async (rede, params) => { const r = await fetch(`${B2}/social/callback/${rede}?${new URLSearchParams(params)}`, { redirect: 'manual' }); return { status: r.status, loc: r.headers.get('location') || '' }; };
const conectarUrl = async (rede, t = tid, user = ADM) => (await (await req2('POST', `/api/tenants/${t}/social/conectar/${rede}`, user)).json()).url;

const lista = await (await req2('GET', `/api/tenants/${tid}/social`, ADM)).json();
check(lista.config.instagram && lista.config.facebook && lista.config.cifra && lista.contas.length >= 2 && lista.retorno.instagram === 'https://painel.exemplo.test/social/callback/instagram', 'o administrador vê as contas e a configuração');
check(!JSON.stringify(lista).includes('token-falso') && !JSON.stringify(lista).includes('enc:v1') && lista.contas.every((c) => !('token' in c)), 'a resposta do painel nunca traz o token');
check((await req2('GET', `/api/tenants/${tid}/social`, DONO1)).status === 403 && (await req2('POST', `/api/tenants/${tid}/social/conectar/instagram`, DONO1)).status === 403, 'dono de empresa comum não vê nem conecta por enquanto');

const urlIg = await conectarUrl('instagram');
check(urlIg.startsWith('https://www.instagram.com/oauth/authorize?') && new URL(urlIg).searchParams.get('client_id') === 'IGAPP' && new URL(urlIg).searchParams.get('redirect_uri') === 'https://painel.exemplo.test/social/callback/instagram'
  && new URL(urlIg).searchParams.get('scope').includes('instagram_business_manage_messages'), 'o botão do Instagram leva ao login da Meta com as permissões certas');
const idAnt = process.env.INSTAGRAM_APP_ID; delete process.env.INSTAGRAM_APP_ID;
const semId = await req2('POST', `/api/tenants/${tid}/social/conectar/instagram`, ADM);
check(semId.status === 400 && (await semId.json()).erro.includes('INSTAGRAM_APP_ID'), 'faltando variável no Render, o painel diz qual');
process.env.INSTAGRAM_APP_ID = idAnt;

// --- conectar o Instagram (retorno do login)
const g0 = graph.length;
const rIg = await volta('instagram', { code: 'CODIGO1', state: estadoDe(urlIg) });
check(rIg.status === 302 && rIg.loc.startsWith('/app?social=ok') && rIg.loc.includes('grupo_teste') && rIg.loc.includes(`t=${tid}`), 'login concluído: volta ao painel avisando que conectou');
const cIg = db.prepare("SELECT * FROM social_contas WHERE rede = 'instagram' AND conta_id = 'IG_GRUPO'").get();
check(cIg && cIg.tenant_id === tid && cIg.status === 'ativa' && cIg.usuario === 'grupo_teste' && cIg.token.startsWith('enc:v1:') && abrirToken(cIg.token) === 'longo-ig', 'conta salva com o token de longa duração cifrado');
check(cIg.token_expira > new Date(Date.now() + 59 * 86400e3).toISOString().slice(0, 19).replace('T', ' ') && cIg.token_expira < new Date(Date.now() + 61 * 86400e3).toISOString().slice(0, 19).replace('T', ' '), 'o vencimento do acesso (60 dias) fica guardado');
const chamadas = graph.slice(g0);
const trocaCurto = chamadas.find((c) => c.url.includes('api.instagram.com/oauth/access_token'));
const assina2 = chamadas.find((c) => c.url.includes('/IG_GRUPO/subscribed_apps'));
check(trocaCurto.method === 'POST' && trocaCurto.body.includes('code=CODIGO1') && trocaCurto.body.includes('client_secret=igsegredo'), 'o código do login é trocado pelo acesso, com o segredo do app só no servidor');
check(assina2.method === 'POST' && assina2.auth === 'Bearer longo-ig' && assina2.url.includes('messages') && assina2.url.includes('comments'), 'a AVA se inscreve nos avisos da conta (mensagens e comentários)');

// a conta recém-conectada atende de ponta a ponta, abrindo o token cifrado só na hora de enviar
fila.push(fala('Olá! Aqui é a AVA do Grupo.'));
const nM = meta.length;
await manda({ object: 'instagram', entry: [{ id: 'IG_GRUPO', messaging: [{ sender: { id: 'IGSID_NOVO' }, recipient: { id: 'IG_GRUPO' }, timestamp: 1, message: { mid: 'mid_c1', text: 'Oi!' } }] }] });
check(meta.length === nM + 1 && meta.at(-1).auth === 'Bearer longo-ig' && meta.at(-1).body.recipient.id === 'IGSID_NOVO', 'a conta conectada pelo painel responde usando o token cifrado');

// --- selo reaproveitado, falso, de outra rede ou login cancelado
check((await volta('instagram', { code: 'X', state: estadoDe(urlIg) })).loc.includes('social=erro'), 'o mesmo link de conexão não vale duas vezes');
check((await volta('instagram', { code: 'X', state: 'falso.falso' })).loc.includes('social=erro') && (await volta('instagram', { code: 'X' })).loc.includes('social=erro'), 'retorno com selo falso ou sem selo é recusado');
check((await volta('facebook', { code: 'X', state: await conectarUrl('instagram').then(estadoDe) })).loc.includes('social=erro'), 'selo de uma rede não vale para a outra');
check((await volta('instagram', { error: 'access_denied', state: await conectarUrl('instagram').then(estadoDe) })).loc.includes('cancelada'), 'login cancelado volta ao painel com aviso');
check((await volta('tiktok', { code: 'X' })).status === 404, 'rede desconhecida não existe');

// --- perfil pessoal é recusado
perfilIg = { user_id: 'IG_PESSOAL', username: 'pessoal', name: 'Pessoal', account_type: 'PERSONAL' };
const rPes = await volta('instagram', { code: 'C2', state: await conectarUrl('instagram').then(estadoDe) });
check(rPes.loc.includes('social=erro') && decodeURIComponent(rPes.loc).includes('conta profissional') && !db.prepare("SELECT 1 FROM social_contas WHERE conta_id = 'IG_PESSOAL'").get(), 'perfil pessoal é recusado com uma explicação clara');
perfilIg = { user_id: 'IG_GRUPO', username: 'grupo_teste', name: 'Grupo Teste', account_type: 'BUSINESS' };

// --- uma conta não pode estar ativa em duas empresas
const rOutra = await volta('instagram', { code: 'C3', state: await conectarUrl('instagram', tid2).then(estadoDe) });
check(rOutra.loc.includes('social=erro') && decodeURIComponent(rOutra.loc).includes('outra empresa') && db.prepare("SELECT tenant_id FROM social_contas WHERE conta_id = 'IG_GRUPO'").get().tenant_id === tid, 'conta já ativa em uma empresa não pode ser conectada em outra');

// --- editar: agente e opções
const idIg = cIg.id;
const put1 = await req2('PUT', `/api/social/contas/${idIg}`, ADM, { agent_id: agenteDe(tid), responder_comentarios: false, esconder_ofensas: false });
const dadosPut = await put1.json();
check(put1.status === 200 && dadosPut.agent_id === agenteDe(tid) && dadosPut.responder_comentarios === false && dadosPut.esconder_ofensas === false && !('token' in dadosPut), 'escolher o agente e desligar comentários/ofensas funciona');
check((await req2('PUT', `/api/social/contas/${idIg}`, ADM, { agent_id: agenteDe(tid2) })).status === 400, 'não aceita agente de outra empresa');
process.env.SOCIAL_PUBLICO = '1';
check((await req2('GET', `/api/tenants/${tid}/social`, DONO2)).status === 403 && (await req2('PUT', `/api/social/contas/${idIg}`, DONO2, { agent_id: null })).status === 404 && (await req2('DELETE', `/api/social/contas/${idIg}`, DONO2)).status === 404, 'uma empresa não enxerga nem mexe nas contas de outra');
check((await req2('GET', `/api/tenants/${tid}/social`, DONO1)).status === 200, 'com SOCIAL_PUBLICO ligado, o dono da própria empresa passa a ver');
delete process.env.SOCIAL_PUBLICO;

// --- conectar o Facebook (Páginas)
const urlFb = await conectarUrl('facebook');
check(urlFb.startsWith('https://www.facebook.com/') && new URL(urlFb).searchParams.get('client_id') === 'FBAPP' && new URL(urlFb).searchParams.get('scope').includes('pages_messaging'), 'o botão do Facebook leva ao login da Meta com as permissões certas');
const g1 = graph.length;
const rFb = await volta('facebook', { code: 'CODIGO2', state: estadoDe(urlFb) });
const cFb = db.prepare("SELECT * FROM social_contas WHERE rede = 'facebook' AND conta_id = 'PAG_A'").get();
check(rFb.loc.startsWith('/app?social=ok') && cFb && cFb.status === 'ativa' && abrirToken(cFb.token) === 'tok-pag-a' && cFb.token.startsWith('enc:v1:') && cFb.token_expira === null, 'Página conectada com o token da Página cifrado (sem vencimento)');
const assinaFb = graph.slice(g1).find((c) => c.url.includes('/PAG_A/subscribed_apps'));
check(assinaFb.auth === 'Bearer tok-pag-a' && assinaFb.url.includes('feed') && graph.slice(g1).some((c) => c.url.includes('fb_exchange_token')), 'a Página é inscrita nos avisos e o acesso é trocado pelo de longa duração');
paginasFb = [];
check((await volta('facebook', { code: 'C4', state: await conectarUrl('facebook').then(estadoDe) })).loc.includes('social=erro'), 'sem nenhuma Página liberada, volta com aviso');
paginasFb = [{ id: 'PAG_A', name: 'Página A', access_token: 'tok-pag-a' }];

// --- renovação e vigilância dos acessos
const nova = (rede, id, dias, extra = {}) => db.prepare("INSERT INTO social_contas (tenant_id, rede, conta_id, usuario, token, token_expira, renovado_em) VALUES (?, ?, ?, ?, ?, ?, ?)")
  .run(tid, rede, id, 'u_' + id, cifrarToken('velho-' + id), dias === null ? null : new Date(Date.now() + dias * 86400e3).toISOString().slice(0, 19).replace('T', ' '), extra.renovado ?? null).lastInsertRowid;
const longe = nova('instagram', 'IG_LONGE', 50);
const perto = nova('instagram', 'IG_PERTO', 10);
const g2 = graph.length;
const rr = await rotinaTokens();
const chamadasRen = graph.slice(g2).filter((c) => c.url.includes('refresh_access_token'));
const cPerto = db.prepare('SELECT * FROM social_contas WHERE id = ?').get(perto);
check(chamadasRen.length === 1 && chamadasRen[0].url.includes('access_token=velho-IG_PERTO') && abrirToken(cPerto.token) === 'renovado-ig' && cPerto.renovado_em && cPerto.token_expira > new Date(Date.now() + 59 * 86400e3).toISOString().slice(0, 19).replace('T', ' '), 'acesso do Instagram perto de vencer é renovado sozinho por mais 60 dias');
check(abrirToken(db.prepare('SELECT token FROM social_contas WHERE id = ?').get(longe).token) === 'velho-IG_LONGE', 'acesso ainda longe de vencer não é mexido');
const g3 = graph.length; await rotinaTokens();
check(!graph.slice(g3).some((c) => c.url.includes('IG_PERTO') || (c.url.includes('refresh_access_token') && c.url.includes('renovado-ig'))), 'a mesma conta só é olhada uma vez por dia');

falhaRenovar = true;
const apertada = nova('instagram', 'IG_APERTADA', 5);
const waAntes2 = wa.length;
const rf = await rotinaTokens();
check(rf.falhas >= 1 && db.prepare('SELECT status FROM social_contas WHERE id = ?').get(apertada).status === 'ativa' && JSON.stringify(wa.slice(waAntes2)).includes('não consegui renovar'), 'renovação falhou com poucos dias sobrando: continua ativa e a equipe recebe o alerta');
const vencida = nova('instagram', 'IG_VENCIDA', -1);
const waAntes3 = wa.length;
await rotinaTokens();
check(db.prepare('SELECT status FROM social_contas WHERE id = ?').get(vencida).status === 'erro' && JSON.stringify(wa.slice(waAntes3)).includes('parou de atender'), 'acesso vencido e sem renovar: conta marcada com erro e equipe avisada');
falhaRenovar = false;

falhaFb = true;
const waAntes4 = wa.length;
await db.prepare("UPDATE social_contas SET renovado_em = NULL WHERE id = ?").run(cFb.id);
await rotinaTokens();
check(db.prepare('SELECT status FROM social_contas WHERE id = ?').get(cFb.id).status === 'erro' && JSON.stringify(wa.slice(waAntes4)).includes('parou de atender'), 'Página que perdeu o acesso é percebida no dia seguinte, marcada com erro e a equipe é avisada');
falhaFb = false;

// --- a chave de cifra mudou: a conta para de atender e avisa, sem quebrar nada
const idChave = nova('instagram', 'IG_CHAVE', 30);
process.env.SOCIAL_TOKEN_KEY = 'chave-trocada-por-engano-0000';
const nMeta2 = meta.length;
await manda({ object: 'instagram', entry: [{ id: 'IG_CHAVE', messaging: [{ sender: { id: 'IGSID_X' }, recipient: { id: 'IG_CHAVE' }, timestamp: 1, message: { mid: 'mid_chave', text: 'Oi' } }] }] });
check(meta.length === nMeta2 && db.prepare('SELECT status FROM social_contas WHERE id = ?').get(idChave).status === 'erro', 'se a chave de cifra mudar, a conta é marcada com erro em vez de enviar errado');
process.env.SOCIAL_TOKEN_KEY = chaveOriginal;

// --- desconectar não apaga nada
const g4 = graph.length;
const del = await req2('DELETE', `/api/social/contas/${idIg}`, ADM);
const cDesc = db.prepare('SELECT * FROM social_contas WHERE id = ?').get(idIg);
check(del.status === 200 && cDesc.status === 'desconectada' && cDesc.token === '' && cDesc.token_expira === null && db.prepare('SELECT 1 FROM conversations WHERE contact_id = (SELECT id FROM contacts WHERE telefone = ?)').get('ig_IGSID_NOVO'), 'desconectar esvazia o acesso e guarda o histórico das conversas');
check(graph.slice(g4).some((c) => c.method === 'DELETE' && c.url.includes('/IG_GRUPO/subscribed_apps') && c.auth === 'Bearer longo-ig'), 'ao desconectar, a AVA cancela a inscrição nos avisos da conta');
const nClaude4 = claude.length;
const rDesc = await manda({ object: 'instagram', entry: [{ id: 'IG_GRUPO', messaging: [{ sender: { id: 'IGSID_NOVO' }, recipient: { id: 'IG_GRUPO' }, timestamp: 1, message: { mid: 'mid_c2', text: 'Ainda aí?' } }] }] });
check(rDesc.descartados === 1 && claude.length === nClaude4, 'conta desconectada não atende mais');
check(!(await (await req2('GET', `/api/tenants/${tid}/social`, ADM)).json()).contas.some((c) => c.id === idIg), 'conta desconectada some da lista do painel');
// depois de desconectada, pode ser conectada em outra empresa (o login prova que quem conectou controla o perfil)
const rTroca = await volta('instagram', { code: 'C5', state: await conectarUrl('instagram', tid2).then(estadoDe) });
check(rTroca.loc.startsWith('/app?social=ok') && db.prepare("SELECT tenant_id, agent_id, status FROM social_contas WHERE conta_id = 'IG_GRUPO'").get().tenant_id === tid2, 'conta desconectada pode ser conectada em outra empresa (sem herdar o agente)');

// --- Instagram conectado pelo login do Facebook (Página + Instagram ligado à Página)
check(['via', 'pagina_id'].every((c) => db.prepare('PRAGMA table_info(social_contas)').all().some((x) => x.name === c)), 'colunas novas (via, pagina_id) foram adicionadas sem mexer nas antigas');
process.env.META_FB_CONFIG_ID = 'CFG123';
const urlCfg = await conectarUrl('facebook');
const pCfg = new URL(urlCfg).searchParams;
check(urlCfg.startsWith('https://www.facebook.com/') && pCfg.get('config_id') === 'CFG123' && pCfg.get('client_id') === 'FBAPP' && pCfg.get('response_type') === 'code' && !pCfg.get('scope')
  && pCfg.get('redirect_uri') === 'https://painel.exemplo.test/social/callback/facebook', 'com a configuração do Login para Empresas, o botão usa o config_id (sem lista de permissões)');
check((await (await req2('GET', `/api/tenants/${tid}/social`, ADM)).json()).config.facebook_config === true, 'o painel sabe que a configuração do Login para Empresas está ligada');
paginasFb = [
  { id: 'PAG_B', name: 'Página B', access_token: 'tok-pag-b', instagram_business_account: { id: 'IG_VIA_FB', username: 'perfil_fb', name: 'Perfil FB' } },
  { id: 'PAG_C', name: 'Página C', access_token: 'tok-pag-c' },
];
const gV = graph.length;
const rVia = await volta('facebook', { code: 'CFB', state: estadoDe(urlCfg) });
const decVia = decodeURIComponent(rVia.loc);
const igVia = db.prepare("SELECT * FROM social_contas WHERE rede = 'instagram' AND conta_id = 'IG_VIA_FB'").get();
const fbB = db.prepare("SELECT * FROM social_contas WHERE rede = 'facebook' AND conta_id = 'PAG_B'").get();
check(rVia.loc.startsWith('/app?social=ok') && decVia.includes('@perfil_fb') && decVia.includes('Página B'), 'uma conexão só traz a Página e o Instagram ligado a ela');
check(graph.slice(gV).find((c) => c.url.includes('/me/accounts')).url.includes('instagram_business_account'), 'a AVA pede à Meta o Instagram ligado a cada Página');
check(igVia && igVia.tenant_id === tid && igVia.via === 'facebook' && igVia.pagina_id === 'PAG_B' && igVia.usuario === 'perfil_fb' && igVia.status === 'ativa' && igVia.token.startsWith('enc:v1:') && abrirToken(igVia.token) === 'tok-pag-b', 'Instagram salvo com o acesso da Página, cifrado');
check(fbB && fbB.via === 'facebook' && fbB.pagina_id === 'PAG_B' && db.prepare("SELECT 1 FROM social_contas WHERE rede = 'facebook' AND conta_id = 'PAG_C'").get() && !db.prepare("SELECT 1 FROM social_contas WHERE pagina_id = 'PAG_C' AND rede = 'instagram'").get(), 'cada Página vira uma conta; Instagram só é criado quando existe');
check(decVia.includes('Página C') && decVia.includes('não tem um Instagram'), 'Página sem Instagram ligado recebe um aviso claro');

// Mensagem no Direct entra e a resposta sai pela API do Facebook, com o acesso da Página
const nVia = meta.length;
fila.push(fala('Oi! Aqui é a AVA, pelo Instagram.'));
const rMsgVia = await manda({ object: 'instagram', entry: [{ id: 'IG_VIA_FB', messaging: [{ sender: { id: 'IGSID_VIA' }, recipient: { id: 'IG_VIA_FB' }, timestamp: 1, message: { mid: 'mid_via1', text: 'Oi, tudo bem?' } }] }] });
const mVia = meta[nVia];
check(rMsgVia.atendidos === 1 && mVia && /^https:\/\/graph\.facebook\.com\/v[\d.]+\/me\/messages$/.test(mVia.url) && mVia.auth === 'Bearer tok-pag-b' && mVia.body.recipient.id === 'IGSID_VIA' && mVia.body.message.text.includes('pelo Instagram') && !('messaging_type' in mVia.body),
  'Direct de um Instagram ligado pelo Facebook é respondido pela API do Facebook, com o acesso da Página e sem messaging_type');
check(db.prepare("SELECT canal FROM conversations WHERE contact_id = (SELECT id FROM contacts WHERE telefone = 'ig_IGSID_VIA')").get()?.canal === 'instagram', 'a conversa fica no canal instagram');

// Vigilância diária: o acesso da Página é conferido (não renovado)
db.prepare('UPDATE social_contas SET renovado_em = NULL WHERE id = ?').run(igVia.id);
const gR = graph.length;
await rotinaTokens();
check(graph.slice(gR).some((c) => /graph\.facebook\.com\/v[\d.]+\/me\?/.test(c.url) && c.auth === 'Bearer tok-pag-b') && !graph.slice(gR).some((c) => c.url.includes('refresh_access_token') && c.auth === 'Bearer tok-pag-b')
  && db.prepare('SELECT status FROM social_contas WHERE id = ?').get(igVia.id).status === 'ativa', 'o Instagram ligado pelo Facebook é conferido todo dia (sem tentar renovar pelo Instagram)');

// Desconectar: os avisos da Página só são cancelados quando nenhuma outra conta ativa depende dela
const gD = graph.length;
check((await req2('DELETE', `/api/social/contas/${igVia.id}`, ADM)).status === 200 && !graph.slice(gD).some((c) => c.method === 'DELETE' && c.url.includes('/subscribed_apps')), 'desconectar só o Instagram mantém os avisos da Página (o Messenger continua)');
check((await req2('DELETE', `/api/social/contas/${fbB.id}`, ADM)).status === 200 && graph.slice(gD).some((c) => c.method === 'DELETE' && c.url.includes('/PAG_B/subscribed_apps') && c.auth === 'Bearer tok-pag-b'), 'desconectando a última conta da Página, os avisos dela são cancelados');

// Se a Meta não deixar registrar os avisos, a conexão segue e a tela explica
falhaAssinar = true;
const rSemAviso = await volta('facebook', { code: 'CFB2', state: await conectarUrl('facebook').then(estadoDe) });
const decSemAviso = decodeURIComponent(rSemAviso.loc);
check(rSemAviso.loc.startsWith('/app?social=ok') && decSemAviso.includes('Não consegui registrar os avisos') && db.prepare("SELECT status FROM social_contas WHERE conta_id = 'IG_VIA_FB'").get().status === 'ativa', 'sem permissão para registrar os avisos, a conta conecta mesmo assim e a tela mostra o que conferir na Meta');
falhaAssinar = false;
delete process.env.META_FB_CONFIG_ID;
paginasFb = [{ id: 'PAG_A', name: 'Página A', access_token: 'tok-pag-a' }];
check(new URL(await conectarUrl('facebook')).searchParams.get('scope').includes('pages_messaging'), 'sem a configuração, o login antigo do Facebook continua igual');


// --- Todos os planos podem conectar (quando a chave SOCIAL_PUBLICO estiver ligada); o administrador sempre vê
const porPlano = {};
for (const plano of ['essencial', 'profissional', 'premium']) {
  const id = db.prepare("INSERT INTO tenants (nome, plano, painel_token) VALUES (?, ?, ?)").run('Empresa ' + plano, plano, 'tk-plano-' + plano).lastInsertRowid;
  porPlano[plano] = { id, dono: { admin: false, papel: 'dono', tenantId: id, userId: 100 + id } };
}
delete process.env.SOCIAL_PUBLICO;
let todosBloqueados = true;
for (const p of Object.values(porPlano)) todosBloqueados = todosBloqueados && (await req2('GET', `/api/tenants/${p.id}/social`, p.dono)).status === 403 && (await req2('GET', `/api/tenants/${p.id}/social`, ADM)).status === 200;
check(todosBloqueados, 'com a chave SOCIAL_PUBLICO desligada, nenhum dono vê (de nenhum plano) e o administrador continua vendo');
process.env.SOCIAL_PUBLICO = '1';
let todosLiberados = true; let conectaTodos = true;
for (const p of Object.values(porPlano)) {
  todosLiberados = todosLiberados && (await req2('GET', `/api/tenants/${p.id}/social`, p.dono)).status === 200;
  const c = await req2('POST', `/api/tenants/${p.id}/social/conectar/facebook`, p.dono);
  conectaTodos = conectaTodos && c.status === 200 && (await c.json()).url.includes('config_id') === !!process.env.META_FB_CONFIG_ID;
}
check(todosLiberados && conectaTodos, 'com a chave ligada, o dono do Essencial, do Profissional e do Premium vê e conecta');
check((await req2('GET', `/api/tenants/${porPlano.essencial.id}/social`, porPlano.premium.dono)).status === 403, 'o dono de uma empresa não vê as conexões de outra, mesmo com a chave ligada');
const atendente = { admin: false, papel: 'atendente', tenantId: porPlano.premium.id, userId: 999 };
check((await req2('POST', `/api/tenants/${porPlano.premium.id}/social/conectar/facebook`, atendente)).status === 403, 'atendente não conecta redes sociais (só o dono)');
delete process.env.SOCIAL_PUBLICO;


// --- Limite de conversas do plano vale também para o Instagram
const tLim = db.prepare("INSERT INTO tenants (nome, plano, painel_token) VALUES ('Empresa Limite', 'essencial', 'tk-limite')").run().lastInsertRowid;
db.prepare("INSERT INTO social_contas (tenant_id, rede, conta_id, token) VALUES (?, 'instagram', 'IG_LIMITE', 'token-limite')").run(tLim);
db.prepare('INSERT INTO usage (tenant_id, mes, conversas) VALUES (?, ?, ?)').run(tLim, new Date().toISOString().slice(0, 7), 501); // essencial = 500 por mês
const nClaudeLim = claude.length; const nMetaLim = meta.length;
const rLim = await manda({ object: 'instagram', entry: [{ id: 'IG_LIMITE', messaging: [{ sender: { id: 'IGSID_LIM' }, recipient: { id: 'IG_LIMITE' }, timestamp: 1, message: { mid: 'mid_lim1', text: 'Quero saber mais' } }] }] });
check(rLim.atendidos === 1 && claude.length === nClaudeLim && meta.length === nMetaLim + 1 && meta.at(-1).body.message.text.includes('atendente'), 'passou do limite de conversas do plano: o Instagram não gasta IA e avisa que um atendente responde');
check(db.prepare("SELECT status, motivo_transbordo FROM conversations WHERE contact_id = (SELECT id FROM contacts WHERE telefone = 'ig_IGSID_LIM')").get()?.motivo_transbordo === 'Limite do plano atingido', 'a conversa vai para a equipe com o motivo "Limite do plano atingido"');


// --- Lista de empresas liberadas (SOCIAL_EMPRESAS): só a empresa de demonstração, sem abrir para os clientes
delete process.env.SOCIAL_PUBLICO;
process.env.SOCIAL_EMPRESAS = ` ${porPlano.essencial.id} , 9999 `;
const demo = porPlano.essencial; const outroP = porPlano.premium;
check((await req2('GET', `/api/tenants/${demo.id}/social`, demo.dono)).status === 200, 'empresa da lista SOCIAL_EMPRESAS: o dono vê as conexões mesmo com SOCIAL_PUBLICO desligado');
check((await req2('GET', `/api/tenants/${outroP.id}/social`, outroP.dono)).status === 403 && (await req2('GET', `/api/tenants/${porPlano.profissional.id}/social`, porPlano.profissional.dono)).status === 403, 'empresas fora da lista continuam sem ver, de qualquer plano');
check((await req2('GET', `/api/tenants/${demo.id}/social`, outroP.dono)).status === 403, 'o dono de uma empresa fora da lista não vê a empresa da lista');
check((await req2('POST', `/api/tenants/${demo.id}/social/conectar/facebook`, demo.dono)).status === 200, 'o dono da empresa da lista consegue iniciar a conexão');
check((await req2('POST', `/api/tenants/${demo.id}/social/conectar/facebook`, { admin: false, papel: 'atendente', tenantId: demo.id, userId: 998 })).status === 403, 'atendente da empresa da lista continua sem conectar');
const contaDemo = db.prepare("INSERT INTO social_contas (tenant_id, rede, conta_id, token, nome) VALUES (?, 'facebook', 'PAG_DEMO', 'tok-demo', 'Página Demo')").run(demo.id).lastInsertRowid;
check((await req2('PUT', `/api/social/contas/${contaDemo}`, demo.dono, { esconder_ofensas: false })).status === 200 && (await req2('PUT', `/api/social/contas/${contaDemo}`, outroP.dono, { esconder_ofensas: true })).status === 404, 'a empresa da lista mexe nas próprias contas; as outras não alcançam');
check((await req2('GET', `/api/tenants/${outroP.id}/social`, ADM)).status === 200, 'o administrador continua vendo todas as empresas');
delete process.env.SOCIAL_EMPRESAS;
check((await req2('GET', `/api/tenants/${demo.id}/social`, demo.dono)).status === 403, 'tirando a empresa da lista (ou a variável), a conexão some para ela');

srv2.close();

check(saidas.length === 0, 'nenhuma chamada saiu para lugar nenhum além da Meta e da IA simuladas');

srv.close();
console.log(`\n${ok} verificações das redes sociais (etapas 2a, 2b e 2c) passaram.`);
process.exit(0);

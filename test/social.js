// Teste das redes sociais (Instagram e Facebook): etapa 2a (receber os avisos da Meta) e 2b (atender no privado).
// Tudo é simulado: a IA, a Meta e o WhatsApp. Qualquer outra chamada externa derruba o teste.
process.env.DB_PATH = `/tmp/ava-social-${Date.now()}.db`;
process.env.META_APP_SECRET = 'segredo-de-teste';
process.env.META_VERIFY_TOKEN = 'senha-de-teste';
process.env.ANTHROPIC_API_KEY = 'teste';
const realFetch = globalThis.fetch;
const saidas = []; const fila = []; const claude = []; const wa = []; const meta = [];
let falhaMeta = null; // quando preenchido, a Meta devolve este erro
const json = (d, ok = true) => ({ ok, status: ok ? 200 : 400, json: async () => d, headers: new Map() });
globalThis.fetch = async (url, opts = {}) => {
  url = String(url);
  if (url.startsWith('http://127.0.0.1')) return realFetch(url, opts);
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
const { rotasSocial, assinaturaValida, verificarEndereco, interpretarAviso, processarEventos, partirTexto, enviarSocial } = await import('../src/social.js');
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
check(uso.conversas_canais === 1 && !uso.conversas, 'conversa do Instagram não consome o limite de conversas do WhatsApp');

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
check(saidas.length === 0, 'nenhuma chamada saiu para lugar nenhum além da Meta e da IA simuladas');

srv.close();
console.log(`\n${ok} verificações das redes sociais (etapas 2a e 2b) passaram.`);
process.exit(0);

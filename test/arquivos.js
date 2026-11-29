// Teste da biblioteca de arquivos (foto/PDF enviados pela IA) e da ficha do cliente PF/PJ (APIs externas simuladas).
process.env.DB_PATH = `/tmp/ava-arquivos-${Date.now()}.db`;
process.env.ANTHROPIC_API_KEY = 'teste';
process.env.FICHA_MOCK = '1';
const realFetch = globalThis.fetch;
const fila = []; const claude = []; const wa = [];
const json = (d, ok = true) => ({ ok, status: ok ? 200 : 400, json: async () => d, headers: new Map() });
globalThis.fetch = async (url, opts = {}) => {
  url = String(url);
  if (url.startsWith('http://127.0.0.1')) return realFetch(url, opts);
  if (url.includes('api.anthropic.com')) { claude.push(JSON.parse(opts.body)); return json(fila.shift() || { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Certo!' }] }); }
  if (url.includes('graph.facebook.com')) { wa.push(JSON.parse(opts.body)); return json({ messages: [{ id: 'wamid.' + wa.length }] }); }
  throw new Error('URL inesperada ' + url);
};
const fala = (text) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text }] });
let nTool = 0;
const usa = (name, input) => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'tu_' + (++nTool), name, input }] });
const ultimoResultado = () => { const m = claude.at(-1).messages.at(-1); return (m.content.find?.((c) => c.type === 'tool_result')?.content) ?? ''; };

const http = await import('node:http');
const express = (await import('express')).default;
const { db } = await import('../src/db.js');
const { criarAgente } = await import('../src/agents.js');
const { handleIncoming } = await import('../src/engine.js');
const { rotasCanais, canaisRouter, tokenCanal } = await import('../src/canais.js');
const { rotasArquivos, arquivosRouter } = await import('../src/arquivos.js');
const { fichaRouter, lerFicha, faltando, cpfValido, cnpjValido } = await import('../src/ficha.js');
let ok = 0;
const check = (c, m) => { if (!c) { console.error('FALHOU:', m); process.exit(1); } ok++; console.log('ok -', m); };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const tid = db.prepare(`INSERT INTO tenants (nome, plano, painel_token, wa_phone_number_id, wa_token, telefone_responsavel, vendas_ativo)
  VALUES ('Móveis Serra', 'profissional', 'tk', 'PN1', 'tok', '5511999990000', 1)`).run().lastInsertRowid;
criarAgente(tid, { modelo: 'vendas', nome: 'AVA' });
db.prepare("INSERT INTO whatsapp_numbers (tenant_id, telefone, principal, phone_number_id) VALUES (?, '5511988880000', 1, 'PN1')").run(tid);
const T = () => db.prepare('SELECT * FROM tenants WHERE id = ?').get(tid);

let papel = 'dono';
const app = express(); app.set('trust proxy', true); app.use(express.json());
rotasCanais(app); rotasArquivos(app);
app.use('/api', (req, _res, next) => { req.user = { admin: false, papel, tenantId: tid }; next(); },
  canaisRouter((req, id) => Number(id) === tid), arquivosRouter((req, id) => Number(id) === tid), fichaRouter((req, id) => Number(id) === tid));
const srv = http.createServer(app).listen(0); await espera(50);
const BASE = `http://127.0.0.1:${srv.address().port}`;
const sobe = (dados, mime, nome, quando = '') => realFetch(`${BASE}/api/tenants/${tid}/arquivos`, { method: 'POST', body: dados,
  headers: { 'content-type': mime, 'x-nome': encodeURIComponent(nome), 'x-quando': encodeURIComponent(quando) } });

// ---------- Biblioteca ----------
const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
const pdf = Buffer.from('%PDF-1.4\n% teste\n');
let r = await sobe(pdf, 'application/pdf', 'Tabela de preços 2026', 'quando perguntarem preço');
const aPdf = await r.json();
check(r.status === 201 && aPdf.tipo === 'documento' && /\/a\/f[0-9a-f]+\/tabela-de-precos-2026\.pdf$/.test(aPdf.url), 'PDF sobe com link público e nome limpo');
r = await sobe(png, 'image/png', 'Sofá Retrátil', 'quando falarem de sofá');
const aImg = await r.json();
check(r.status === 201 && aImg.tipo === 'imagem', 'foto sobe');
check((await sobe(Buffer.from('MZ'), 'application/x-msdownload', 'virus.exe')).status === 400, 'tipo não aceito é recusado');
check((await sobe(Buffer.alloc(6 * 1024 * 1024), 'image/jpeg', 'gigante')).status === 400, 'foto acima de 5 MB é recusada');
papel = 'atendente';
check((await sobe(pdf, 'application/pdf', 'x')).status === 403, 'atendente não sobe arquivo');
papel = 'dono';
const dl = await realFetch(aPdf.url.replace(/^https?:\/\/[^/]+/, BASE));
check(dl.status === 200 && dl.headers.get('content-type') === 'application/pdf' && (await dl.text()).startsWith('%PDF'), 'link público entrega o arquivo');
check((await realFetch(`${BASE}/a/fnaoexiste/x.pdf`)).status === 404, 'token errado não entrega nada');
const lista = await (await realFetch(`${BASE}/api/tenants/${tid}/arquivos`)).json();
check(lista.arquivos.length === 2 && !('dados' in lista.arquivos[0]), 'lista não traz o conteúdo binário');

// IA envia o PDF no WhatsApp
fila.push(usa('enviar_arquivo', { arquivo_id: aPdf.id, legenda: 'Segue a tabela' }), fala('Te mandei a tabela. Qual modelo te interessou?'));
let res = await handleIncoming(T(), { telefone: '5521977776666', nome: 'Perfil', texto: 'Quanto custa?' });
check(claude[0].tools.some((t) => t.name === 'enviar_arquivo' && t.input_schema.properties.arquivo_id.enum.includes(aPdf.id)), 'IA recebe a ferramenta com os arquivos da empresa');
const sys = JSON.stringify(claude[0].system);
check(sys.includes('Tabela de preços 2026') && sys.includes('quando perguntarem preço'), 'IA sabe quando enviar cada arquivo');
const doc = wa.find((m) => m.type === 'document');
check(doc && doc.document.link === aPdf.url && doc.document.filename === 'Tabela de preços 2026' && doc.document.caption === 'Segue a tabela', 'PDF entregue no WhatsApp como documento');
check(res.respostas.some((t) => t.includes(aPdf.url)), 'arquivo registrado na conversa');
check(db.prepare('SELECT envios FROM arquivos WHERE id = ?').get(aPdf.id).envios === 1, 'contador de envios');
fila.push(usa('enviar_arquivo', { arquivo_id: aPdf.id }), fala('Conseguiu abrir?'));
const antes = wa.length;
await handleIncoming(T(), { telefone: '5521977776666', texto: 'manda de novo a tabela' });
check(ultimoResultado().includes('já foi enviado') && !wa.slice(antes).some((m) => m.type === 'document'), 'não manda o mesmo arquivo duas vezes');

// Foto no chat do site aparece como imagem no balão
fila.push(usa('enviar_arquivo', { arquivo_id: aImg.id }), fala('Esse é o sofá!'));
res = await handleIncoming(T(), { telefone: 'site_v1', texto: 'tem sofá?', canal: 'site' });
check(res.respostas.some((t) => t.includes(aImg.url)), 'foto vai para o chat do site');
const wjs = await (await realFetch(`${BASE}/w/${tokenCanal(T())}.js`)).text();
check(wjs.includes('<img') && (() => { try { new Function(wjs); return true; } catch { return false; } })(), 'balão do site mostra a foto e o script continua válido');

// Desligado: some da IA
await realFetch(`${BASE}/api/arquivos/${aImg.id}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ativo: false }) });
fila.push(fala('Oi!'));
await handleIncoming(T(), { telefone: '5521900001111', texto: 'oi' });
check(!claude.at(-1).tools.find((t) => t.name === 'enviar_arquivo').input_schema.properties.arquivo_id.enum.includes(aImg.id), 'arquivo desligado não é oferecido à IA');

// ---------- Ficha PF/PJ ----------
check(cpfValido('52998224725') && !cpfValido('11111111111') && cnpjValido('11222333000181') && !cnpjValido('11222333000180'), 'validação de CPF e CNPJ');
fila.push(fala('Oi!'));
await handleIncoming(T(), { telefone: '5521955554444', texto: 'oi' });
check(!claude.at(-1).tools.some((t) => t.name === 'salvar_ficha'), 'sem ficha configurada, a IA não pede documentos');
r = await realFetch(`${BASE}/api/tenants/${tid}/ficha-config`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ campos: ['documento', 'endereco', 'email', 'xyz'], momento: 'fechamento' }) });
const cfg = await (await realFetch(`${BASE}/api/tenants/${tid}/ficha-config`)).json();
check(r.ok && cfg.campos.join() === 'documento,endereco,email' && cfg.momento === 'fechamento', 'empresa escolhe o que coletar');

const tel = '5521944443333';
fila.push(fala('Oi! Como você se chama?'));
await handleIncoming(T(), { telefone: tel, texto: 'quero comprar 10 cadeiras' });
const ctx1 = JSON.stringify(claude.at(-1).system);
check(ctx1.includes('Falta: se é pessoa física ou empresa') && ctx1.includes('quando o cliente decidir comprar'), 'IA sabe o que falta e quando pedir');
const cid = db.prepare('SELECT id FROM contacts WHERE tenant_id = ? AND telefone = ?').get(tid, tel).id;

fila.push(usa('gerar_cobranca', { valor: 1000, forma: 'pix', descricao: 'cadeiras' }), fala('Antes preciso de alguns dados.'));
await handleIncoming(T(), { telefone: tel, texto: 'fechado, manda o pix' });
check(ultimoResultado().startsWith('Antes disso, falta coletar'), 'sem a ficha completa, não gera cobrança');
check(!db.prepare('SELECT 1 FROM charges WHERE contact_id = ?').get(cid), 'nenhuma cobrança criada');

fila.push(usa('salvar_ficha', { cpf: '111.111.111-11' }), fala('Confere o CPF?'));
await handleIncoming(T(), { telefone: tel, texto: 'meu cpf é 111.111.111-11' });
check(ultimoResultado().includes('CPF informado não é válido') && !lerFicha(cid).cpf, 'CPF inválido não é salvo');

fila.push(usa('salvar_ficha', { cnpj: '11.222.333/0001-81' }), fala('É a Empresa Teste?'));
await handleIncoming(T(), { telefone: tel, texto: 'é empresa, cnpj 11.222.333/0001-81' });
let f = lerFicha(cid);
check(f.tipo_pessoa === 'PJ' && f.razao_social === 'EMPRESA TESTE LTDA' && f.cidade === 'São Paulo' && f.cep === '01310-100' && f.numero === '1000', 'CNPJ busca razão social e endereço na Receita');
check(ultimoResultado().includes('Receita: EMPRESA TESTE LTDA') && ultimoResultado().includes('Ainda falta: e-mail'), 'IA confirma os dados e sabe que falta o e-mail');
check(db.prepare('SELECT empresa FROM leads WHERE contact_id = ?').get(cid)?.empresa === 'Empresa Teste', 'empresa preenchida no CRM');

fila.push(usa('salvar_ficha', { email: 'compras@empresateste.com.br' }), fala('Perfeito!'));
await handleIncoming(T(), { telefone: tel, texto: 'compras@empresateste.com.br' });
check(ultimoResultado().includes('Ficha completa') && faltando(T(), lerFicha(cid)).length === 0, 'ficha completa');
fila.push(fala('Tudo certo.'));
await handleIncoming(T(), { telefone: tel, texto: 'ok' });
check(JSON.stringify(claude.at(-1).system).includes('Ficha do cliente completa'), 'IA não pede os dados de novo');

// PF com CEP
const tel2 = '5521933332222';
fila.push(usa('salvar_ficha', { tipo_pessoa: 'PF', cpf: '529.982.247-25', cep: '01310100' }), fala('Qual o número?'));
await handleIncoming(T(), { telefone: tel2, texto: 'pessoa física, cpf 529.982.247-25, cep 01310100' });
const cid2 = db.prepare('SELECT id FROM contacts WHERE tenant_id = ? AND telefone = ?').get(tid, tel2).id;
f = lerFicha(cid2);
check(f.cpf === '529.982.247-25' && f.endereco === 'Avenida Paulista' && f.uf === 'SP' && ultimoResultado().includes('peça só o número'), 'CEP completa o endereço da pessoa física');
check(faltando(T(), f).join() === 'email,numero', 'falta só número e e-mail');

// Edição manual pela equipe
r = await realFetch(`${BASE}/api/contacts/${cid2}/ficha`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ numero: '55', email: 'ana@x.com' }) });
check(r.ok && faltando(T(), lerFicha(cid2)).length === 0, 'equipe completa a ficha pelo CRM');
check((await realFetch(`${BASE}/api/contacts/${cid2}/ficha`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cnpj: '123' }) })).status === 400, 'edição com CNPJ inválido é recusada');

srv.close();
console.log(`\n${ok} verificações dos arquivos e da ficha passaram.`);
process.exit(0);

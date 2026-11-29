// Teste do e-mail de convite: o botão precisa ter cor de fundo sólida (o degradê some em vários programas de e-mail)
// e o link também precisa aparecer por extenso. Sem RESEND_API_KEY o envio é simulado: nada sai de verdade.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'ava-email-'));
process.env.DB_PATH = path.join(pasta, 'ava.db');
process.env.EMAIL_DUMP_DIR = pasta;
delete process.env.RESEND_API_KEY;
const { emailConvite } = await import('../src/auth.js');
let ok = 0;
const check = (c, m) => { if (!c) { console.error('FALHOU:', m); process.exit(1); } ok++; console.log('ok -', m); };

const link = 'https://exemplo.test/convite/abc123token';
const r = await emailConvite({ nome: 'Maria Souza', email: 'maria@exemplo.test' }, link, 'Clínica Sol');
check(r.simulado === true, 'o envio foi simulado, nada saiu de verdade');
const arq = fs.readdirSync(pasta).find((f) => f.endsWith('.html'));
check(!!arq, 'o e-mail foi gravado para conferência');
const html = fs.readFileSync(path.join(pasta, arq), 'utf8');
const botao = html.match(/<a href="[^"]*" style="([^"]*)">Criar minha senha<\/a>/);
check(!!botao, 'o botão "Criar minha senha" existe');
check(/background-color:\s*#1f6fff/i.test(botao[1]), 'o botão tem cor de fundo sólida (aparece mesmo sem degradê)');
check(/(^|;)\s*color:\s*#ffffff/i.test(botao[1]), 'o texto do botão é branco, sobre o fundo azul');
check(html.split(link).length - 1 >= 3, 'o link aparece no botão e por extenso embaixo');
check(html.includes('Se o botão não aparecer'), 'há o aviso para copiar o endereço');
check(html.includes('Olá, Maria!') && html.includes('Clínica Sol'), 'o texto continua com o nome da pessoa e da empresa');
const sem = await emailConvite({ nome: 'João Lima', email: 'joao@exemplo.test' }, link, null, 'Novo acesso');
check(sem.simulado === true, 'convite sem empresa também funciona');
try { fs.rmSync(pasta, { recursive: true, force: true }); } catch {} // no Windows o banco aberto pode impedir a limpeza
console.log(`\n${ok} verificações passaram`);
process.exit(0);

// Páginas do programa de parceiros no site do Grupo Avantte:
// /parceiros (todos os segmentos), /parceiros/<segmento>, /parceiros/cadastro (com aceite eletrônico do termo),
// /parceiros/termo, /parceiros/painel/<token> (painel do parceiro), /parceiros/admin (equipe) e /p/<codigo> (link do parceiro).
import crypto from 'node:crypto';
import express from 'express';
import { db } from '../db.js';
import { sendEmail } from '../email.js';
import { avisarEquipe } from '../modelos.js';
import {
  SEGMENTOS, segmentoNome, COMISSAO, TERMO_VERSAO, JANELA_DIAS, cnpjValido, consultarCnpj, formatarCnpj, soDigitos,
  criarParceiro, parceiroPorToken, parceiroPorCodigo, limparCodigo, dadosPainel, registrarVenda, brl, etapaIndicacao,
} from '../parceiros.js';

const avantte = () => db.prepare("SELECT * FROM tenants WHERE nome LIKE 'Avantte%' COLLATE NOCASE ORDER BY id LIMIT 1").get();
const WHATS_AVANTTE = '5511914691600';

// Texto de cada segmento: por que indicar e o que a Avantte não faz (para não disputar o serviço do parceiro).
const TEXTO_SEG = {
  contadores: { h1: 'Ofereça um diagnóstico de gestão grátis aos seus clientes <em>e seja remunerado pelas indicações.</em>',
    lead: 'Você é o primeiro a ver quando um cliente está com o caixa apertado, inadimplência alta ou a operação desorganizada. Com o link do escritório, ele faz o diagnóstico da Avantte em 8 minutos e recebe um plano.',
    nao: 'A Avantte não presta serviços contábeis, fiscais ou de folha e não disputa clientes com o escritório.',
    msg: 'Fechamos uma parceria com o Grupo Avantte, que trabalha com gestão e inteligência artificial para empresas.' },
  advogados: { h1: 'Indique a Avantte aos clientes do escritório <em>e seja remunerado pelas indicações.</em>',
    lead: 'Inadimplência, vendas a prazo sem regra e empresas sem processo chegam ao seu escritório. A Avantte organiza a gestão, o crédito e a cobrança com IA; o que for jurídico continua com você.',
    nao: 'A Avantte não presta serviços jurídicos e não substitui o advogado.',
    msg: 'Fechamos uma parceria com o Grupo Avantte, que organiza gestão, crédito e cobrança com inteligência artificial.' },
  consultores: { h1: 'Seu cliente executa o que você recomenda <em>e você é remunerado pelas indicações.</em>',
    lead: 'Os produtos AVA colocam a inteligência artificial para operar atendimento, vendas, crédito e gestão. O diagnóstico mostra por onde começar, e a relação com o cliente continua sendo sua.',
    nao: 'A parceria complementa o seu trabalho: você continua dono da relação com o cliente.',
    msg: 'Trabalho em parceria com o Grupo Avantte, que coloca inteligência artificial para operar atendimento, vendas e gestão.' },
  rh: { h1: 'Ajude seus clientes a crescer sem inchar a equipe <em>e seja remunerado pelas indicações.</em>',
    lead: 'Antes de contratar mais gente para tarefas repetitivas, a empresa precisa saber o que dá para automatizar. O diagnóstico da Avantte mostra isso, e o AVA Ponto organiza a jornada da equipe.',
    nao: 'A parceria não disputa o seu serviço: a Avantte entra com tecnologia e gestão.',
    msg: 'Fechamos uma parceria com o Grupo Avantte, que ajuda empresas a crescer com gestão e inteligência artificial.' },
  outros: { msg: 'Fechamos uma parceria com o Grupo Avantte, que trabalha com gestão e inteligência artificial para empresas.' },
};

/** Termo de parceria. O texto exato aceito é guardado por hash; mudar o texto exige nova TERMO_VERSAO. */
export function termo(EMPRESA) {
  const c = COMISSAO();
  const mens = c.mensalidade > 0 ? ` e ${c.mensalidade}% de cada mensalidade efetivamente paga, durante os primeiros ${c.meses} meses do contrato` : '';
  return [
    ['1. Partes', [`${EMPRESA.legal}, CNPJ ${EMPRESA.cnpj}, com sede na ${EMPRESA.rua}, ${EMPRESA.bairro}, ${EMPRESA.cidade}/${EMPRESA.uf} ("Avantte"), e a pessoa jurídica identificada no cadastro online ("Parceiro"), representada pela pessoa que fez o cadastro e declarou ter poderes para isso.`]],
    ['2. Objeto', ['O Parceiro indica à Avantte empresas que possam contratar o diagnóstico, a consultoria ou os produtos AVA (AVA Talk, AVA Cred, AVA Manager, AVA Growth e AVA Ponto). A parceria não é exclusiva para nenhuma das partes e não cria vínculo de emprego, sociedade, mandato ou representação comercial. O Parceiro não negocia, não fecha contratos e não recebe pagamentos em nome da Avantte.']],
    ['3. Como a indicação é registrada', [
      'A indicação é registrada quando a empresa indicada acessa o link próprio do Parceiro (grupoavantte.com.br/p/código) e, em até ' + JANELA_DIAS + ' dias, inicia o diagnóstico ou envia um formulário no site, ou quando envia ao WhatsApp da Avantte uma mensagem com o código do Parceiro.',
      'Vale o primeiro Parceiro registrado. Empresa que já era contato da Avantte antes da indicação não gera comissão.',
      'O Parceiro acompanha as indicações registradas no seu painel online.']],
    ['4. Remuneração', [`O Parceiro recebe ${c.diagnostico}% do valor efetivamente pago pela empresa indicada pelo diagnóstico e ${c.implantacao}% do valor efetivamente pago pela implantação de produtos e serviços contratados nos 12 meses seguintes ao registro da indicação${mens}.`,
      'A comissão incide sobre o valor recebido pela Avantte. Em caso de cancelamento, estorno ou devolução, a comissão correspondente não é devida ou é compensada nos pagamentos seguintes.']],
    ['5. Pagamento', ['As comissões são apuradas mensalmente e aparecem no painel do Parceiro. O pagamento é feito até o dia 15 do mês seguinte ao recebimento, por Pix ou transferência para conta de titularidade do CNPJ do Parceiro, mediante nota fiscal de serviço emitida pelo Parceiro contra a Avantte. Aplicam-se as retenções de tributos previstas em lei.']],
    ['6. Obrigações do Parceiro', ['Usar apenas os materiais e textos fornecidos ou aprovados pela Avantte; não prometer resultados, preços, descontos ou condições; não enviar mensagens em massa ou a quem não tenha relação com o Parceiro; respeitar a Lei Geral de Proteção de Dados (LGPD); e não se apresentar como empregado, sócio ou representante da Avantte.']],
    ['7. Obrigações da Avantte', ['Atender as empresas indicadas com o mesmo cuidado dos demais clientes, manter o painel do Parceiro atualizado e pagar as comissões nos prazos deste termo.']],
    ['8. Dados pessoais', ['Cada parte é responsável pelos dados pessoais que trata. A Avantte informa ao Parceiro apenas o nome da empresa indicada e a etapa da indicação; as respostas do diagnóstico e os dados financeiros da empresa indicada não são compartilhados.']],
    ['9. Vigência e encerramento', ['Este termo vale por prazo indeterminado. Qualquer parte pode encerrá-lo a qualquer momento por e-mail. As comissões de pagamentos recebidos pela Avantte até o encerramento continuam devidas. O descumprimento do item 6 permite o encerramento imediato.']],
    ['10. Alterações', ['A Avantte pode alterar este termo com aviso de 30 dias por e-mail. As indicações já registradas seguem as regras vigentes na data do registro.']],
    ['11. Aceite eletrônico', ['O aceite deste termo no cadastro online, registrado com data, hora, endereço IP, navegador e a versão do texto, vale como assinatura eletrônica entre as partes.']],
    ['12. Foro', [`Fica eleito o foro da comarca de ${EMPRESA.cidade}/${EMPRESA.uf}.`]],
  ];
}
const termoTexto = (EMPRESA) => `Termo de parceria Grupo Avantte, versão ${TERMO_VERSAO}\n\n` + termo(EMPRESA).map(([t, ps]) => `${t}\n${ps.join('\n')}`).join('\n\n');

export function criarParceirosWeb(h) {
  const { pagina, esc, faqHtml, cards, produtos, cta, BASE, EMPRESA } = h;
  const termoHtml = () => termo(EMPRESA).map(([t, ps]) => `<h3 style="font-size:16px;margin:18px 0 6px">${esc(t)}</h3>${ps.map((p) => `<p style="margin:0 0 8px">${esc(p)}</p>`).join('')}`).join('');
  const linkDe = (p) => `${BASE()}/p/${p.codigo}`;
  const mensagens = (p) => {
    const t = TEXTO_SEG[p.segmento] || TEXTO_SEG.outros;
    const zap = `Oi, tudo bem? ${t.msg} Eles têm um diagnóstico gratuito: em uns 8 minutos você recebe uma nota de 10 áreas da empresa e onde ela está perdendo resultado. Achei que pode te ajudar: ${linkDe(p)}`;
    const email = `Olá,\n\n${t.msg} Eles oferecem um diagnóstico gratuito, feito em cerca de 8 minutos, com a nota de 10 áreas da empresa e o impacto estimado de cada ponto de atenção.\n\nAcesse pelo nosso link: ${linkDe(p)}\n\nQualquer dúvida, estou à disposição.\n${p.responsavel} · ${p.empresa}`;
    const zapAva = `Indicação: ${p.codigo}. Quero conhecer as soluções do Grupo Avantte.`;
    return { zap, email, zapAva };
  };

  const c = () => COMISSAO();
  const tabelaComissao = () => `<table class="tb"><thead><tr><th>O que o cliente indicado paga</th><th>Comissão</th></tr></thead><tbody>
<tr><td>Diagnóstico completo</td><td><b>${c().diagnostico}%</b> do valor pago</td></tr>
<tr><td>Implantação de produtos e serviços (nos 12 meses seguintes à indicação)</td><td><b>${c().implantacao}%</b> do valor pago</td></tr>
${c().mensalidade > 0 ? `<tr><td>Mensalidades (primeiros ${c().meses} meses)</td><td><b>${c().mensalidade}%</b> de cada mensalidade paga</td></tr>` : ''}
</tbody></table>`;
  const ESTILO = `<style>.tb{width:100%;border-collapse:collapse;background:#fff;border-radius:14px;overflow:hidden;font-size:15px}.tb th,.tb td{color:#0E1B2E;padding:12px 14px;border-bottom:1px solid #E7E2D8;text-align:left;vertical-align:top}.tb th{background:#0E1B2E;color:#fff !important;font-weight:600}
.copy{display:flex;gap:8px;flex-wrap:wrap}.copy input,.copy textarea{flex:1 1 260px;padding:12px;border:1px solid #D9D3C7;border-radius:10px;font:inherit;background:#FBFAF7}.termo{max-height:280px;overflow:auto;background:#FBFAF7;border:1px solid #D9D3C7;border-radius:10px;padding:14px 16px;font-size:14px}
.form select{width:100%;padding:12px;border:1px solid #D9D3C7;border-radius:10px;font:inherit;background:#FBFAF7}.kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px}.kpi div{background:#fff;border-radius:14px;padding:18px}.kpi b{display:block;font-size:26px;font-family:Sora,sans-serif}</style>`;

  const FAQ = () => [
    ['Quem pode ser parceiro?', 'Empresas com CNPJ que atendem outras empresas: escritórios de contabilidade e de advocacia, consultorias e consultores, empresas de RH e outros prestadores de serviço B2B.'],
    ['Quanto o parceiro recebe?', `${c().diagnostico}% do valor pago pelo diagnóstico e ${c().implantacao}% do valor pago pela implantação dos produtos e serviços contratados pelo cliente indicado${c().mensalidade > 0 ? `, mais ${c().mensalidade}% das mensalidades nos primeiros ${c().meses} meses` : ''}.`],
    ['Como a Avantte sabe que o cliente veio de mim?', `Pelo seu link próprio, que guarda o seu código por ${JANELA_DIAS} dias, ou pela mensagem com o seu código no WhatsApp da Avantte. Cada indicação aparece no seu painel.`],
    ['Preciso assinar contrato?', 'O termo de parceria é aceito online no cadastro, com registro de data, hora e IP. Você recebe uma cópia por e-mail.'],
    ['Preciso emitir nota fiscal?', 'Sim. A comissão é paga ao CNPJ do parceiro, mediante nota fiscal de serviço emitida contra a Avantte.'],
    ['Preciso vender alguma coisa?', 'Não. Basta enviar o link aos clientes que precisam organizar a operação. O material pronto chega no seu e-mail depois do cadastro.'],
  ];

  function hub() {
    const corpo = `${ESTILO}<div class="top"><div class="hero"><div><div class="eyebrow">Programa de parceiros · Grupo Avantte</div><h1>Indique a Avantte às empresas que você atende <em>e seja remunerado por isso.</em></h1>
<p class="lead">Para contadores, advogados, consultores, empresas de RH e quem mais atende empresas. Cadastro, termo e material 100% online: em poucos minutos você tem o seu link e o seu painel.</p>
<div class="ctas"><a class="btn" href="/parceiros/cadastro">Quero ser parceiro</a><a class="btn-line" href="/parceiros/termo">Ler o termo</a></div></div>
<div class="card"><h3 style="color:#0E1B2E">Comissão</h3>${tabelaComissao()}<p style="font-size:13px;color:#46546B;margin-top:10px">Paga ao CNPJ do parceiro, mediante nota fiscal, até o dia 15 do mês seguinte ao recebimento.</p></div></div></div>
<section class="sec"><h2>Para quem é</h2><div class="grid">${SEGMENTOS.filter((s) => s.id !== 'outros').map((s) => `<a class="card" href="/parceiros/${s.id}" style="text-decoration:none;color:#0E1B2E"><h3>${esc(s.nome)}</h3><p>${esc(TEXTO_SEG[s.id].nao)}</p></a>`).join('')}</div></section>
<section class="sec"><h2>Como funciona</h2>${cards([['Cadastro e aceite online', 'Informe o CNPJ e os dados do responsável e aceite o termo de parceria na mesma tela.'], ['Link, painel e material no e-mail', 'Você recebe o seu link próprio, o acesso ao painel e as mensagens prontas para enviar aos seus clientes.'], ['Indicação registrada, comissão no painel', 'Cada empresa que chega pelo seu link aparece no painel com a etapa. Pagamento do cliente vira comissão a receber.']])}</section>
<section class="sec"><h2>O que os seus clientes recebem</h2>${produtos(['consultoria', 'talk', 'cred', 'manager', 'growth', 'ponto'])}</section>
<section class="sec" style="max-width:860px"><h2>Perguntas frequentes</h2>${faqHtml(FAQ())}</section>${cta('Veja o diagnóstico que os seus clientes vão receber.')}`;
    return pagina({ rota: '/parceiros', titulo: 'Programa de parceiros: indique e seja remunerado | Grupo Avantte',
      descricao: 'Contadores, advogados, consultores e empresas de RH indicam o diagnóstico e os produtos da Avantte aos clientes e recebem comissão. Cadastro e termo online.',
      corpo, schema: [h.faqLd(FAQ()), h.crumbLd([['Início', '/'], ['Parceiros', '/parceiros']])] });
  }

  function segmentoPage(seg) {
    const t = TEXTO_SEG[seg.id];
    const corpo = `${ESTILO}<div class="top"><div class="crumbs"><a href="/">Início</a> › <a href="/parceiros">Parceiros</a> › ${esc(seg.curto)}</div>
<div class="hero"><div><div class="eyebrow">Programa de parceiros · ${esc(seg.nome)}</div><h1>${t.h1}</h1><p class="lead">${esc(t.lead)}</p>
<div class="ctas"><a class="btn" href="/parceiros/cadastro?segmento=${seg.id}">Quero ser parceiro</a><a class="btn-line" href="/diagnostico">Ver o diagnóstico</a></div></div>
<div class="card"><h3 style="color:#0E1B2E">Comissão</h3>${tabelaComissao()}<p style="font-size:14px;margin-top:12px"><b>${esc(t.nao)}</b></p></div></div></div>
<section class="sec"><h2>Como funciona</h2>${cards([['Cadastro e aceite online', 'CNPJ, dados do responsável e aceite do termo na mesma tela, em poucos minutos.'], ['Você envia o link', 'O material com mensagens prontas para WhatsApp e e-mail chega no seu e-mail.'], ['Comissão no painel', 'Cada indicação aparece no painel com a etapa; pagamento do cliente vira comissão a receber.']])}</section>
<section class="sec" style="max-width:860px"><h2>Perguntas frequentes</h2>${faqHtml(FAQ())}</section>${cta('Veja o diagnóstico que os seus clientes vão receber.')}`;
    return pagina({ rota: `/parceiros/${seg.id}`, titulo: `Parceria para ${seg.nome.toLowerCase()} | Grupo Avantte`,
      descricao: `${seg.nome}: indique o diagnóstico e os produtos da Avantte aos seus clientes e receba comissão. Cadastro e termo online.`,
      corpo, schema: [h.faqLd(FAQ()), h.crumbLd([['Início', '/'], ['Parceiros', '/parceiros'], [seg.curto, `/parceiros/${seg.id}`]])] });
  }

  function cadastroPage(seg) {
    const opcoes = SEGMENTOS.map((s) => `<option value="${s.id}"${s.id === seg ? ' selected' : ''}>${esc(s.nome)}</option>`).join('');
    const corpo = `${ESTILO}<div class="top"><div class="crumbs"><a href="/">Início</a> › <a href="/parceiros">Parceiros</a> › Cadastro</div>
<div class="hero" style="padding-bottom:40px"><div><div class="eyebrow">Programa de parceiros</div><h1>Cadastro do parceiro <em>e aceite do termo.</em></h1>
<p class="lead">Preencha os dados da empresa e do responsável e aceite o termo. Na hora você recebe o seu link, o acesso ao painel e o material por e-mail.</p></div></div></div>
<section class="sec" style="max-width:860px"><form class="form" id="cad" style="max-width:none">
<label>Segmento<select name="segmento" required>${opcoes}</select></label>
<label>CNPJ<input name="cnpj" required inputmode="numeric" maxlength="18" placeholder="00.000.000/0000-00"></label>
<label>Nome da empresa (como seus clientes conhecem)<input name="empresa" required maxlength="120"></label>
<label>Nome do responsável<input name="responsavel" required maxlength="120" autocomplete="name"></label>
<label>Cargo<input name="cargo" maxlength="80" placeholder="Sócio, diretor, titular..."></label>
<label>E-mail<input name="email" type="email" required maxlength="160" autocomplete="email"></label>
<label>WhatsApp<input name="whatsapp" type="tel" required maxlength="20" placeholder="(11) 99999-9999" autocomplete="tel"></label>
<label>Cidade/UF<input name="cidade" maxlength="80" placeholder="São Paulo/SP"></label>
<h3 style="margin-top:18px">Termo de parceria · versão ${esc(TERMO_VERSAO)}</h3><div class="termo">${termoHtml()}</div>
<label class="ok"><input type="checkbox" name="aceite" value="sim" required><span>Li e aceito o termo de parceria e declaro ter poderes para representar a empresa.</span></label>
<label class="ok"><input type="checkbox" name="consentimento" value="sim" required><span>Autorizo o contato por e-mail e WhatsApp sobre a parceria, conforme a <a href="/privacidade">política de privacidade</a>.</span></label>
<input class="hp" name="_hp" tabindex="-1" autocomplete="off" aria-hidden="true">
<button class="btn" type="submit">Aceitar o termo e criar meu acesso</button><div class="msg" role="status" aria-live="polite"></div></form></section>
<script>(function(){var f=document.getElementById('cad'),m=f.querySelector('.msg'),b=f.querySelector('button');
f.onsubmit=function(e){e.preventDefault();var d=Object.fromEntries(new FormData(f));m.textContent='Enviando...';b.disabled=true;
fetch('/parceiros/cadastro',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(d)}).then(function(r){return r.json().then(function(j){return [r.ok,j]})}).then(function(x){
if(!x[0]){m.textContent=x[1].erro||'Não foi possível concluir.';b.disabled=false;return}try{window.fbq&&fbq('track','CompleteRegistration',{content_name:'Parceiro'});window.gtag&&gtag('event','sign_up',{method:'parceiro'})}catch(e){}location.href=x[1].painel+'?novo=1'}).catch(function(){m.textContent='Falha de conexão. Tente de novo.';b.disabled=false})}})();</script>`;
    return pagina({ rota: '/parceiros/cadastro', titulo: 'Cadastro de parceiro | Grupo Avantte', descricao: 'Cadastro online e aceite do termo do programa de parceiros do Grupo Avantte.', corpo, noindex: true });
  }

  function termoPage() {
    const corpo = `${ESTILO}<div class="top"><div class="hero" style="padding-bottom:40px"><div><div class="eyebrow">Programa de parceiros</div><h1>Termo de <em>parceria.</em></h1><p class="lead">Versão ${esc(TERMO_VERSAO)}. Aceito online no cadastro do parceiro.</p></div></div></div>
<section class="sec"><div class="card" style="max-width:860px;margin:0 auto;padding:28px 32px">${termoHtml()}<p style="margin-top:20px"><a class="btn" href="/parceiros/cadastro">Quero ser parceiro</a></p></div></section>`;
    return pagina({ rota: '/parceiros/termo', titulo: 'Termo de parceria | Grupo Avantte', descricao: 'Regras do programa de parceiros do Grupo Avantte: indicação, comissão, pagamento e dados.', corpo });
  }

  function painelPage(p, novo) {
    const d = dadosPainel(p); const m = mensagens(p);
    const copiar = (id, valor, multi) => `<div class="copy">${multi ? `<textarea id="${id}" rows="6" readonly>${esc(valor)}</textarea>` : `<input id="${id}" readonly value="${esc(valor)}">`}<button class="btn" type="button" onclick="var e=document.getElementById('${id}');e.select();navigator.clipboard&&navigator.clipboard.writeText(e.value);this.textContent='Copiado'">Copiar</button></div>`;
    const ind = d.indicacoes.length ? `<table class="tb"><thead><tr><th>Data</th><th>Empresa</th><th>Etapa</th></tr></thead><tbody>${d.indicacoes.map((i) => `<tr><td>${esc(String(i.criado_em).slice(0, 10).split('-').reverse().join('/'))}</td><td>${esc(i.empresa || 'Empresa indicada')}</td><td>${esc(i.etapa)}</td></tr>`).join('')}</tbody></table>` : '<p>Nenhuma indicação registrada ainda. Envie o seu link para os primeiros clientes.</p>';
    const com = d.comissoes.length ? `<table class="tb"><thead><tr><th>Data</th><th>Empresa</th><th>Origem</th><th>Valor</th><th>Situação</th></tr></thead><tbody>${d.comissoes.map((x) => `<tr><td>${esc(String(x.criado_em).slice(0, 10).split('-').reverse().join('/'))}</td><td>${esc(x.empresa || '')}</td><td>${esc(x.descricao)} (${x.percentual}% de ${brl(x.base)})</td><td><b>${brl(x.valor)}</b></td><td>${x.status === 'pago' ? 'Paga' : 'A receber'}</td></tr>`).join('')}</tbody></table>` : '<p>As comissões aparecem aqui quando um cliente indicado paga.</p>';
    const corpo = `${ESTILO}<div class="top"><div class="hero" style="padding-bottom:40px"><div><div class="eyebrow">Painel do parceiro · ${esc(segmentoNome(p.segmento))}</div><h1>${novo ? 'Cadastro concluído, ' : 'Olá, '}<em>${esc(String(p.responsavel || '').split(' ')[0])}.</em></h1>
<p class="lead">${esc(p.empresa)} · código <b>${esc(p.codigo)}</b>${p.status !== 'ativo' ? ' · parceria encerrada' : ''}. ${novo ? 'Enviamos o link, o material e a cópia do termo para ' + esc(p.email) + '. Guarde este endereço: ele é o acesso ao seu painel.' : 'Guarde este endereço: ele é o acesso ao seu painel.'}</p></div></div></div>
<section class="sec"><div class="kpi"><div>Indicações<b>${d.indicacoes.length}</b></div><div>A receber<b>${brl(d.aPagar)}</b></div><div>Recebido<b>${brl(d.pago)}</b></div></div></section>
<section class="sec"><h2>Seu link</h2>${copiar('lk', linkDe(p))}<p style="font-size:14px;margin-top:8px">O link leva ao diagnóstico grátis e guarda o seu código por ${JANELA_DIAS} dias. Se o cliente preferir falar no WhatsApp, use o link abaixo: a mensagem já vai com o seu código.</p>
${copiar('lkz', `https://wa.me/${WHATS_AVANTTE}?text=${encodeURIComponent(m.zapAva)}`)}</section>
<section class="sec"><h2>Mensagens prontas</h2><h3>WhatsApp</h3>${copiar('mz', m.zap, true)}<h3 style="margin-top:16px">E-mail</h3>${copiar('me', m.email, true)}</section>
<section class="sec"><h2>Indicações</h2>${ind}</section>
<section class="sec"><h2>Comissões</h2>${com}<p style="font-size:14px;margin-top:10px">Pagamento até o dia 15 do mês seguinte ao recebimento, ao CNPJ ${esc(formatarCnpj(p.cnpj))}, mediante nota fiscal de serviço contra ${esc(EMPRESA.legal)} (CNPJ ${esc(EMPRESA.cnpj)}). Dúvidas: ${esc(EMPRESA.email)}.</p></section>
<section class="sec"><h2>Seu termo</h2><p>Versão ${esc(p.termo_versao)} aceita em ${esc(String(p.aceite_em).replace(' ', ' às '))} (UTC), IP ${esc(p.aceite_ip)}. <a href="/parceiros/termo">Ler o termo</a>.</p></section>`;
    return pagina({ rota: `/parceiros/painel/${p.token}`, titulo: 'Painel do parceiro | Grupo Avantte', descricao: 'Painel do parceiro do Grupo Avantte.', corpo, noindex: true });
  }

  // ---------- e-mails ----------
  const emailHtml = (miolo) => `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1d2433;max-width:600px">${miolo}<p style="color:#8A94A6;font-size:12px;margin-top:24px">${esc(EMPRESA.legal)} · CNPJ ${esc(EMPRESA.cnpj)} · ${esc(EMPRESA.email)}</p></div>`;
  async function emailBoasVindas(t, p) {
    const m = mensagens(p); const painel = `${BASE()}/parceiros/painel/${p.token}`;
    const pre = (s) => `<pre style="white-space:pre-wrap;font-family:Arial,sans-serif;background:#F5F3EE;padding:12px;border-radius:8px">${esc(s)}</pre>`;
    const html = emailHtml(`<p>Olá, ${esc(String(p.responsavel).split(' ')[0])}!</p><p>Bem-vindo ao programa de parceiros do Grupo Avantte. O cadastro da <b>${esc(p.empresa)}</b> está ativo.</p>
<p><b>Seu link:</b> <a href="${linkDe(p)}">${linkDe(p)}</a><br><b>Seu painel:</b> <a href="${painel}">${painel}</a> (guarde este e-mail: o link é o seu acesso)</p>
<h3>Mensagem pronta para WhatsApp</h3>${pre(m.zap)}<h3>Mensagem pronta para e-mail</h3>${pre(m.email)}
<h3>Para quem enviar primeiro</h3><p>Clientes que vendem a prazo e sofrem com atrasos, que reclamam de caixa, que demoram para responder os próprios clientes ou que cresceram e perderam o controle da operação.</p>
<h3>Regras rápidas</h3><p>Use só os textos aprovados, não prometa resultados nem descontos e não envie mensagens em massa. A comissão aparece no painel quando o cliente indicado paga.</p>
<h3>Cópia do termo aceito</h3><p>Versão ${esc(p.termo_versao)}, aceita em ${esc(p.aceite_em)} (UTC), IP ${esc(p.aceite_ip)}.</p>${pre(termoTexto(EMPRESA))}`);
    return sendEmail({ ...t, email_remetente_nome: 'Grupo Avantte' }, { to: p.email, subject: `Parceria ativa: seu link e o material do Grupo Avantte`, html, text: `Seu link: ${linkDe(p)}\nSeu painel: ${painel}\n\n${termoTexto(EMPRESA)}` });
  }

  // ---------- equipe ----------
  const ADM = () => (process.env.ADMIN_TOKEN ? crypto.createHmac('sha256', process.env.ADMIN_TOKEN).update('parceiros-admin').digest('hex') : null);
  const admOk = (req) => { const a = ADM(); const m = /(?:^|;\s*)avt_adm=([a-f0-9]{64})/.exec(String(req.headers.cookie || '')); return !!(a && m && crypto.timingSafeEqual(Buffer.from(m[1]), Buffer.from(a))); };
  function adminPage(msg = '') {
    const ps = db.prepare('SELECT * FROM parceiros ORDER BY id DESC').all();
    const inds = db.prepare('SELECT i.*, p.empresa AS parceiro, p.codigo FROM parceiro_indicacoes i JOIN parceiros p ON p.id = i.parceiro_id ORDER BY i.id DESC LIMIT 300').all();
    const coms = db.prepare("SELECT c.*, p.empresa AS parceiro, p.cnpj, i.empresa FROM parceiro_comissoes c JOIN parceiros p ON p.id = c.parceiro_id LEFT JOIN parceiro_indicacoes i ON i.id = c.indicacao_id ORDER BY c.status, c.id DESC LIMIT 300").all();
    const corpo = `${ESTILO}<div class="top"><div class="hero" style="padding-bottom:30px"><div><div class="eyebrow">Equipe Avantte</div><h1>Parceiros</h1>${msg ? `<p class="lead">${esc(msg)}</p>` : ''}</div></div></div>
<section class="sec"><h2>Comissões</h2><table class="tb"><thead><tr><th>Parceiro</th><th>Cliente</th><th>Origem</th><th>Valor</th><th>Situação</th></tr></thead><tbody>${coms.map((x) => `<tr><td>${esc(x.parceiro)}<br><small>${esc(formatarCnpj(x.cnpj))}</small></td><td>${esc(x.empresa || '')}</td><td>${esc(x.descricao)} · ${x.percentual}% de ${brl(x.base)}</td><td><b>${brl(x.valor)}</b></td><td>${x.status === 'pago' ? `Paga em ${esc(String(x.pago_em).slice(0, 10))}` : `<form method="post" action="/parceiros/admin/pagar"><input type="hidden" name="id" value="${x.id}"><button class="btn-line" type="submit">Marcar paga</button></form>`}</td></tr>`).join('') || '<tr><td colspan="5">Nenhuma comissão.</td></tr>'}</tbody></table></section>
<section class="sec"><h2>Indicações</h2><table class="tb"><thead><tr><th>Data</th><th>Parceiro</th><th>Cliente</th><th>Etapa</th><th>Lançar venda (valor recebido)</th></tr></thead><tbody>${inds.map((i) => `<tr><td>${esc(String(i.criado_em).slice(0, 10))}</td><td>${esc(i.parceiro)} (${esc(i.codigo)})</td><td>${esc(i.empresa || '')} · lead ${i.lead_id}</td><td>${esc(etapaIndicacao(i))}</td><td><form method="post" action="/parceiros/admin/venda" style="display:flex;gap:6px;flex-wrap:wrap"><input type="hidden" name="indicacao" value="${i.id}"><select name="tipo"><option value="implantacao">Implantação</option>${COMISSAO().mensalidade > 0 ? '<option value="mensalidade">Mensalidade</option>' : ''}</select><input name="base" inputmode="decimal" placeholder="R$" style="width:90px"><input name="descricao" placeholder="Produto" style="width:120px"><button class="btn-line" type="submit">Lançar</button></form></td></tr>`).join('') || '<tr><td colspan="5">Nenhuma indicação.</td></tr>'}</tbody></table></section>
<section class="sec"><h2>Parceiros (${ps.length})</h2><table class="tb"><thead><tr><th>Empresa</th><th>Segmento</th><th>CNPJ</th><th>Responsável</th><th>Código</th><th>Situação</th></tr></thead><tbody>${ps.map((p) => `<tr><td>${esc(p.empresa)}<br><small>${esc(p.razao_social || '')}</small></td><td>${esc(segmentoNome(p.segmento))}</td><td>${esc(formatarCnpj(p.cnpj))}</td><td>${esc(p.responsavel)}<br><small>${esc(p.email)} · ${esc(p.whatsapp)}</small></td><td><a href="/parceiros/painel/${p.token}">${esc(p.codigo)}</a></td><td>${esc(p.status)} <form method="post" action="/parceiros/admin/status"><input type="hidden" name="id" value="${p.id}"><input type="hidden" name="status" value="${p.status === 'ativo' ? 'encerrado' : 'ativo'}"><button class="btn-line" type="submit">${p.status === 'ativo' ? 'Encerrar' : 'Reativar'}</button></form></td></tr>`).join('') || '<tr><td colspan="6">Nenhum parceiro.</td></tr>'}</tbody></table></section>`;
    return pagina({ rota: '/parceiros/admin', titulo: 'Parceiros (equipe) | Grupo Avantte', descricao: 'Área da equipe.', corpo, noindex: true });
  }
  const loginPage = (erro = '') => pagina({ rota: '/parceiros/admin', titulo: 'Equipe | Grupo Avantte', descricao: 'Área da equipe.', noindex: true,
    corpo: `<div class="top"><div class="hero"><div><h1>Área da equipe</h1>${erro ? `<p class="lead">${esc(erro)}</p>` : ''}</div><form class="form" method="post" action="/parceiros/admin/entrar"><label>Chave de administração<input name="chave" type="password" required autocomplete="current-password"></label><button class="btn" type="submit">Entrar</button></form></div></div>` });

  const limites = new Map();
  const limitar = (ip) => { const agora = Date.now(); const l = (limites.get(ip) || []).filter((t) => agora - t < 3600e3); l.push(agora); limites.set(ip, l); return l.length > 5; };

  return (r) => {
    const html = (fn, cache = 'public, max-age=600') => (req, res) => res.type('html').set('cache-control', cache).send(fn(req));
    const urlenc = express.urlencoded({ extended: false });
    r.get('/parceiros', html(hub));
    r.get('/parceiros/termo', html(termoPage));
    r.get('/parceiros/cadastro', html((req) => cadastroPage(String(req.query.segmento || '')), 'no-store'));
    r.post('/parceiros/cadastro', express.json({ limit: '10kb' }), async (req, res) => {
      try {
        const b = req.body || {};
        if (b._hp) return res.json({ painel: '/parceiros' });
        if (limitar(String(req.get('x-forwarded-for') || req.ip).split(',')[0])) return res.status(429).json({ erro: 'Muitos cadastros seguidos. Tente mais tarde.' });
        const d = Object.fromEntries(['segmento', 'cnpj', 'empresa', 'responsavel', 'cargo', 'email', 'whatsapp', 'cidade'].map((k) => [k, String(b[k] || '').trim().slice(0, 160)]));
        if (!SEGMENTOS.some((s) => s.id === d.segmento)) return res.status(400).json({ erro: 'Escolha o segmento.' });
        if (!cnpjValido(d.cnpj)) return res.status(400).json({ erro: 'Confira o CNPJ.' });
        if (!d.empresa || !d.responsavel) return res.status(400).json({ erro: 'Preencha o nome da empresa e do responsável.' });
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return res.status(400).json({ erro: 'Confira o e-mail.' });
        if (soDigitos(d.whatsapp).length < 10) return res.status(400).json({ erro: 'Confira o WhatsApp com DDD.' });
        if (b.aceite !== 'sim') return res.status(400).json({ erro: 'Para continuar, aceite o termo de parceria.' });
        const ja = db.prepare('SELECT * FROM parceiros WHERE cnpj = ?').get(soDigitos(d.cnpj));
        if (ja) return res.status(409).json({ erro: `Este CNPJ já é parceiro. O acesso ao painel foi enviado para o e-mail cadastrado; se não encontrar, escreva para ${EMPRESA.email}.` });
        const rf = await consultarCnpj(d.cnpj);
        if (rf && rf.existe === false) return res.status(400).json({ erro: 'CNPJ não encontrado na Receita Federal.' });
        if (rf && rf.existe && !rf.ativa) return res.status(400).json({ erro: 'O CNPJ informado não está ativo na Receita Federal.' });
        d.razao_social = rf?.razao_social || null;
        const ipReal = String(req.get('x-forwarded-for') || req.ip || '').split(',')[0].trim();
        const p = criarParceiro(d, { ip: ipReal, ua: req.get('user-agent'), termoTexto: termoTexto(EMPRESA) });
        res.json({ painel: `/parceiros/painel/${p.token}` });
        const t = avantte();
        if (t) {
          emailBoasVindas(t, p).catch((e) => console.error('[parceiros] e-mail', e.message));
          const aviso = `Novo parceiro: ${p.empresa} (${segmentoNome(p.segmento)}), ${p.responsavel}, ${p.whatsapp}. Código ${p.codigo}.`;
          if (t.telefone_responsavel) avisarEquipe(t, t.telefone_responsavel, aviso).catch(() => {});
          if (t.form_aviso_email) sendEmail(t, { to: t.form_aviso_email, subject: `Novo parceiro: ${p.empresa}`, html: `<p>${esc(aviso)}</p><p>CNPJ ${esc(formatarCnpj(p.cnpj))}${p.razao_social ? ` · ${esc(p.razao_social)}` : ''} · ${esc(p.email)}</p><p><a href="${BASE()}/parceiros/admin">Ver parceiros</a></p>`, text: aviso }).catch(() => {});
        }
      } catch (e) { console.error('[parceiros] cadastro', e); res.status(500).json({ erro: 'Não conseguimos concluir agora. Tente de novo em instantes.' }); }
    });
    r.get('/parceiros/painel/:token', (req, res) => {
      const p = parceiroPorToken(req.params.token);
      if (!p) return res.status(404).type('html').send(h.naoEncontrada());
      res.type('html').set('cache-control', 'no-store').set('x-robots-tag', 'noindex').send(painelPage(p, req.query.novo === '1'));
    });
    // Equipe
    r.get('/parceiros/admin', (req, res) => res.type('html').set('cache-control', 'no-store').send(admOk(req) ? adminPage() : loginPage()));
    r.post('/parceiros/admin/entrar', urlenc, (req, res) => {
      const k = String(req.body?.chave || ''); const t = process.env.ADMIN_TOKEN || '';
      if (!t || limitar(`adm:${req.ip}`) || k.length !== t.length || !crypto.timingSafeEqual(Buffer.from(k), Buffer.from(t))) return res.status(401).type('html').send(loginPage('Chave incorreta.'));
      res.set('set-cookie', `avt_adm=${ADM()}; Path=/parceiros; HttpOnly; Secure; SameSite=Strict; Max-Age=43200`).redirect(303, '/parceiros/admin');
    });
    const adm = (fn) => (req, res) => { if (!admOk(req)) return res.status(401).type('html').send(loginPage()); try { const msg = fn(req.body || {}); res.type('html').set('cache-control', 'no-store').send(adminPage(msg)); } catch (e) { res.status(400).type('html').send(adminPage(e.message)); } };
    r.post('/parceiros/admin/venda', urlenc, adm((b) => { const c = registrarVenda({ indicacaoId: Number(b.indicacao), tipo: b.tipo, base: Number(String(b.base || '').replace(/\./g, '').replace(',', '.')), descricao: b.descricao }); return `Comissão lançada: ${brl(c.valor)}.`; }));
    r.post('/parceiros/admin/pagar', urlenc, adm((b) => { db.prepare("UPDATE parceiro_comissoes SET status = 'pago', pago_em = datetime('now') WHERE id = ?").run(Number(b.id)); return 'Comissão marcada como paga.'; }));
    r.post('/parceiros/admin/status', urlenc, adm((b) => { const st = b.status === 'ativo' ? 'ativo' : 'encerrado'; db.prepare('UPDATE parceiros SET status = ? WHERE id = ?').run(st, Number(b.id)); return `Parceiro ${st === 'ativo' ? 'reativado' : 'encerrado'}.`; }));
    // Segmentos (depois das rotas fixas acima)
    for (const s of SEGMENTOS.filter((x) => x.id !== 'outros')) r.get(`/parceiros/${s.id}`, html(() => segmentoPage(s)));
    // Link do parceiro: guarda o código por 90 dias e leva ao diagnóstico.
    r.get('/p/:codigo', (req, res) => {
      const c = limparCodigo(req.params.codigo);
      const p = parceiroPorCodigo(c);
      if (p) res.set('set-cookie', `avt_parc=${c}; Path=/; Max-Age=${JANELA_DIAS * 86400}; SameSite=Lax; Secure`);
      res.redirect(302, c ? `/diagnostico?utm_source=${c}&utm_medium=parceiro&utm_campaign=${p ? p.segmento : 'parceiro'}` : '/diagnostico');
    });
  };
}

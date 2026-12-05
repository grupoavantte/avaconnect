// Pixel da Meta (conjunto de dados "AVA Connect - Site avaconnect.com.br") nas páginas públicas.
// Mede visitas (PageView), interesse no produto (ViewContent), cliques no WhatsApp (Contact)
// e pedidos/cadastros (Lead), para os anúncios otimizarem por clientes e não só por cliques.
// META_PIXEL_ID="" desliga o pixel.

const PADRAO = '2681021395698124';

export const pixelId = () => String(process.env.META_PIXEL_ID ?? PADRAO).replace(/\D/g, '');

/** Trecho para o <head>. `produto` (opcional) gera um ViewContent com o nome do produto. */
export function pixelHead(produto = '', idFixo = '') {
  const id = idFixo || pixelId();
  if (!id) return '';
  const vc = produto ? `fbq('track','ViewContent',{content_name:${JSON.stringify(produto)},content_category:'AVA Connect'});` : '';
  return `<!-- Meta Pixel -->
<script>
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init','${id}');fbq('track','PageView');${vc}
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a');if(!a)return;
if(/wa\\.me|whatsapp\\.com/.test(a.href||''))fbq('track','Contact',{content_name:${JSON.stringify(produto || 'AVA Connect')}});});
</script>
<noscript><img height="1" width="1" style="display:none" alt="" src="https://www.facebook.com/tr?id=${id}&ev=PageView&noscript=1"></noscript>
<!-- /Meta Pixel -->`;
}

/** Insere o pixel antes do </head>. */
export const comPixel = (html, produto = '') => {
  const tag = pixelHead(produto);
  return tag ? html.replace('</head>', `${tag}\n</head>`) : html;
};

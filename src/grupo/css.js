// Estilos do site do Grupo Avantte (servidos em /g/site.css com cache).
export const CSS = `
*{box-sizing:border-box}
body{margin:0;font-family:Inter,system-ui,-apple-system,sans-serif;color:#0E1B2E;background:#F5F3EE;line-height:1.55;-webkit-font-smoothing:antialiased}
a{color:#077468}a:hover{color:#0E1B2E}
img{max-width:100%}
h1,h2,h3{font-family:Sora,Inter,sans-serif;letter-spacing:-.02em;line-height:1.12;margin:0}
.w{max-width:1200px;margin:0 auto;padding:0 24px}
.top{background:#0E1B2E;color:#fff}
.nav{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px;padding:18px 24px;max-width:1200px;margin:0 auto}
.logo{display:flex;align-items:center;gap:10px;color:#fff;text-decoration:none;font-family:Sora,sans-serif;font-weight:700;font-size:22px}
.links{display:flex;flex-wrap:wrap;align-items:center;gap:22px;font-size:15px;font-weight:500}
.links a{color:#C9D2E0;text-decoration:none}.links a:hover{color:#fff}
.btn{display:inline-block;background:#12D8C4;color:#0E1B2E!important;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:12px;border:0;font-size:16px;cursor:pointer;font-family:inherit}
.btn:hover{background:#3BE3D2}
.btn-line{display:inline-block;border:1.5px solid #3A4B66;color:#fff!important;text-decoration:none;font-weight:600;padding:13px 22px;border-radius:12px}
.btn-navy{background:#0E1B2E;color:#fff!important}.btn-navy:hover{background:#1D2F4A}
.hero{display:flex;flex-wrap:wrap;gap:48px;align-items:center;padding:48px 24px 80px;max-width:1200px;margin:0 auto}
.hero>div{flex:1 1 440px;min-width:0}
.eyebrow{font-size:13px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#077468;margin-bottom:12px}
.top .eyebrow{color:#12D8C4}
.hero h1{font-size:clamp(34px,5vw,58px);font-weight:800}
.hero h1 em{font-style:normal;color:#12D8C4}
.lead{font-size:19px;color:#C9D2E0;margin:20px 0 28px;max-width:600px}
.ctas{display:flex;flex-wrap:wrap;gap:12px}
.note{font-size:14px;color:#93A0B8;margin-top:14px}
.strip{border-top:1px solid #22344F}.strip p{max-width:1200px;margin:0 auto;padding:16px 24px;font-size:14px;color:#93A0B8}
.sec{max-width:1200px;margin:0 auto;padding:72px 24px 0}
.sec h2{font-size:clamp(28px,3.4vw,42px);font-weight:800;max-width:780px;margin-bottom:28px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px}
.card{background:#fff;border-radius:20px;padding:28px}
.card h3{font-size:21px;margin-bottom:8px}
.card p{margin:0;color:#46546B}
.dark{background:#0E1B2E;color:#fff}.dark p{color:#C9D2E0}
.num{font-family:Sora,sans-serif;font-weight:800;font-size:40px;color:#12D8C4;line-height:1;margin-bottom:12px}
.dor{display:flex;gap:12px;align-items:flex-start;background:#fff;border-radius:16px;padding:20px;font-weight:600}
.dor svg{flex:none;margin-top:3px}
.prod{display:flex;gap:14px;align-items:center;background:#fff;border-radius:16px;padding:18px;text-decoration:none;color:#0E1B2E}
.prod:hover{outline:2px solid #12D8C4}
.prod b{font-family:Sora,sans-serif;font-size:18px;display:block}.prod span{font-size:14px;color:#5A6578}
.split{display:flex;flex-wrap:wrap;gap:20px}.split>*{flex:1 1 440px;min-width:0}
.big{border-radius:28px;padding:40px;text-decoration:none;display:flex;flex-direction:column;gap:14px}
.big h3{font-size:28px}
details{background:#fff;border-radius:14px;padding:18px 22px;margin-bottom:10px}
summary{cursor:pointer;font-weight:700;font-size:17px}
details p{margin:10px 0 0;color:#46546B}
.form{background:#fff;color:#0E1B2E;border-radius:22px;padding:28px;display:flex;flex-direction:column;gap:12px;box-shadow:0 18px 40px rgba(14,27,46,.18)}
.form h2,.form h3{font-size:22px;margin:0}
.form label{font-size:14px;font-weight:600;display:flex;flex-direction:column;gap:6px}
.form input,.form select,.form textarea{font:inherit;font-size:16px;font-weight:400;padding:12px 14px;border:1px solid #D9D4C8;border-radius:10px;background:#FBFAF7;color:#0E1B2E;width:100%}
.form textarea{min-height:84px;resize:vertical}
.form .ok{display:flex;gap:10px;align-items:flex-start;font-weight:400;font-size:13px;color:#46546B;flex-direction:row}
.form .ok input{width:auto;margin-top:3px}
.form .msg{font-size:14px;min-height:20px}.form .msg.erro{color:#B3261E}
.hp{position:absolute;left:-9999px}
.crumbs{font-size:14px;color:#93A0B8;padding:20px 24px 0;max-width:1200px;margin:0 auto}
.crumbs a{color:#C9D2E0}
.tags{display:flex;flex-wrap:wrap;gap:8px}
.tags a{background:#fff;border:1px solid #E2DED4;border-radius:999px;padding:8px 14px;font-size:14px;font-weight:600;text-decoration:none;color:#0E1B2E}
.tags a:hover{border-color:#12D8C4}
.cta{background:#0E1B2E;color:#fff;border-radius:28px;padding:48px;margin:72px auto 0;max-width:1152px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:24px}
.cta h2{font-size:clamp(26px,3vw,38px);max-width:680px}
footer{background:#0E1B2E;color:#93A0B8;margin-top:88px;font-size:14px}
.fcols{max-width:1200px;margin:0 auto;padding:56px 24px 24px;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:28px}
.fcols h4{color:#fff;font-family:Sora,sans-serif;font-size:15px;margin:0 0 10px}
.fcols a{color:#C9D2E0;text-decoration:none;display:block;padding:3px 0}.fcols a:hover{color:#12D8C4}
.legal{max-width:1200px;margin:0 auto;padding:20px 24px 40px;border-top:1px solid #22344F;display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.chips a{color:#fff;border:1.5px solid #12D8C4;border-radius:999px;padding:9px 14px;font-size:14px;font-weight:600;text-decoration:none}
.chips a:hover{background:#12D8C4;color:#0E1B2E}
.chat{background:#16263D;border:1px solid #2A3B57;border-radius:22px;padding:22px;max-width:470px}
.bubble{background:#22344F;border-radius:4px 16px 16px 16px;padding:12px 14px;font-size:15px}
.foto{margin:0;border-radius:24px;overflow:hidden;background:#E6ECF2;aspect-ratio:1376/768}.foto img{display:block;width:100%;height:100%;object-fit:cover}.foto-band{max-width:1200px;margin:-48px auto 0;padding:0 24px;position:relative}.foto-band .foto{box-shadow:0 24px 60px rgba(14,27,46,.18);aspect-ratio:21/9}.foto-band.solta{margin-top:40px}.foto-card{border-radius:18px;margin:-12px -12px 6px}.foto-hero{flex:1 1 440px;min-width:0}@media (max-width:640px){.foto-band{margin-top:-32px;padding:0 16px}.foto-band.solta{margin-top:24px}.foto-band .foto{aspect-ratio:16/10}.foto,.foto-band .foto{border-radius:16px}.foto-card{margin:-8px -8px 4px}}
.selo{display:inline-flex;gap:10px;align-items:center;background:rgba(18,216,196,.12);border:1.5px solid #12D8C4;color:#fff;border-radius:999px;padding:10px 16px;font-weight:700;font-size:15px;margin:0 0 24px}.selo svg{stroke:#12D8C4;flex:none}.selo-claro{background:#E6F7F4;border-color:#0A8F82;color:#0E1B2E;margin:4px 0 0;font-size:14px}.selo-claro svg{stroke:#0A8F82}.frentes{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px}.frente{background:#fff;border-radius:24px;padding:16px 16px 24px;display:flex;flex-direction:column;gap:10px}.frente .foto-card{margin:0 0 8px;border-radius:16px}.frente h3{font-size:26px;font-weight:800;padding:0 8px}.frente>p{margin:0;color:#46546B;padding:0 8px}.frente .selo-claro{margin:4px 8px 0;align-self:flex-start}.frente-links{display:flex;flex-direction:column;gap:8px;margin-top:8px;padding:0 8px}.frente-links a{display:flex;justify-content:space-between;gap:12px;background:#0E1B2E;color:#fff;text-decoration:none;border-radius:14px;padding:14px 16px;font-weight:700}.frente-links a:hover{background:#0A8F82}.ciclo{display:flex;flex-wrap:wrap;align-items:stretch;gap:10px}.ciclo div{flex:1 1 180px;background:#fff;border-radius:18px;padding:20px;border:1.5px solid #E2DED4}.ciclo div:nth-of-type(3),.ciclo div:nth-of-type(4){border-color:#0A8F82;background:#E6F7F4}.ciclo b{display:block;font-size:19px}.ciclo span{color:#46546B;font-size:15px}.ciclo i{font-style:normal;align-self:center;font-size:22px;color:#0A8F82}.ciclo-base{background:#0E1B2E;color:#fff;border-radius:18px;padding:16px 20px;margin:12px 0 0;font-weight:600}.calc{background:#fff;border-radius:24px;padding:28px;display:flex;flex-direction:column;gap:14px;border:1.5px solid #E2DED4}.calc h3{font-size:21px}.calc label{display:flex;flex-direction:column;gap:6px;font-weight:600;font-size:14px}.calc input{font:inherit;font-size:17px;padding:12px 14px;border:1.5px solid #D9D4C7;border-radius:12px}.calc input:focus{outline:2px solid #12D8C4;border-color:#12D8C4}.calc-out{background:#E6F7F4;border-radius:14px;padding:16px;margin:4px 0;font-size:17px;color:#0E1B2E}.calc .btn{text-align:center}.inclui{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px}.inclui div{display:flex;gap:12px;align-items:flex-start;background:#fff;border-radius:16px;padding:18px 20px;font-weight:600}.inclui svg{flex:none;margin-top:3px}.card-cta b{display:block;margin-top:14px;color:#077468}@media (max-width:640px){.ciclo i{transform:rotate(90deg);width:100%;text-align:center}.ciclo div{flex-basis:100%}.selo{font-size:14px}}
@media (max-width:640px){.nav{padding:14px 16px}.links{width:100%;flex-wrap:nowrap;overflow-x:auto;gap:16px;font-size:14px;padding-bottom:4px}.links a{white-space:nowrap}.links .btn{padding:10px 14px;font-size:14px}.hero{padding-top:24px}.cta{padding:32px;margin:56px 16px 0}.big{padding:28px}}
.sv-ico{display:block;margin-bottom:14px;flex:none}.sv-ico-hero{margin-bottom:18px;border-radius:15px;box-shadow:0 0 0 1.5px rgba(18,216,196,.55)}
/* Versão compacta (nov/2026): menos rolagem, mais informação por tela. */
body{font-size:15.5px;line-height:1.5}
.nav{padding:12px 24px}.logo{font-size:20px}.links{gap:18px;font-size:14.5px}
.btn{padding:11px 18px;font-size:15px;border-radius:10px}.btn-line{padding:10px 18px;border-radius:10px;font-size:15px}
.hero{gap:36px;padding:28px 24px 44px}.hero>div{flex:1 1 420px}
.hero h1{font-size:clamp(28px,3.6vw,42px)}
.lead{font-size:17px;margin:14px 0 20px}
.eyebrow{font-size:12px;margin-bottom:8px}
.sec{padding:44px 24px 0}
.sec h2{font-size:clamp(22px,2.4vw,30px);margin-bottom:16px}
.grid{gap:12px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}
.card{padding:18px 20px;border-radius:16px}.card h3{font-size:17px;margin-bottom:4px}.card p{font-size:14.5px}
.num{font-size:26px;margin-bottom:6px}
.dor{padding:12px 14px;font-size:14.5px;border-radius:12px}
.prod{padding:14px;border-radius:14px}.prod b{font-size:16px}.prod span{font-size:13.5px}
.big{padding:24px;border-radius:20px;gap:8px}.big h3{font-size:21px}
details{padding:12px 16px;margin-bottom:8px;border-radius:12px}summary{font-size:15.5px}details p{font-size:14.5px}
.form{padding:20px;gap:8px;border-radius:18px;box-shadow:0 10px 28px rgba(14,27,46,.14)}.form h3{font-size:18px}
.form label{font-size:13px;gap:4px}.form input,.form select,.form textarea{font-size:15px;padding:9px 12px}.form textarea{min-height:52px}
.form .ok{font-size:12px}
.cta{padding:24px 32px;margin:44px auto 0;border-radius:20px}.cta h2{font-size:clamp(20px,2.2vw,26px)}
footer{margin-top:56px;font-size:13px}.fcols{padding:36px 24px 16px;gap:20px}.legal{padding:16px 24px 28px}
.chat{padding:16px;max-width:420px}.bubble{font-size:14px}.chips a{padding:7px 12px;font-size:13px}
.strip p{padding:10px 24px;font-size:13px}
.foto-hero{flex:0 1 440px}.foto-hero.foto{aspect-ratio:16/10}
.foto-band .foto{aspect-ratio:4/1}
.selo{padding:7px 14px;font-size:13.5px;margin:0 0 16px}
.frentes{gap:12px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}.frente{padding:12px 12px 16px;border-radius:18px;gap:6px}.frente .foto-card{aspect-ratio:16/7;margin:0 0 4px}
.frente h3{font-size:19px}.frente>p{font-size:14.5px}.frente-links a{padding:10px 12px;font-size:14px;border-radius:10px}
.ciclo div{padding:12px 14px;flex-basis:150px;border-radius:14px}.ciclo b{font-size:16px}.ciclo span{font-size:13.5px}.ciclo-base{padding:10px 16px;font-size:14px;border-radius:14px}
.calc{padding:20px;gap:10px;border-radius:18px}.calc h3{font-size:18px}.calc input{font-size:15px;padding:9px 12px}.calc-out{font-size:15px;padding:12px}
.inclui{gap:8px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}.inclui div{padding:11px 14px;font-size:14.5px;border-radius:12px}
.sv-ico{margin-bottom:8px}.sv-ico-hero{margin-bottom:12px}
.duo{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;align-items:start}
@media (max-width:640px){.hero{padding:16px 16px 32px;gap:20px}.sec{padding:32px 16px 0}.foto-band .foto{aspect-ratio:16/9}.cta{margin:32px 16px 0;padding:20px}}
/* Ajuste 2 (nov/2026): ainda mais enxuto. */
body{font-size:15px}
.hero{padding:22px 24px 36px;gap:32px}
.hero h1{font-size:clamp(26px,3vw,36px)}
.lead{font-size:16px;margin:12px 0 18px;max-width:560px}
.sec{padding:36px 24px 0}
.sec h2{font-size:clamp(20px,2vw,26px);margin-bottom:14px}
.btn{padding:10px 16px;font-size:14.5px}.btn-line{padding:9px 16px;font-size:14.5px}
.foto-hero{flex:0 1 380px;max-width:380px}
.frente .foto-card{aspect-ratio:16/6}
.form{padding:18px;gap:6px;max-width:440px;width:100%;justify-self:end}.form h3{font-size:17px}
.form input,.form select,.form textarea{padding:8px 11px;font-size:14.5px;border-radius:8px}.form textarea{min-height:44px}
.calc{padding:18px;gap:8px}.calc input{padding:8px 11px;font-size:14.5px}
.card{padding:16px 18px}.card h3{font-size:16px}.card p{font-size:14px}.num{font-size:22px}
.dor{font-size:14px;padding:11px 13px}.inclui div{font-size:14px;padding:9px 13px}
details{padding:10px 14px}summary{font-size:14.5px}
.sv-ico-hero{width:40px;height:40px}
.cta{padding:20px 28px;margin-top:36px}.cta h2{font-size:clamp(18px,1.8vw,22px)}
.chat{max-width:380px}
.big{padding:20px}.big h3{font-size:19px}
/* Ajuste 3: fotos sem sobrepor o formulário e sem cortar rostos. */
.foto-band,.foto-band.solta{margin:28px auto 0}
.foto-band .foto{aspect-ratio:3/1;box-shadow:none}
.foto img{object-position:50% 30%}
.frente .foto-card{aspect-ratio:16/8}
.foto-card img{object-position:50% 25%}
@media (max-width:640px){.foto-band,.foto-band.solta{margin-top:20px}.foto-band .foto{aspect-ratio:16/9}}
body.qz-on #ava-chat{display:none!important}
@media (max-width:640px){.links .btn{order:-1;margin-right:4px}.links{scrollbar-width:none}.links::-webkit-scrollbar{display:none}}
@media (max-width:640px){footer .fold h4{cursor:pointer;display:flex;justify-content:space-between;align-items:center;margin:0;padding:12px 0;border-top:1px solid rgba(255,255,255,.08)}footer .fold h4:after{content:'+';font-size:18px;color:#12D8C4}footer .fold.aberto h4:after{content:'−'}footer .fold a{display:none}footer .fold.aberto a{display:block}footer .fold.aberto{padding-bottom:8px}}
`;

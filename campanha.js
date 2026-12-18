/* Aba "Campanha" do Painel de PCM: a tela, a janela que abre cada número e a atualização das planilhas.
   As contas ficam em campanha-calculo.js. Do index.html, usa a senha e a criptografia (SENHA, SAL_PUBLICADO, abrirCifrado,
   decifrar, cifrar, pedirSenhaExportar), o leitor de planilhas (carregarLeitor), o banco do navegador (lerPCMCru, gravarPCM,
   apagarPCM) e o estilo. Texto de planilha entra sempre como texto (append), nunca como HTML. */
(function () {
  "use strict";
  const K = window.CAMPANHA_CALCULO;
  if (!K) return;
  const ARQUIVO = "campanha.json", GUARDA_BASES = "campanha-bases", GUARDA_RESULTADO = "campanha-resultado";
  let aberta = location.hash === "#campanha", painel = null;
  let R = null, daqui = false, erro = "", carregado = null;   // R: o resultado na tela; daqui: calculado neste navegador e ainda não publicado

  /* ───────── Estilo ───────── (aqui porque a página só aceita estilo embutido) */
  const CSS = `
  .na-campanha #filtro-area, .na-campanha #periodos, .na-campanha .dev-btn, .na-campanha .rodape .so-painel { display: none; }
  .camp-atualizar { display: none; }
  .na-campanha .camp-atualizar { display: inline-flex; align-items: center; gap: .45rem; }
  .camp { flex: none; display: flex; flex-direction: column; gap: 12px; padding-bottom: 4px; }
  .camp-cartao { background: var(--vidro); border: 1px solid var(--hairline); border-radius: var(--r); padding: 13px 16px 14px; min-width: 0; }
  .camp-rot { margin: 0; font-size: .78rem; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--tinta-2); }
  .camp-apoio { margin: 0; font-size: .82rem; color: var(--tinta-2); }
  .camp-bases { display: flex; flex-wrap: wrap; gap: 4px 18px; margin: 8px 0 0; padding: 0; list-style: none; font-size: .8rem; color: var(--tinta-3); }
  .camp-bases b { color: var(--tinta-2); font-weight: 600; }
  .camp-avisos { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 6px; }
  .camp-avisos li { display: grid; grid-template-columns: 18px minmax(0, 1fr); gap: 8px; font-size: .82rem; line-height: 1.4; color: var(--tinta-2); }
  .camp-avisos b { color: var(--tinta); }
  .camp-avisos li > svg { margin-top: .1em; color: var(--go2); }
  /* O quadro: cores, medidas e textos da aba PAINEL da planilha (18/12/2026). --lin é a altura da linha: o quadro inteiro cabe em tela cheia; em janela menor ele rola e a linha do gestor fica à vista */
  .na-campanha { --q-fundo: #ffffff; --q-borda: #262626; --q-dep: #d9d9d9; --q-vao: #f2f2f2; --q-tinta: #000000; --q-num: #0d1b2a;
    --q-dentro: #d5e8d4; --q-dentro-t: #2d5016; --q-fora: #f2dcdb; --q-fora-t: #6b1a1a; --q-nota: #595959; }
  [data-theme="dark"] .na-campanha { --q-fundo: #2a2e35; --q-borda: #565c67; --q-dep: #3b404a; --q-vao: #23262c; --q-tinta: #f1f1ef; --q-num: #f1f1ef;
    --q-dentro: #1f3b26; --q-dentro-t: #b4e0b0; --q-fora: #47211f; --q-fora-t: #f4c1bd; --q-nota: #9fa09c; }
  .camp-quadro { --lin: clamp(20px, calc((100dvh - 141px) / 34), 36px); width: 100%; max-width: 1560px; margin: 0 auto; color: var(--q-tinta);
    font: calc(var(--lin) * .62)/1.15 Calibri, "Segoe UI", system-ui, sans-serif; }
  .camp-faixa { position: relative; display: grid; place-items: center; height: calc(var(--lin) * 2.6); background: #262626; color: #fff; border: 1px solid var(--q-borda); }
  .camp-faixa img { position: absolute; left: 6px; top: 5px; height: calc(100% - 10px); }
  .camp-faixa h2 { margin: 0; display: flex; align-items: center; gap: .7em; font-size: 1.42em; font-weight: 700; }
  .camp-fio { height: 6px; background: #c4bd97; border: 1px solid var(--q-borda); border-top: 0; margin-bottom: 8px; }
  .camp-painel { width: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0; }
  .camp-painel :is(th, td) { height: var(--lin); padding: 1px 8px; border: solid var(--q-borda); border-width: 0 1px 1px 0; text-align: center; vertical-align: middle; font-weight: 700; color: var(--q-num); background: var(--q-fundo); }
  .camp-painel tr > :first-child, .camp-painel .dep { border-left-width: 1px; }
  .camp-painel tbody tr:not(:first-child) > .ind { border-left-width: 0; }
  .camp-painel thead th, .camp-painel thead .dep { position: sticky; top: 0; z-index: 2; background: #262626; color: #fff; border-color: var(--q-borda); text-transform: uppercase; }
  .camp-painel .vao td { height: 6px; padding: 0; background: var(--q-vao); }
  .camp-painel .vao--fim td { height: 8px; background: none; border-width: 0; }
  .camp-painel tbody .dep { background: var(--q-dep); color: var(--q-tinta); font-size: 1.08em; }
  .camp-painel td.ind { text-align: left; font-weight: 400; color: var(--q-tinta); padding: 0; }
  .camp-ver { width: 100%; height: 100%; min-height: calc(var(--lin) - 2px); display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 1px 8px; font: inherit; color: inherit; text-align: left; background: none; border: 0; cursor: pointer; }
  .camp-ver svg { flex: none; opacity: .35; }
  .camp-painel .lin { cursor: pointer; }
  .camp-painel .lin:hover > td { box-shadow: inset 0 0 0 99px color-mix(in srgb, var(--q-tinta) 7%, transparent); }
  .camp-painel .lin:hover svg { opacity: 1; }
  .camp-ver:focus-visible, .camp-janela :is(button, input):focus-visible { outline: 2px solid var(--maroni); outline-offset: -2px; }
  .camp-painel tbody td.real { position: relative; }
  .camp-painel td.real svg { position: absolute; right: 8px; top: calc(50% - 7px); color: #b98900; }
  [data-theme="dark"] .camp-painel td.real svg { color: var(--go2); }
  .camp-painel td.sit { text-transform: uppercase; white-space: nowrap; }
  [data-s="dentro"]:is(.sit, .camp-chip) { background: var(--q-dentro) !important; color: var(--q-dentro-t) !important; }
  [data-s="fora"]:is(.sit, .camp-chip) { background: var(--q-fora) !important; color: var(--q-fora-t) !important; }
  .camp-painel tfoot :is(th, td) { position: sticky; bottom: 0; z-index: 1; height: calc(var(--lin) * 1.3); border-top-width: 1px; }
  .camp-painel tfoot :is(th, td.meta) { background: #0d1b2a; color: #fff; }
  .camp-painel tfoot :is(td.meta, td.real) { font-size: 1.42em; }
  .camp-painel .faixa-dep, .camp-so-cel { display: none; }
  .camp-nota { margin: 6px 0 0; text-align: center; font-size: .92em; font-style: italic; color: var(--q-nota); }
  .camp-quadro + .camp-cartao { width: 100%; max-width: 1560px; margin: 0 auto; }
  .camp-chip { display: inline-block; padding: .28rem .8rem; border-radius: 4px; font-size: .78rem; font-weight: 700; text-transform: uppercase; white-space: nowrap; background: var(--sutil); color: var(--tinta-2); }
  .camp-sit { width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; background: var(--c); color: #fff; }
  .camp-sit[data-s="dentro"] { --c: #1b8a3f; }
  .camp-sit[data-s="aguardando"] { --c: #747780; }
  .camp-parcial { margin-left: 8px; display: inline-flex; align-items: center; gap: 5px; font: inherit; font-size: .7rem; font-weight: 700; padding: .05rem .5rem; border-radius: 999px; border: 1px solid var(--go2); background: none; color: var(--tinta-2); cursor: pointer; vertical-align: 1px; }
  .camp-parcial svg { color: var(--go2); }
  @media (max-width: 700px) {   /* celular: o departamento vira uma faixa acima das suas linhas */
    .camp-painel { table-layout: auto; }
    .camp-painel .dep, .camp-painel .vao, .camp-painel tfoot td.meta { display: none; }
    .camp-painel .faixa-dep { display: table-row; }
    .camp-painel .faixa-dep th { background: var(--q-dep); color: var(--q-tinta); border-left-width: 1px; }
    .camp-painel tr > .ind { border-left-width: 1px !important; }
    .camp-painel :is(th, td) { padding: 3px 5px; }
    .camp-painel td.sit { white-space: normal; font-size: .82em; }
    .camp-painel td.real svg { position: static; margin: 0 0 -2px 4px; }
    .camp-so-cel { display: inline; }
    .camp-faixa { place-items: center end; padding-right: 10px; }
    .camp-faixa h2 { font-size: 1.05em; }
    .camp-faixa h2 svg { display: none; }
  }
  .na-campanha .cab__icone { font-size: 1.6rem; }
  .na-campanha .topo { margin-bottom: 0; }
  .camp-titulo { flex: 1 1 0; min-width: 0; }
  .camp-titulo h1 { font-size: 1.3rem; line-height: 1.15; }
  .camp-titulo p { font-size: .8rem; line-height: 1.5; }
  .camp-previa { margin-left: 8px; font-size: .7rem; font-weight: 700; padding: .05rem .5rem; border-radius: 999px; border: 1px dashed var(--go2); color: var(--tinta-2); white-space: nowrap; }
  .camp-vazio { margin: auto; max-width: 520px; text-align: center; display: grid; gap: 14px; justify-items: center; color: var(--tinta-2); }
  .camp-vazio p { margin: 0; line-height: 1.5; }
  /* janelas */
  .camp-janela { background: var(--superficie); border: 1px solid var(--hairline); border-radius: 14px; box-shadow: var(--sombra); overflow: hidden;
    outline: none; width: min(1240px, 96vw); height: min(900px, 94vh); display: flex; flex-direction: column; color: var(--tinta); }
  .camp-janela__cab { display: flex; align-items: center; gap: 14px; padding: 14px 20px 12px; border-bottom: 1px solid var(--hairline); background: var(--grad-cab); }
  .camp-janela__cab h2 { margin: 0; font-size: 1.15rem; line-height: 1.25; }
  .camp-janela__cab h2 small { display: block; font-size: .78rem; font-weight: 600; color: var(--tinta-3); }
  .camp-janela__cab .fechar { margin-left: auto; flex: none; width: 34px; height: 34px; border-radius: 50%; border: 1px solid var(--hairline); background: none; color: var(--tinta-2); cursor: pointer; display: grid; place-items: center; }
  .camp-janela__corpo { flex: 1; min-height: 0; overflow: auto; padding: 14px 20px 18px; display: flex; flex-direction: column; gap: 12px; }
  .camp-janela__pe { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 10px; padding: 12px 20px; border-top: 1px solid var(--hairline); }
  .camp-janela__pe .camp-estado { margin-right: auto; font-size: .85rem; color: var(--tinta-2); }
  .camp-bt { font: inherit; font-size: .85rem; font-weight: 700; border-radius: 8px; padding: .5rem 1rem; cursor: pointer; border: 1px solid var(--hairline); background: none; color: var(--tinta-2); white-space: nowrap; }
  .camp-bt:hover { color: var(--tinta); border-color: var(--tinta-3); }
  .camp-bt:disabled { opacity: .5; cursor: default; }
  .camp-bt--forte { background: var(--maroni); border-color: var(--maroni); color: #16171a; }
  .camp-bt--forte:hover { color: #16171a; border-color: var(--tinta-3); }
  .camp-conta { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 8px 16px; margin: 0; }
  .camp-conta div { display: flex; flex-direction: column; }
  .camp-conta dt { font-size: .76rem; color: var(--tinta-3); }
  .camp-conta dd { margin: 0; font-size: 1.45rem; font-weight: 700; line-height: 1.15; }
  .camp-conta > span { font-size: 1.25rem; line-height: 1.5; color: var(--tinta-3); }
  .camp-regra { margin: 0; max-width: 100ch; font-size: .86rem; line-height: 1.5; color: var(--tinta-2); }
  .camp-barra { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .camp-barra input { font: inherit; font-size: .85rem; margin-left: auto; width: 230px; padding: .42rem .7rem; border-radius: 8px; border: 1px solid var(--hairline); background: var(--plano); color: var(--tinta); }
  .camp-filtro { font: inherit; font-size: .8rem; font-weight: 600; padding: .32rem .75rem; border-radius: 999px; border: 1px solid var(--hairline); background: none; color: var(--tinta-2); cursor: pointer; }
  .camp-filtro b { margin-left: .35rem; color: var(--tinta); }
  .camp-filtro:hover { border-color: var(--tinta-3); }
  .camp-filtro[aria-pressed="true"] { background: var(--tinta); border-color: var(--tinta); color: var(--plano); }
  .camp-filtro[aria-pressed="true"] b { color: var(--plano); }
  .camp-fazer { margin: 0; padding: 8px 12px; border-left: 3px solid var(--maroni); border-radius: 6px; background: color-mix(in srgb, var(--maroni) 10%, transparent); font-size: .86rem; }
  .camp-rolo { flex: 1 0 260px; min-height: 260px; overflow: auto; border: 1px solid var(--hairline); border-radius: 10px; scrollbar-width: thin; scrollbar-color: var(--scroll) transparent; }
  .camp-tab { width: 100%; border-collapse: separate; border-spacing: 0; font-size: .85rem; font-variant-numeric: tabular-nums; }
  .camp-tab th { position: sticky; top: 0; z-index: 1; background: var(--sutil); text-align: left; padding: 0; border-bottom: 1px solid var(--hairline); }
  .camp-tab th button { font: inherit; font-size: .74rem; font-weight: 700; color: var(--tinta-2); background: none; border: 0; width: 100%; padding: 8px 12px; text-align: inherit; cursor: pointer; white-space: nowrap; }
  .camp-tab td { padding: 7px 12px; color: var(--tinta-2); border-bottom: 1px solid color-mix(in srgb, var(--hairline) 55%, transparent); vertical-align: top; }
  .camp-tab tr:hover td { background: var(--hover); }
  .camp-tab .n { text-align: right; white-space: nowrap; }
  .camp-tab td.forte { color: var(--tinta); font-weight: 700; white-space: nowrap; }
  .camp-tab td.data { white-space: nowrap; }
  .camp-sem { padding: 26px; text-align: center; color: var(--tinta-3); }
  /* gráfico dos internados: o valor de cada dia escrito na coluna, com a meta e a média de referência */
  .camp-graf { margin: 0; padding: 22px 74px 0 0; }
  .camp-graf__area { position: relative; height: 150px; display: flex; align-items: flex-end; gap: 2px; border-bottom: 1px solid var(--hairline); }
  .camp-graf__col { flex: 1; min-width: 0; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; }
  .camp-graf__col b { position: relative; z-index: 1; padding: 0 3px; background: var(--superficie); font-size: .74rem; font-weight: 600; color: var(--tinta-2); line-height: 1.5; }
  .camp-graf__col i { width: min(24px, 100%); border-radius: 4px 4px 0 0; background: var(--g1); }
  .camp-graf__ref { position: absolute; left: 0; right: 0; border-top: 1.5px dashed var(--tinta-2); pointer-events: none; }
  .camp-graf__ref span { position: absolute; left: calc(100% + 6px); top: -.75em; font-size: .74rem; font-weight: 600; color: var(--tinta-2); white-space: nowrap; }
  .camp-graf__dias { display: flex; gap: 2px; padding-top: 4px; }
  .camp-graf__dias span { flex: 1; min-width: 0; text-align: center; font-size: .72rem; color: var(--tinta-3); }
  .camp-graf figcaption { margin-top: 4px; font-size: .78rem; color: var(--tinta-3); }
  /* atualizar planilhas */
  .camp-solta { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 18px; padding: 14px 16px; border: 2px dashed var(--hairline); border-radius: 10px; font-size: .88rem; color: var(--tinta-2); }
  .camp-solta[data-sobre] { border-color: var(--maroni); background: color-mix(in srgb, var(--maroni) 8%, transparent); }
  .camp-data { display: flex; align-items: center; gap: 10px; margin-left: auto; font-size: .85rem; font-weight: 600; }
  .camp-data input { font: inherit; padding: .38rem .55rem; border-radius: 8px; border: 1px solid var(--hairline); background: var(--plano); color: var(--tinta); color-scheme: inherit; }
  .camp-tab--bases td { vertical-align: middle; line-height: 1.4; }
  .camp-tab--bases th { padding: 8px 12px; font-size: .74rem; color: var(--tinta-2); }
  .camp-tab--bases small { display: block; color: var(--tinta-3); }
  .camp-erro { margin: 0; padding: 8px 12px; border-left: 3px solid #cf3434; border-radius: 6px; background: color-mix(in srgb, #cf3434 10%, transparent); font-size: .86rem; white-space: pre-line; }
  @media (max-width: 1000px) {
    .camp-janela { width: 100vw; height: 100dvh; border-radius: 0; }
    .camp-barra input { width: 100%; margin-left: 0; }
    .camp-janela .seg { flex-wrap: wrap; border-radius: 12px; }
    .camp-data { margin-left: 0; }
    .topo .controles { flex-wrap: wrap; margin-left: 0; }
  }`;

  /* ───────── Peças ───────── */
  const el = (tag, cls, ...filhos) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...filhos.filter(x => x != null && x !== "")); return e; };
  const bt = (cls, txt, fn) => { const b = el("button", cls, txt); b.type = "button"; if (fn) b.onclick = fn; return b; };
  const svg = (d, t = 16, larg = 2) => { const x = document.createElement("span"); x.innerHTML = `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${larg}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`; return x.firstChild; };
  const I = { certo: '<path d="m5 13 4.5 4.5L19 7"/>', errado: '<path d="M6 6l12 12M18 6 6 18"/>', espera: '<path d="M6 12h.01M12 12h.01M18 12h.01"/>', seta: '<path d="m9 5 7 7-7 7"/>',
    aviso: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/>', alvo: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>', envia: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v4h16v-4"/>',
    barras: '<path d="M3.8 13h2.5v5.3H3.8zM7.8 8.8h2.5v9.5H7.8zM11.8 3.5h2.5v14.8h-2.5zM15.8 8.8h2.5v9.5h-2.5zM3.5 20.2h16.8V3.5"/>' };
  const SITUACAO = { dentro: "Dentro da meta", fora: "Fora da meta", aguardando: "Aguardando" };
  /* Sinal redondo da janela de atualização: enviada ou falta enviar */
  function sinal(ok) { const x = el("span", "camp-sit", svg(ok ? I.certo : I.espera, 13, 3.4)), t = ok ? "Enviada" : "Falta enviar"; x.dataset.s = ok ? "dentro" : "aguardando"; x.setAttribute("role", "img"); x.setAttribute("aria-label", t); x.title = t; return x; }
  function chip(s) { const c = el("span", "camp-chip", SITUACAO[s]); c.dataset.s = s; return c; }
  const norm = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();

  /* ───────── Formatos ───────── */
  const nf = [0, 1].map(d => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }));
  const p2 = n => String(n).padStart(2, "0");
  const dia = t => { const d = new Date(t); return p2(d.getUTCDate()) + "/" + p2(d.getUTCMonth() + 1) + "/" + d.getUTCFullYear(); };
  const hora = t => { const d = new Date(t); return p2(d.getUTCHours()) + ":" + p2(d.getUTCMinutes()); };
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const agora = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()); };
  const FORMATO = {
    t: v => String(v), n: v => typeof v === "number" ? nf[0].format(v) : String(v), d: v => typeof v === "number" ? dia(v) : String(v), dh: v => dia(v) + " " + hora(v),
    media: v => nf[1].format(v), minm: v => nf[1].format(v) + " min", pct: v => nf[1].format(v) + "%", diasm: v => nf[1].format(v) + " dias",
    h: v => { const t = Math.round(v * 60), d = Math.floor(t / 1440), h = Math.floor(t % 1440 / 60); return t < 60 ? t + "min" : (d ? nf[0].format(d) + "d " : "") + h + "h " + p2(t % 60) + "min"; },
    min: v => { const s = Math.round(v * 60); return s >= 3600 ? FORMATO.h(v / 60) : Math.floor(s / 60) + "min" + (s % 60 ? " " + p2(s % 60) + "s" : ""); },
    dias: v => { const h = Math.floor(v * 24), d = Math.floor(h / 24); return d ? d + "d " + h % 24 + "h" : h + "h"; },
  };
  const escreve = (tipo, v) => v == null || v === "" ? "—" : FORMATO[tipo](v);
  /* O realizado como na planilha (15,7 min · 28,5% · 13h 28min). Se arredondar deixar o número do lado errado da meta
     (10,04 vira "10,0", com a situação Fora), mostra mais uma casa: o número nunca contradiz a situação ao lado. */
  function realizado(i, casas = 1) {
    const { op, v: meta } = i.meta, dentro = i.situacao === "dentro", sufixo = { media: "", minm: " min", pct: "%", diasm: " dias" }[i.un];
    if (i.un === "h") { let m = Math.round(i.valor * 60); const lim = Math.round(meta * 60); if (K.cumpre(op, m, lim) !== dentro) m = dentro ? lim : lim + 1; return FORMATO.h(m / 60); }
    if (sufixo == null) return escreve(i.un, i.valor);
    while (casas < 4 && K.cumpre(op, Number(i.valor.toFixed(casas)), meta) !== dentro) casas++;
    return i.valor.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }) + sufixo;
  }
  const DIREITA = new Set(["n", "h", "min", "dias"]);

  /* ───────── Janela ───────── */
  function janela(titulo, sobre, aoFechar) {
    const voltaFoco = document.activeElement;
    const ov = el("div", "dev-overlay"), j = el("section", "camp-janela"), h = el("h2", "", sobre ? el("small", "", sobre) : null, titulo);
    const cab = el("header", "camp-janela__cab", h), corpo = el("div", "camp-janela__corpo"), x = bt("fechar");
    x.append(svg(I.errado, 16)); x.setAttribute("aria-label", "Fechar"); x.title = "Fechar (Esc)";
    cab.append(x); j.append(cab, corpo); ov.append(j);
    j.setAttribute("role", "dialog"); j.setAttribute("aria-modal", "true"); j.setAttribute("aria-label", titulo); j.tabIndex = -1;
    const fechar = () => { document.removeEventListener("keydown", tecla, true); ov.remove(); if (voltaFoco && voltaFoco.isConnected) voltaFoco.focus(); if (aoFechar) aoFechar(); };
    x.onclick = fechar;
    ov.addEventListener("pointerdown", e => { if (e.target === ov) fechar(); });
    /* No documento, e não na janela: quando a lista é refeita, o foco pode cair fora dela e o Esc deixaria de fechar */
    const tecla = e => {
      if (e.target !== document.body && !ov.contains(e.target)) return;   /* outra janela por cima (senha do Exportar) */
      e.stopPropagation();   /* as teclas não chegam aos atalhos do painel (← → F) */
      if (e.key === "Escape") { e.preventDefault(); fechar(); }
      if (e.key !== "Tab") return;
      const f = [...j.querySelectorAll("button:not(:disabled), input:not([hidden])")].filter(y => y.offsetParent);
      if (!f.length) return;
      if (!j.contains(document.activeElement)) { e.preventDefault(); f[0].focus(); }
      else if (e.shiftKey && (document.activeElement === f[0] || document.activeElement === j)) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    document.addEventListener("keydown", tecla, true);
    document.body.append(ov); j.focus();
    return { ov, j, cab, corpo, h, fechar };
  }

  /* ───────── O número por dentro ───────── */
  const listasDe = i => i.listas || (i.listasDe ? R.deps.flatMap(d => d.ind).find(x => x.id === i.listasDe).listas : []);
  function avisosDe(id) { return R.avisos.filter(a => a.afeta.includes(id)); }
  function listaAvisos(avisos) {
    const ul = el("ul", "camp-avisos");
    for (const a of avisos) ul.append(el("li", "", svg(I.aviso, 16), el("span", "", el("b", "", a.titulo + ". "), a.texto)));
    return ul;
  }
  function grafico(serie, meta, media) {
    const max = Math.max(meta, media, ...serie.map(s => s[1])) * 1.12 || 1;
    const area = el("div", "camp-graf__area"), dias = el("div", "camp-graf__dias");
    for (const [t, v] of serie) {
      const barra = el("i"), c = el("div", "camp-graf__col", el("b", "", String(v)), barra);
      barra.style.height = 100 * v / max + "%"; c.title = dia(t) + ": " + v + " internados";
      area.append(c); dias.append(el("span", "", p2(new Date(t).getUTCDate())));
    }
    const junto = Math.abs(meta - media) / max * 150 < 15;   /* rótulos um em cima do outro: um só */
    for (const [nome, v] of junto ? [["meta " + FORMATO.n(meta) + " · média " + FORMATO.media(media), meta]] : [["meta " + FORMATO.n(meta), meta], ["média " + FORMATO.media(media), media]]) {
      const r = el("div", "camp-graf__ref", el("span", "", nome)); r.style.bottom = 100 * v / max + "%"; area.append(r);
    }
    return el("figure", "camp-graf", area, dias, el("figcaption", "", "Veículos internados às 23:59 de cada dia do mês"));
  }
  function abrirIndicador(dep, i) {
    const w = janela(i.nome, dep.nome), listas = listasDe(i);
    w.h.after(chip(i.situacao));
    if (i.valor != null && i.partes) {
      const dl = el("dl", "camp-conta");
      for (const p of i.partes) dl.append(p === null ? el("span", "", "·") : typeof p === "string" ? el("span", "", p) : el("div", "", el("dt", "", p[0]), el("dd", "", escreve(p[2], p[1]))));
      dl.append(el("span", "", "·"), el("div", "", el("dt", "", "Meta"), el("dd", "", i.meta.txt)));
      w.corpo.append(dl);
    }
    w.corpo.append(el("p", "camp-regra", el("b", "", "Como é calculado: "), i.regra));
    const av = avisosDe(i.id).concat((i.obs || []).map(t => ({ titulo: "Atenção", texto: t })));
    if (av.length) w.corpo.append(listaAvisos(av));
    if (i.serie && i.serie.length) w.corpo.append(grafico(i.serie, i.meta.v, i.valor));
    if (!listas.length) return;

    /* As listas: filtro por situação, busca e ordem pelo título da coluna */
    let L = listas[0], grupo = null, busca = "", ordem = null;
    const barra = el("div", "camp-barra"), fazer = el("p", "camp-fazer"), rolo = el("div", "camp-rolo"), campo = el("input");
    campo.type = "search"; campo.placeholder = "Buscar placa, OS, nota…"; campo.setAttribute("aria-label", "Buscar na lista");
    campo.oninput = () => { busca = norm(campo.value).trim(); tabela(); };
    rolo.tabIndex = 0;
    if (listas.length > 1) {
      const seg = el("div", "seg");
      listas.forEach(l => { const b = bt("", l.nome, () => { L = l; grupo = ordem = null; monta(); }); b.append(el("span", "", FORMATO.n(l.linhas.length))); b._l = l; seg.append(b); });
      w.seg = seg; w.corpo.append(el("div", "camp-barra", seg, campo));
    }
    w.corpo.append(barra, fazer, rolo);
    function monta() {
      if (w.seg) for (const b of w.seg.children) b.setAttribute("aria-pressed", b._l === L);
      const filtros = [[null, "Todas", L.linhas.length], ...L.grupos.map((g, k) => [k, g[0], L.linhas.filter(l => l[0] === k).length, !!g[2]]).filter(f => f[2]).sort((a, b) => a[3] - b[3])];   /* o que está certo, no fim */
      const tinhaFoco = barra.contains(document.activeElement) && document.activeElement !== campo;
      barra.replaceChildren(...filtros.map(([k, nome, n]) => { const b = bt("camp-filtro", nome, () => { grupo = k; monta(); }); b.append(el("b", "", FORMATO.n(n))); b.setAttribute("aria-pressed", grupo === k); return b; }), w.seg ? "" : campo);
      if (tinhaFoco) barra.querySelector('[aria-pressed="true"]').focus();
      const g = grupo == null ? null : L.grupos[grupo];
      fazer.hidden = !(g && g[1]); fazer.replaceChildren(el("b", "", "O que fazer: "), g ? g[1] : "");
      if (g && g[2]) fazer.firstChild.textContent = "";
      tabela();
    }
    function tabela() {
      const cols = [["Situação", "t"], ...L.colunas];
      let x = L.linhas.filter(l => (grupo == null || l[0] === grupo) && (!busca || l.some((v, k) => k ? typeof v === "string" && norm(v).includes(busca) : false)));
      if (ordem) x = [...x].sort((a, b) => { const [p, q] = [a[ordem.k], b[ordem.k]], vz = v => v == null || v === ""; return vz(p) - vz(q) || (typeof p === "number" && typeof q === "number" ? p - q : String(p).localeCompare(String(q), "pt-BR", { numeric: true })) * (ordem.desc ? -1 : 1); });
      const cab = el("tr"), corpo = el("tbody");
      cols.forEach(([nome, tipo], k) => {
        const b = bt("", nome + (ordem && ordem.k === k ? ordem.desc ? " ▼" : " ▲" : ""), () => { ordem = { k, desc: ordem && ordem.k === k ? !ordem.desc : DIREITA.has(tipo) }; tabela(); rolo.querySelectorAll("th button")[k].focus(); });
        b.title = "Ordenar por " + nome;
        const th = el("th", DIREITA.has(tipo) ? "n" : "", b); th.scope = "col"; if (ordem && ordem.k === k) th.setAttribute("aria-sort", ordem.desc ? "descending" : "ascending");
        cab.append(th);
      });
      for (const l of x) corpo.append(el("tr", "", ...cols.map(([, tipo], k) => el("td", k === 1 ? "forte" : DIREITA.has(tipo) ? "n" : /^d/.test(tipo) ? "data" : "", k ? escreve(tipo, l[k]) : L.grupos[l[0]][0]))));
      rolo.replaceChildren(x.length ? el("table", "camp-tab", el("thead", "", cab), corpo) : el("p", "camp-sem", L.linhas.length ? "Nada encontrado com esse filtro." : "Nenhum item nesta lista."));
      rolo.scrollTop = 0;
    }
    monta();
  }

  /* ───────── A tela ───────── */
  function cabecalho() {
    const ic = el("span", "cab__icone", svg(I.alvo, 24));
    const t = el("div", "camp-titulo", el("h1", "", "Campanha de Manutenção")), c = el("div", "cab", ic, t);
    if (R) {
      const p = el("p", "", "Metas de " + R.mes + " · dados até ", el("b", "", dia(R.corte))); t.append(p);
      if (daqui) { const x = el("span", "camp-previa", "Prévia neste navegador"); x.title = "Calculada com as planilhas enviadas aqui. Os outros só veem depois de exportar e publicar."; p.append(x); }
      if (R.avisos.some(a => a.afeta.length)) { const x = bt("camp-parcial", "", () => document.getElementById("camp-avisos").scrollIntoView({ behavior: "smooth", block: "end" })); x.append(svg(I.aviso, 12), "Números parciais"); x.title = "Ver os avisos sobre as planilhas"; p.append(x); }
    }
    document.getElementById("cab").replaceChildren(c);
    document.getElementById("rodape-fonte").textContent = "v" + VERSAO_PAINEL + (R ? " · Campanha: dados até " + dia(R.corte) + " · calculado em " + dia(R.gerado) + " " + hora(R.gerado) : "");
  }
  function desenhar() {
    if (!aberta) return;
    cabecalho();
    const pag = document.getElementById("pagina");
    if (!R) {
      const v = el("div", "camp-vazio", el("p", "", erro || (carregado ? "A campanha ainda não tem dados publicados." : "Carregando a campanha…")));
      if (carregado) v.append(bt("camp-bt camp-bt--forte", "Atualizar planilhas", abrirAtualizar));
      pag.replaceChildren(v); return;
    }
    const g = R.geral, COLUNAS = [["dep", "Departamento"], ["ind", "Indicador"], ["meta", "Meta"], ["real", "Realizado"], ["sit", "Status"]];
    const logo = el("img"); logo.src = "logo-grupo-maroni.jpg"; logo.alt = "Grupo Maroni";
    const celula = (cls, ...x) => el("td", cls, ...x), status = s => { const c = celula("sit", SITUACAO[s]); c.dataset.s = s; return c; };
    const vao = cls => { const c = el("td"); c.colSpan = 5; return el("tbody", "", el("tr", "vao" + cls, c)); };
    const tab = el("table", "camp-painel", el("colgroup", "", ...[23.1, 30.8, 15.4, 15.4, 15.3].map((l, k) => { const c = el("col", COLUNAS[k][0]); c.style.width = l + "%"; return c; })),
      el("thead", "", el("tr", "", ...COLUNAS.map(([cls, t]) => { const h = el("th", cls, t); h.scope = "col"; return h; }))), vao(""));
    for (const d of R.deps) {
      const corpo = el("tbody"), faixa = el("th", "", d.nome); faixa.colSpan = 4;
      corpo.append(el("tr", "faixa-dep", faixa));
      d.ind.forEach((i, k) => {
        const av = avisosDe(i.id), real = celula("real", i.valor == null ? "" : realizado(i)), ver = bt("camp-ver", i.nome), l = el("tr", "lin");
        ver.append(svg(I.seta, 12, 2.6)); l.dataset.id = i.id; l.title = "Ver a lista por trás deste número"; l.onclick = () => abrirIndicador(d, i);
        if (i.valor != null && av.length) { const x = svg(I.aviso, 14); real.append(x); real.title = "Número parcial: " + av.map(a => a.titulo).join("; "); }
        if (!k) { const dep = el("th", "dep", d.nome); dep.rowSpan = d.ind.length; dep.scope = "rowgroup"; dep.onclick = e => e.stopPropagation(); dep.title = ""; l.append(dep); }
        l.append(celula("ind", ver), celula("meta", i.meta.txt), real, status(i.situacao));
        corpo.append(l);
      });
      tab.append(corpo);
    }
    /* O nome do gestor vem da configuração protegida do painel (área Frota · visão geral), nunca do código */
    const chefe = CONFIG_PAINEL && CONFIG_PAINEL.areas.frota && CONFIG_PAINEL.areas.frota.gestor, sit = g.pct == null ? "aguardando" : g.pct >= g.meta ? "dentro" : "fora";
    const nome = el("th", "", "GESTOR" + (chefe ? ": " + chefe.toUpperCase() : ""), el("span", "camp-so-cel", " · meta ≥ " + g.meta + "%")); nome.colSpan = 2; nome.scope = "row";
    const total = celula("real", g.pct == null ? "" : realizado({ valor: g.pct, un: "pct", meta: { op: ">=", v: g.meta }, situacao: sit }, 0));
    total.title = g.dentro + " de " + (g.dentro + g.fora) + " indicadores na meta";
    tab.append(vao(" vao--fim"), el("tfoot", "", el("tr", "", nome, celula("meta", "≥ " + g.meta + "%"), total, status(sit))));
    const quadro = el("section", "camp-quadro", el("header", "camp-faixa", logo, el("h2", "", svg(I.barras, 30, .7), "Indicadores por Departamento")), el("div", "camp-fio"), tab,
      el("p", "camp-nota", "Indicadores em AGUARDANDO (sem dado) não entram no % do gestor. Clique em um indicador para ver a lista."));
    const bases = el("ul", "camp-bases");
    const CURTO = { os: "706", portal: "Portal", revisoes: "Revisões", notas: "Notas", sla: "SLA" };
    for (const b of R.bases) bases.append(el("li", "", el("b", "", CURTO[b.id] + " "), b.falta ? "não enviada" : "até " + (b.id === "portal" || b.id === "os" ? dia(b.ate).slice(0, 5) + " " + hora(b.ate) : dia(b.ate).slice(0, 5))));
    const parciais = R.avisos.filter(a => a.afeta.length);
    const planilhas = el("section", "camp-cartao", el("h2", "camp-rot", parciais.length ? "Números parciais: leia antes de usar" : "Planilhas desta atualização"), bases,
      parciais.length ? listaAvisos(parciais) : el("p", "camp-apoio", "Nenhum aviso: as planilhas cobrem o período da campanha."));
    planilhas.id = "camp-avisos";
    const raiz = el("div", "camp", quadro, planilhas);
    pag.replaceChildren(raiz); pag.scrollTop = 0;
  }

  /* ───────── Dados: o publicado e o calculado aqui ───────── */
  async function buscarPublicado() {
    let env = null;
    try { const r = await fetch(ARQUIVO, { cache: "no-cache" }); if (r.ok) env = await r.json(); } catch {}
    if (!env) return null;
    if (!env.cifrado) {
      if (!location.hostname.endsWith(".github.io")) return env;
      throw new Error("O arquivo da campanha foi publicado sem senha. Avise o responsável pelo painel.");
    }
    if (!SENHA) return abrirCifrado(env);
    try { return await decifrar(env, SENHA); }
    catch { throw new Error("O arquivo da campanha foi publicado com outra senha. Exporte a campanha de novo com a senha atual do painel."); }
  }
  async function carregar() {
    erro = "";
    let pub = null, aqui = await lerPCMCru(GUARDA_RESULTADO);
    try { pub = await buscarPublicado(); } catch (e) { erro = e.message || String(e); }
    if (aqui && aqui.v !== K.VERSAO) {   /* a regra mudou: refaz a conta com as planilhas guardadas, se ainda servirem */
      const g = await lerPCMCru(GUARDA_BASES);
      aqui = g && g.v === K.VERSAO_BASES ? K.calcular(g.bases, g.corte, agora()) : null;
      if (aqui) await gravarPCM(GUARDA_RESULTADO, aqui); else erro = erro || "A regra do cálculo mudou. Envie as planilhas de novo para recalcular.";
    }
    if (pub && pub.v > K.VERSAO) { pub = null; erro = "A campanha publicada é de uma versão mais nova do painel. Aperte Ctrl + F5."; }
    daqui = !!(aqui && (!pub || aqui.gerado > pub.gerado));
    R = daqui ? aqui : pub;
    carregado = true;
    desenhar();
  }

  /* ───────── Atualizar planilhas ───────── */
  async function lerArquivo(f) {
    const buf = await f.arrayBuffer();
    if (/\.(csv|txt)$/i.test(f.name)) {
      let t; try { t = new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch { t = new TextDecoder("windows-1252").decode(buf); }
      return K.ler(f.name, { csv: K.lerCSV(t) });
    }
    const X = await carregarLeitor(), u = new Uint8Array(buf), quais = K.abasUteis(X.read(u, { type: "array", bookSheets: true }).SheetNames);
    const livro = X.read(u, { type: "array", cellDates: false, dense: true, sheets: quais }), abas = {};
    for (const n of quais) if (livro.Sheets[n]) abas[n] = X.utils.sheet_to_json(livro.Sheets[n], { header: 1, raw: true, defval: null, blankrows: false });
    return K.ler(f.name, abas);
  }
  async function abrirAtualizar() {
    const guardado = await lerPCMCru(GUARDA_BASES);
    const g = guardado && guardado.v === K.VERSAO_BASES ? guardado : { v: K.VERSAO_BASES, bases: {}, corte: null };   /* de outra versão: pode faltar coluna */
    const w = janela("Atualizar planilhas", "Campanha de Manutenção"), C = K.CAMPANHA;
    const escolhe = el("input"); escolhe.type = "file"; escolhe.multiple = true; escolhe.accept = ".xls,.xlsx,.xlsm,.csv"; escolhe.hidden = true;
    let acrescenta = false;
    escolhe.onchange = () => { const f = [...escolhe.files]; escolhe.value = ""; receber(f, acrescenta); };
    const data = el("input"); data.type = "date"; data.min = iso(C.ini); data.max = iso(C.fim);
    data.onchange = () => { if (data.value) { g.corte = K.fimDoDia(Date.parse(data.value + "T00:00:00Z")); calcular(); } };
    const solta = el("div", "camp-solta", bt("camp-bt camp-bt--forte", "Escolher planilhas", () => { acrescenta = false; escolhe.click(); }), "ou arraste as planilhas para cá, todas de uma vez.",
      el("label", "camp-data", "Data de corte", data), escolhe);
    for (const ev of ["dragover", "dragenter"]) w.ov.addEventListener(ev, e => { e.preventDefault(); solta.dataset.sobre = ""; });
    w.ov.addEventListener("dragleave", e => { if (!w.ov.contains(e.relatedTarget)) delete solta.dataset.sobre; });
    w.ov.addEventListener("drop", e => { e.preventDefault(); delete solta.dataset.sobre; receber([...e.dataTransfer.files], false); });
    const tab = el("div"), problemas = el("div"), estado = el("span", "camp-estado"); estado.setAttribute("role", "status");
    const limpa = bt("camp-bt", "Limpar", limpar), exporta = bt("camp-bt", "Exportar " + ARQUIVO, exportar), ver = bt("camp-bt camp-bt--forte", "Ver a campanha", w.fechar);
    w.corpo.append(solta, el("p", "camp-regra", "Corte: use o dia anterior ao da extração; no fechamento, 31/12/2026. As planilhas ficam só neste navegador. Para todos verem o resultado, exporte o " + ARQUIVO + " e publique no GitHub."), problemas, tab);
    w.j.append(el("footer", "camp-janela__pe", estado, limpa, exporta, ver));

    const ontem = () => dia(Math.min(K.inicioDoDia(agora()) - 864e5, C.fim));
    const EXTRAIR = {
      os: () => "Data de entrada: da OS em aberto mais antiga até " + ontem(),
      portal: () => "Chamados abertos de " + dia(C.portalDesde) + " até " + ontem(),
      revisoes: () => "A planilha de revisões pendentes do dia",
      notas: () => "A planilha do financeiro com as notas de dezembro",
      sla: () => "Dezembro em diante. Se vier com 2.000 linhas, exporte em partes e envie todas",
    };
    function mostra(msg) {
      const linhas = K.BASES.map(b => {
        const x = g.bases[b.id], td = el("td");
        if (!x) td.append("—");
        else for (const a of x.arquivos) td.append(el("span", "", a.nome, el("small", "", FORMATO.n(a.linhas) + " linhas")));
        const mais = el("td", "n");
        if (x && b.varios) { const m = bt("camp-bt", "Acrescentar parte", () => { acrescenta = true; escolhe.click(); }); m.title = "Soma outro arquivo da mesma base, sem tirar o que já está"; mais.append(m); }
        return el("tr", "", el("td", "", sinal(!!x)), el("td", "forte", b.nome, el("small", "", b.fonte)), el("td", "", EXTRAIR[b.id]()), td, mais);
      });
      tab.replaceChildren(el("table", "camp-tab camp-tab--bases", el("thead", "", el("tr", "", ...["", "Planilha", "O que extrair", "Arquivo enviado", ""].map(t => el("th", "", t)))), el("tbody", "", ...linhas)), R && daqui && R.avisos.length ? listaAvisos(R.avisos) : "");
      data.value = g.corte ? iso(g.corte) : "";
      const tem = Object.keys(g.bases).length > 0;
      data.disabled = limpa.disabled = !tem; exporta.disabled = !(R && daqui);
      if (msg != null) estado.textContent = msg;
      if (!w.j.contains(document.activeElement)) w.j.focus();
    }
    async function calcular() {
      estado.textContent = "Calculando…"; await new Promise(r => setTimeout(r, 30));
      R = K.calcular(g.bases, g.corte, agora()); daqui = true; erro = "";
      await gravarPCM(GUARDA_BASES, g); await gravarPCM(GUARDA_RESULTADO, R);
      desenhar();
      const falta = K.BASES.filter(b => !g.bases[b.id]).length;
      mostra("Calculado: " + escreve("pct", R.geral.pct) + " dos indicadores na meta, com dados até " + dia(R.corte) + "." + (falta ? " Faltam " + falta + (falta === 1 ? " planilha." : " planilhas.") : ""));
    }
    async function receber(arqs, somar) {
      arqs = arqs.filter(f => !f.name.startsWith("~$"));
      if (!arqs.length) return;
      problemas.replaceChildren(); w.j.setAttribute("aria-busy", "true");
      const novas = {}, erros = [];
      for (const f of arqs) {
        estado.textContent = "Lendo " + f.name + "…"; await new Promise(r => setTimeout(r, 30));
        try { const b = await lerArquivo(f); (novas[b.id] = novas[b.id] || []).push(b); }
        catch (e) { erros.push(e.message && /reconhec/.test(e.message) ? e.message : "Não consegui ler " + f.name + ": " + (e.message || e)); }
      }
      for (const id in novas) {
        const b = K.BASES.find(x => x.id === id);
        if (!b.varios && novas[id].length > 1) { erros.push("Recebi " + novas[id].length + " arquivos de " + b.nome + " e usei só o último: " + novas[id].at(-1).arquivo + "."); novas[id] = novas[id].slice(-1); }
        g.bases[id] = K.juntar(somar && b.varios && g.bases[id] ? [g.bases[id], ...novas[id]] : novas[id]);
      }
      w.j.removeAttribute("aria-busy");
      if (erros.length) problemas.replaceChildren(el("p", "camp-erro", erros.join("\n")));
      if (!Object.keys(novas).length) return mostra("Nenhuma planilha nova.");
      if (novas.portal || novas.os || !g.corte) g.corte = K.corteSugerido(g.bases) || K.fimDoDia(Math.min(Math.max(K.inicioDoDia(agora()) - 864e5, C.ini), C.fim));
      await calcular();
    }
    async function exportar() {
      let senha = SENHA, sal = SAL_PUBLICADO;
      if (!senha || !sal) { senha = await pedirSenhaExportar(); if (senha === null) return; sal = paraB64(crypto.getRandomValues(new Uint8Array(16))); }
      estado.textContent = "Criptografando…";
      baixarJSON(await cifrar(R, senha, sal), ARQUIVO);
      estado.textContent = ARQUIVO + " exportado com a senha do painel. Falta publicar no GitHub.";
    }
    async function limpar() {
      if (!confirm("Tirar deste navegador as planilhas e a prévia da campanha? O que está publicado não muda.")) return;
      await apagarPCM(GUARDA_BASES); await apagarPCM(GUARDA_RESULTADO);
      g.bases = {}; g.corte = null; problemas.replaceChildren();
      await carregar(); mostra("Planilhas retiradas deste navegador.");
    }
    mostra(Object.keys(g.bases).length ? "" : "Nenhuma planilha enviada neste navegador.");
  }

  /* ───────── A aba ───────── */
  function marcar() {
    document.body.classList.toggle("na-campanha", aberta);
    document.querySelectorAll("#abas button").forEach(b => b.setAttribute("aria-pressed", (b.dataset.aba === "campanha") === aberta));
  }
  function abrir() {
    aberta = true; marcar();
    history.replaceState(null, "", location.pathname + location.search + "#campanha");
    desenhar();
    if (!carregado) carregar().catch(e => { carregado = true; erro = "Não consegui abrir a campanha: " + (e.message || e); desenhar(); });
  }
  function fechar() {
    aberta = false; marcar();
    history.replaceState(null, "", location.pathname + location.search);
    painel();
  }
  /* Chamado pelo painel a cada montagem (a tela é refeita depois do Recalcular). desenhaPainel: a função que desenha os indicadores. */
  function ligar(desenhaPainel) {
    painel = desenhaPainel;
    if (!document.getElementById("camp-estilo")) { const s = el("style", "", CSS); s.id = "camp-estilo"; document.head.append(s); }
    const abas = document.getElementById("abas");
    abas.querySelectorAll("button").forEach(b => { b.onclick = () => { const quer = b.dataset.aba === "campanha"; if (quer !== aberta) (quer ? abrir : fechar)(); }; });
    const c = bt("pilula camp-atualizar", "", abrirAtualizar); c.append(svg(I.envia, 15), "Atualizar planilhas");
    abas.after(c);
    if (aberta) abrir(); else { marcar(); painel(); }
  }
  window.CAMPANHA = { ligar, aberta: () => aberta };
})();

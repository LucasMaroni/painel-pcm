/* Aba "Campanha" do Painel de PCM: a tela, a janela que abre cada número e a atualização das planilhas.
   As contas ficam em campanha-calculo.js. As planilhas são as mesmas da aba Indicadores (v1.15.0): um envio só, no gerenciador do
   index.html, que chama CAMPANHA.recalcular. Do index.html, usa também a senha (SENHA, abrirCifrado, decifrar), o banco do navegador
   (lerPCMCru, gravarPCM, apagarPCM) e o estilo. Texto de planilha entra sempre como texto (append), nunca como HTML. */
(function () {
  "use strict";
  const K = window.CAMPANHA_CALCULO;
  if (!K) return;
  const ARQUIVO = "campanha.json", GUARDA_RESULTADO = "campanha-resultado";
  let aberta = location.hash === "#campanha", painel = null;
  let R = null, daqui = false, erro = "", carregado = null, publicada = null;   // R: o resultado na tela; daqui: calculado neste navegador e ainda não publicado; publicada: a que está no ar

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
  .camp-fechada { margin-left: 8px; font-size: .7rem; font-weight: 700; padding: .05rem .5rem; border-radius: 999px; background: var(--tinta); color: var(--plano); white-space: nowrap; }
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
  .camp-baixar { display: inline-flex; align-items: center; gap: .4rem; padding: .42rem .85rem; }
  .camp-baixar svg { color: var(--bom, #1b8a3f); }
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
  @media (max-width: 1000px) {
    .camp-janela { width: 100vw; height: 100dvh; border-radius: 0; }
    .camp-barra input { width: 100%; margin-left: 0; }
    .camp-janela .seg { flex-wrap: wrap; border-radius: 12px; }
    .topo .controles { flex-wrap: wrap; margin-left: 0; }
  }`;

  /* ───────── Peças ───────── */
  const el = (tag, cls, ...filhos) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...filhos.filter(x => x != null && x !== "")); return e; };
  const bt = (cls, txt, fn) => { const b = el("button", cls, txt); b.type = "button"; if (fn) b.onclick = fn; return b; };
  const svg = (d, t = 16, larg = 2) => { const x = document.createElement("span"); x.innerHTML = `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${larg}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`; return x.firstChild; };
  const I = { baixa: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M4 19h16"/>', certo: '<path d="m5 13 4.5 4.5L19 7"/>', errado: '<path d="M6 6l12 12M18 6 6 18"/>', espera: '<path d="M6 12h.01M12 12h.01M18 12h.01"/>', seta: '<path d="m9 5 7 7-7 7"/>',
    aviso: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/>', alvo: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>', envia: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v4h16v-4"/>',
    barras: '<path d="M3.8 13h2.5v5.3H3.8zM7.8 8.8h2.5v9.5H7.8zM11.8 3.5h2.5v14.8h-2.5zM15.8 8.8h2.5v9.5h-2.5zM3.5 20.2h16.8V3.5"/>' };
  const SITUACAO = { dentro: "Dentro da meta", fora: "Fora da meta", aguardando: "Aguardando" };
  function chip(s) { const c = el("span", "camp-chip", SITUACAO[s]); c.dataset.s = s; return c; }
  const norm = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();

  /* ───────── Formatos ───────── */
  const nf = [0, 1].map(d => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d }));
  const p2 = n => String(n).padStart(2, "0");
  const dia = t => { const d = new Date(t); return p2(d.getUTCDate()) + "/" + p2(d.getUTCMonth() + 1) + "/" + d.getUTCFullYear(); };
  const hora = t => { const d = new Date(t); return p2(d.getUTCHours()) + ":" + p2(d.getUTCMinutes()); };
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

  /* ───────── Excel ───────── (v1.16.0) A lista que está na janela, com o filtro, a busca e a ordem da tela. Data e número vão
     como valor do Excel, para filtrar e somar lá; a aba "Sobre" diz de onde a lista saiu. Usa o leitor de planilhas do painel
     (carregarLeitor, no index.html), que só é baixado na hora. */
  const serialExcel = t => t / 864e5 + 25569;   // as datas já estão no horário de Brasília, gravadas como UTC
  const EXCEL = { dh: ["dd/mm/yyyy hh:mm", serialExcel], d: ["dd/mm/yyyy", serialExcel], n: ["#,##0"], media: ["0.0"], pct: ["0.0"], minm: ["0.0"], diasm: ["0.0"], h: ["0.0"], min: ["0.0"], dias: ["0.0"] };
  const UNIDADE = { h: " (horas)", min: " (min)", dias: " (dias)", minm: " (min)", pct: " (%)", diasm: " (dias)" };
  const semProibido = s => String(s).replace(/[\\/:*?"<>|[\]]/g, " ").replace(/\s+/g, " ").trim();
  async function baixarExcel({ arquivo, aba, cols, linhas, sobre }) {
    const X = await carregarLeitor();
    const cab = cols.map(([nome, tipo]) => nome + (UNIDADE[tipo] || ""));
    const celula = (v, tipo) => {
      if (v == null || v === "") return null;
      if (typeof v === "number") return EXCEL[tipo] && EXCEL[tipo][1] ? EXCEL[tipo][1](v) : v;
      return tipo === "t" && /^\d{1,12}$/.test(v) ? Number(v) : String(v);   // OS e NF viram número; chave de acesso (44 dígitos) fica texto
    };
    const ws = X.utils.aoa_to_sheet([cab, ...linhas.map(l => cols.map(([, tipo], k) => celula(l[k], tipo)))]);
    cols.forEach(([, tipo], k) => {
      const fmt = EXCEL[tipo] && EXCEL[tipo][0];
      if (fmt) for (let r = 1; r <= linhas.length; r++) { const c = ws[X.utils.encode_cell({ r, c: k })]; if (c && c.t === "n") c.z = fmt; }
    });
    ws["!cols"] = cab.map((t, k) => ({ wch: Math.min(50, Math.max(t.length, ...linhas.slice(0, 500).map(l => String(l[k] ?? "").length), /^d/.test(cols[k][1]) ? 16 : 6) + 2) }));
    if (linhas.length) ws["!autofilter"] = { ref: ws["!ref"] };
    const info = X.utils.aoa_to_sheet(sobre);
    info["!cols"] = [{ wch: 22 }, { wch: 100 }];
    const wb = X.utils.book_new();
    X.utils.book_append_sheet(wb, ws, semProibido(aba).slice(0, 31) || "Lista");
    X.utils.book_append_sheet(wb, info, "Sobre");
    X.writeFile(wb, semProibido(arquivo).slice(0, 150) + ".xlsx", { compression: true });
  }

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
    let L = listas[0], grupo = null, busca = "", ordem = null, naTela = [];
    const barra = el("div", "camp-barra"), fazer = el("p", "camp-fazer"), rolo = el("div", "camp-rolo"), campo = el("input");
    campo.type = "search"; campo.placeholder = "Buscar placa, OS, nota…"; campo.setAttribute("aria-label", "Buscar na lista");
    campo.oninput = () => { busca = norm(campo.value).trim(); tabela(); };
    rolo.tabIndex = 0;
    /* Baixar Excel: o que está na tabela agora (lista, filtro, busca e ordem) */
    const baixar = bt("camp-bt camp-baixar", "", async () => {
      const filtro = grupo == null ? "" : L.grupos[grupo][0], cols = [["Situação", "t"], ...L.colunas];
      const linhas = naTela.map(l => [L.grupos[l[0]][0], ...l.slice(1)]);
      const sobre = [["Campanha de Manutenção", R.mes], ["Departamento", dep.nome], ["Indicador", i.nome], ["Lista", L.nome], ["Filtro", filtro || "Todas"],
        ["Busca", campo.value.trim() || "—"], ["Linhas", linhas.length], ["Dados até", dia(R.corte)], ["Calculado em", dia(R.gerado) + " " + hora(R.gerado)],
        ["Baixado em", dia(agora()) + " " + hora(agora())], ["Meta", i.meta.txt], ["Situação do indicador", SITUACAO[i.situacao]], ["Como é calculado", i.regra]];
      baixar.disabled = true; const antes = baixar.lastChild.textContent; baixar.lastChild.textContent = "Gerando…";
      try {
        await baixarExcel({ arquivo: ["Campanha", dep.nome, i.nome, L.nome, filtro, "dados até " + dia(R.corte).slice(0, 5).replace("/", "-")].filter(Boolean).join(" - "), aba: L.nome, cols, linhas, sobre });
      } catch (e) { alert("Não consegui gerar o Excel: " + (e.message || e)); }
      finally { baixar.lastChild.textContent = antes; baixar.disabled = !naTela.length; }
    });
    baixar.append(svg(I.baixa, 15), el("span", "", "Baixar Excel")); baixar.title = "Baixa a lista que está na tela, com o filtro e a busca aplicados";
    if (listas.length > 1) {
      const seg = el("div", "seg");
      listas.forEach(l => { const b = bt("", l.nome, () => { L = l; grupo = ordem = null; monta(); }); b.append(el("span", "", FORMATO.n(l.linhas.length))); b._l = l; seg.append(b); });
      w.seg = seg; w.corpo.append(el("div", "camp-barra", seg, campo, baixar));
    }
    w.corpo.append(barra, fazer, rolo);
    function monta() {
      if (w.seg) for (const b of w.seg.children) b.setAttribute("aria-pressed", b._l === L);
      const filtros = [[null, "Todas", L.linhas.length], ...L.grupos.map((g, k) => [k, g[0], L.linhas.filter(l => l[0] === k).length, !!g[2]]).filter(f => f[2]).sort((a, b) => a[3] - b[3])];   /* o que está certo, no fim */
      const tinhaFoco = barra.contains(document.activeElement) && document.activeElement !== campo;
      barra.replaceChildren(...filtros.map(([k, nome, n]) => { const b = bt("camp-filtro", nome, () => { grupo = k; monta(); }); b.append(el("b", "", FORMATO.n(n))); b.setAttribute("aria-pressed", grupo === k); return b; }), w.seg ? "" : campo, w.seg ? "" : baixar);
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
      naTela = x; baixar.disabled = !x.length;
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
      if (R.fechada) { const x = el("span", "camp-fechada", "Fechada em " + dia(R.fechada.em)); x.title = "Os números não mudam mais. Só os de notas seguem, até " + dia(K.CAMPANHA.prazoNotas) + "."; p.append(x); }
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
      if (carregado) v.append(bt("camp-bt camp-bt--forte", "Atualizar planilhas", abrirGerenciador));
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
    const sit = g.pct == null ? "aguardando" : g.pct >= g.meta ? "dentro" : "fora";
    const nome = el("th", "", GESTOR_GERAL.toUpperCase(), el("span", "camp-so-cel", " · meta ≥ " + g.meta + "%")); nome.colSpan = 2; nome.scope = "row";
    const total = celula("real", g.pct == null ? "" : realizado({ valor: g.pct, un: "pct", meta: { op: ">=", v: g.meta }, situacao: sit }, 0));
    total.title = g.dentro + " de " + (g.dentro + g.fora) + " indicadores na meta";
    tab.append(vao(" vao--fim"), el("tfoot", "", el("tr", "", nome, celula("meta", "≥ " + g.meta + "%"), total, status(sit))));
    const quadro = el("section", "camp-quadro", el("header", "camp-faixa", logo, el("h2", "", svg(I.barras, 30, .7), "Indicadores por Departamento")), el("div", "camp-fio"), tab,
      el("p", "camp-nota", (R.nota ? R.nota + " " : "") + "Indicadores em AGUARDANDO (sem dado) não entram no % do gestor. Clique em um indicador para ver a lista."));
    const bases = el("ul", "camp-bases");
    const CURTO = { os: "706", portal: "Portal", movimentos: "Movimentações", revisoes: "Revisões", notas: "Notas", sla: "SLA" };
    for (const b of R.bases) bases.append(el("li", "", el("b", "", CURTO[b.id] + " "), b.falta ? "não enviada" : "até " + (b.id === "portal" || b.id === "os" || b.id === "movimentos" ? dia(b.ate).slice(0, 5) + " " + hora(b.ate) : dia(b.ate).slice(0, 5))));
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
    publicada = pub;
    if (aqui && aqui.v !== K.VERSAO) { aqui = null; await apagarPCM(GUARDA_RESULTADO); }   /* a regra mudou: o próximo Recalcular refaz */
    await apagarPCM("campanha-bases");   /* até a v1.14.0 a aba guardava as planilhas dela à parte */
    if (pub && pub.v > K.VERSAO) { pub = null; erro = "A campanha publicada é de uma versão mais nova do painel. Aperte Ctrl + F5."; }
    daqui = !!(aqui && (!pub || aqui.gerado > pub.gerado));
    R = daqui ? aqui : pub;
    carregado = true;
    desenhar();
  }

  /* ───────── O que o gerenciador usa ───────── (um envio só para as duas abas) */
  let lendo = null;
  const preparar = () => lendo || (lendo = carregado ? Promise.resolve() : carregar().catch(e => { carregado = true; erro = "Não consegui abrir a campanha: " + (e.message || e); desenhar(); }));
  /* partes: { id da base: [cada arquivo lido por CAMPANHA_CALCULO.ler] }. ultimoDia: o último dia do 706, o mesmo da aba Indicadores.
     aceites: PAINEL_CALCULO.aceitesDoPortal, para o tempo de recepção sair da mesma conta do tempo de aceite dos Indicadores.
     Fechada, a campanha só recebe as notas. */
  async function recalcular(partes, ultimoDia, aceites) {
    if (!Object.keys(partes).length) return null;
    await preparar();
    const bases = { aceites }, C = K.CAMPANHA;
    for (const id in partes) bases[id] = K.juntar(partes[id]);
    const novo = K.calcular(bases, K.fimDoDia(Math.min(Math.max(ultimoDia, C.ini), C.fim)), agora());
    await guardar(R && R.fechada ? K.manterFechada(R, novo) : novo);
    return R;
  }
  async function guardar(r) { R = r; daqui = true; erro = ""; await gravarPCM(GUARDA_RESULTADO, R); desenhar(); }
  /* O resumo para o cartão do gerenciador. trava: por que ainda não dá para fechar ("" = pode) */
  const resumo = () => R ? { corte: R.corte, daqui, fechada: R.fechada || null, trava: K.podeFechar(R, agora()), pct: R.geral.pct } : null;
  const mudaFechamento = f => R ? guardar(f ? K.fechar(R, agora()) : K.reabrir(R, agora())) : null;
  const limpar = async () => { await apagarPCM(GUARDA_RESULTADO); lendo = null; carregado = null; R = null; daqui = false; };

  /* ───────── A aba ───────── */
  function marcar() {
    document.body.classList.toggle("na-campanha", aberta);
    document.querySelectorAll("#abas button").forEach(b => b.setAttribute("aria-pressed", (b.dataset.aba === "campanha") === aberta));
  }
  function abrir() {
    aberta = true; marcar();
    history.replaceState(null, "", location.pathname + location.search + "#campanha");
    desenhar();
    if (!carregado) preparar();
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
    const c = bt("pilula camp-atualizar", "", abrirGerenciador); c.append(svg(I.envia, 15), "Atualizar planilhas");
    abas.after(c);
    if (aberta) abrir(); else { marcar(); painel(); }
  }
  window.CAMPANHA = { ligar, aberta: () => aberta, preparar, recalcular, resumo, fechar: () => mudaFechamento(true), reabrir: () => mudaFechamento(false), limpar,
    paraExportar: () => daqui ? R : null, noAr: () => publicada };
})();

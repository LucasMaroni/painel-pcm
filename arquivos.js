/* As planilhas do painel (v1.15.0): um envio só alimenta as abas Indicadores e Campanha.
   Aqui ficam: o que é cada planilha (reconhecida pelas colunas, e não pelo nome do arquivo), até que dia ela vai, a conferência que
   aparece antes do Recalcular e a comparação que o Exportar faz com o que está no ar. São só contas: a tela fica no index.html.
   Este código é público: nada de nomes de pessoas nem de dados aqui. Roda no navegador e no Node (testes). */
(function (raiz) {
  "use strict";
  const VERSAO = 1;   // mudou o que se guarda da leitura de uma planilha: somar 1. O Recalcular lê os arquivos de novo
  const HORA = 3600000, DIA = 24 * HORA, BRASILIA = 3 * HORA;
  const INICIO_706 = Date.UTC(2026, 9, 1);   // as O.S em aberto contam desde 01/10/2026, o início das extrações

  const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toUpperCase();
  const dia = (t) => Math.floor(t / DIA) * DIA;
  const p2 = (n) => String(n).padStart(2, "0");
  const dd = (t) => { const d = new Date(t); return p2(d.getUTCDate()) + "/" + p2(d.getUTCMonth() + 1); };
  const ddaa = (t) => dd(t) + "/" + new Date(t).getUTCFullYear();
  const isoDia = (t) => new Date(t).toISOString().slice(0, 10);
  const MESES = ["JANEIRO", "FEVEREIRO", "MARCO", "ABRIL", "MAIO", "JUNHO", "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO"];

  /* Data serial do Excel, "dd/mm/aaaa hh:mm" ou ISO → milissegundos do relógio que está escrito */
  function data(v) {
    if (typeof v === "number") return v > 40000 && v < 60000 ? Math.round((v - 25569) * 86400) * 1000 : null;
    const s = String(v ?? "").trim();
    let m = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d))?/.exec(s);
    if (m) return Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
    m = /^(\d\d?)\/(\d\d?)\/(\d{4})(?:[ ,T]+(\d\d?):(\d\d))?/.exec(s);
    return m && +m[2] <= 12 ? Date.UTC(+m[3], m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)) : null;
  }

  /* Cada planilha. `usa`: i = Indicadores, c = Campanha. `folga`: quantos dias ela pode ficar atrás das outras sem aviso (nota e
     lançamento demoram a entrar). `varios`: pode vir em mais de um arquivo (por período). `data`: as colunas que dizem o período.
     `limite`: arquivo com número redondo de linhas (múltiplo disto) foi cortado pelo sistema de origem. */
  const PLANILHAS = [
    { id: "o706", nome: "706 · Histórico de Manutenções", fonte: "Rodopar", usa: "ic", varios: true, folga: 2, data: ["Data/Hora Entrada"],
      colunas: ["OS", "Data/Hora Entrada", "Setor OS", "Conjunto"], extrair: "Data de entrada desde 01/10/2026 até ontem, com uma linha por O.S" },
    { id: "historico", nome: "Portal · Ocorrências", fonte: "Portal de Disponibilidade", usa: "ic", varios: true, folga: 2, utc: true, data: ["CasoAbertoEm", "FechadaEm", "DataEntrega"],
      colunas: ["IdMovimentacaoAbertura", "CasoAbertoEm", "TempoAteAceite"], extrair: "Todos os chamados, desde 01/10/2026" },
    { id: "movimentacoes", nome: "Portal · Movimentações", fonte: "Lista Movimentacoes do Portal", usa: "ic", folga: 2, data: ["DataHora"],
      colunas: ["Evento", "StatusDe", "StatusPara", "DataHora"], extrair: "A lista inteira, exportada no mesmo dia do Portal, com a coluna Observacao" },
    { id: "revisoes", nome: "Revisões e tacógrafos", fonte: "Planilha de revisões pendentes", usa: "ic", folga: 2, aba: /^REVIS.*TACOGRAF/, titulo: true,
      colunas: ["PLACA", "STATUS ATUAL"], extrair: "A planilha de revisões pendentes do dia" },
    { id: "notasfiscais", nome: "Notas fiscais emitidas", fonte: "Planilha do financeiro", usa: "ic", folga: 6, aba: /^MARONI ?\+ ?TKS/, data: ["DATA EMISSÃO"],
      colunas: ["Número NF", "DATA EMISSÃO"], extrair: "A planilha com a aba MARONI + TKS" },
    { id: "sla", nome: "SLA das notas", fonte: "Portal de notas fiscais", usa: "c", varios: true, folga: 4, data: ["Entrou na etapa em"], semOriginal: true, limite: 1000,
      colunas: ["NF", "Chave de acesso", "Etapa atual", "Entrou na etapa em"], extrair: "Dezembro em diante. Se vier com 2.000 linhas, exportar em partes, por período, e enviar todas juntas" },
    { id: "b141", nome: "141 · Notas de entrada", fonte: "Rodopar", usa: "i", varios: true, folga: 4, data: ["DAT. REFER"],
      colunas: ["VR. NOTA", "Nº DOCTO.", "FORNECEDOR"], extrair: "Os lançamentos do mês, com todas as filiais" },
    { id: "caixinha", nome: "Caixinha", fonte: "Lista de solicitações de depósitos", usa: "i", varios: true, folga: 4, data: ["Criado"],
      colunas: ["Criado", "Classificação", "Finalidade", "Gestor", "Valor"], extrair: "A lista inteira" },
    { id: "abastecimentos", nome: "Abastecimentos", fonte: "Relatório de abastecimentos", usa: "i", varios: true, folga: 3, data: ["Data"],
      colunas: ["Cod Abastecimento", "Diferença Km"], extrair: "Desde setembro de 2026" },
    { id: "reabertura", nome: "Reabertura de O.S", fonte: "Lista de reabertura", usa: "i", folga: 4, data: ["Criado"],
      colunas: ["Criado", "Motivo", "Título", "Solicitante"], extrair: "A lista inteira" },
    { id: "perifericos", nome: "Custo de periféricos", fonte: "Planilha mensal", usa: "i", mensal: true, colunas: ["MÊS", "VALOR", "QTD", "TICKET MÉDIO"], extrair: "Só quando houver mês novo" },
    { id: "cameras", nome: "Câmeras com problemas", fonte: "Relação mensal", usa: "i", mensal: true, varios: true, colunas: ["PLACA", "FADIGA", "VIA", "CABINE"], extrair: "Só quando houver mês novo, com o mês no nome do arquivo" },
    { id: "osPowerBI", nome: "O.S em aberto · Power BI", fonte: "Power BI", usa: "i", opcional: true, colunas: ["ORDEM DE SERVIÇO", "DIAS PARADOS"], extrair: "Opcional" },
    { id: "oficina", nome: "706 · Oficina Interna", fonte: "Rodopar", usa: "ic", opcional: true, data: ["Data/Hora Entrada"], colunas: [], extrair: "Opcional: o 706 geral já traz a oficina" },
  ];
  const planilha = (id) => PLANILHAS.find((p) => p.id === id) || null;

  /* A linha do cabeçalho (entre as 15 primeiras) que tem todas as colunas pedidas; -1 = não é esta */
  function cabecalho(linhas, colunas) {
    const quer = colunas.map(norm);
    return quer.length ? (linhas || []).slice(0, 15).findIndex((l) => { const c = (l || []).map(norm); return quer.every((q) => c.includes(q)); }) : -1;
  }
  /* Só as abas que interessam: o leitor não perde tempo com as outras */
  function abasParaLer(nomes) {
    const n = nomes.map(norm), notas = planilha("notasfiscais").aba, rev = planilha("revisoes").aba;
    if (n.some((x) => notas.test(x))) return nomes.filter((_, i) => notas.test(n[i]));
    if (n.some((x) => rev.test(x))) return nomes.filter((_, i) => !/^(POSTOS|TK AUTORIZADOS|ANALISE)/.test(n[i]));
    return nomes;
  }
  /* Títulos que mudaram na planilha de origem (v1.15.3): { planilha: { título novo: o que o painel usa } }. O acerto é na abertura do
     arquivo, antes de tudo, para as duas abas lerem igual. Se a planilha já tem o título de sempre, nada muda. */
  const TITULOS = { notasfiscais: { "DATA EMISSÃO 2": "DATA EMISSÃO" } };
  function acertarTitulos(abas) {
    for (const [id, trocas] of Object.entries(TITULOS)) {
      const p = planilha(id);
      for (const [n, l] of Object.entries(abas)) {
        if (p.aba && !p.aba.test(norm(n))) continue;
        for (const [novo, usado] of Object.entries(trocas)) {
          const h = cabecalho(l, p.colunas.map((c) => (c === usado ? novo : c)));
          if (h >= 0 && cabecalho([l[h]], [usado]) < 0) l[h] = l[h].map((c) => (norm(c) === norm(novo) ? usado : c));
        }
      }
    }
    return abas;
  }
  /* Que planilha é esta? Pelas colunas; se nenhuma bate, pelo nome do arquivo (`peloNome`, a regra antiga). abas: { nome: linhas } */
  function reconhecer(arquivo, abas, peloNome) {
    for (const p of PLANILHAS) {
      if (!p.colunas.length) continue;
      const achou = Object.entries(abas).some(([n, l]) => (!p.aba || p.aba.test(norm(n))) && cabecalho(l, p.colunas) >= 0);
      if (achou) return p.id === "o706" && /OFICINA/.test(norm(arquivo)) ? "oficina" : p.id;
    }
    return peloNome || null;
  }

  /* De que dia até que dia a planilha vai. Data impossível (erro de digitação, ano 2063) não conta: nada depois de amanhã. */
  function periodo(id, arquivo, abas, agora) {
    const p = planilha(id), limite = agora + 2 * DIA;
    if (!p) return {};
    if (p.mensal) {
      const k = MESES.findIndex((m) => norm(arquivo).includes(m));
      if (id === "cameras") return k >= 0 ? { mesRef: k + 1 } : {};
      let ultimo = -1;   /* custo de periféricos: o último mês da tabela com algum valor */
      for (const l of Object.values(abas).flat()) {
        const m = (l || []).slice(0, 3).map((c) => MESES.indexOf(norm(c))).find((x) => x >= 0);
        if (m !== undefined && l.some((c) => typeof c === "number" && c > 0)) ultimo = Math.max(ultimo, m);
      }
      return ultimo >= 0 ? { mesRef: ultimo + 1 } : {};
    }
    if (p.titulo) {   /* revisões: a data de atualização fica no título */
      for (const [n, l] of Object.entries(abas)) {
        if (p.aba && !p.aba.test(norm(n))) continue;
        const h = cabecalho(l, p.colunas), t = (l || []).slice(0, Math.max(h, 1)).map((x) => (x || []).map((c) => String(c ?? "")).join(" ")).join(" ");
        const m = /\d\d?\/\d\d?\/\d{4}/.exec(t);
        if (m) return { ate: data(m[0]), linhas: l.length - h - 1 };
        return { linhas: l.length - h - 1 };
      }
      return {};
    }
    let de = Infinity, ate = -Infinity, linhas = 0, total = 0;
    for (const [n, l] of Object.entries(abas)) {
      if (p.aba && !p.aba.test(norm(n))) continue;
      const h = cabecalho(l, p.colunas.length ? p.colunas : planilha("o706").colunas);
      if (h < 0) continue;
      const c = l[h].map(norm), quais = (p.data || []).map((x) => c.indexOf(norm(x))).filter((i) => i >= 0);
      for (let r = h + 1; r < l.length; r++) {
        const x = l[r]; if (!x) continue;
        total++;
        let tem = false;
        quais.forEach((i, k) => {
          let t = data(x[i]); if (t === null) return;
          if (p.utc) t -= BRASILIA;
          if (t > limite) return;
          if (k === 0) { tem = true; if (t < de) de = t; }
          if (t > ate) ate = t;
        });
        if (tem) linhas++;
      }
    }
    /* Há um modelo do 706, com uma linha por item, em que as linhas têm uma coluna a mais que o título: tudo seria lido trocado */
    if ((id === "o706" || id === "oficina") && total > 20 && linhas < total / 2) return { problema: "este 706 vem com as colunas fora do lugar. Extraia o modelo com uma linha por O.S" };
    const cortada = p.limite && total && total % p.limite === 0 ? total : undefined;
    return Number.isFinite(ate) ? { de, ate, linhas, cortada } : { linhas };
  }

  /* O arquivo novo tira os antigos da mesma planilha: todos, se ela vem sempre inteira; ou os que ele cobre, se pode vir em partes. */
  function substitui(novo, velho) {
    if (novo.base !== velho.base) return false;
    const p = planilha(novo.base);
    if (!p || !p.varios) return true;
    if (p.mensal) return !!novo.mesRef && novo.mesRef === velho.mesRef;
    return velho.de != null && velho.ate != null && novo.de != null && velho.de >= novo.de - DIA && velho.ate <= novo.ate + DIA;
  }

  /* A conferência: uma linha por planilha, com o que foi enviado, de que dia até que dia e o que está errado.
     itens: [{ base, nome, de, ate, mesRef, data, aviso, cortada }]. Devolve { referencia, linhas: [{ ...planilha, situacao, motivo, de, ate, arquivos }] }.
     situacao: certa · atrasada (parou antes das outras) · parcial (serve em parte) · semdata (enviada numa versão antiga) · falta · opcional */
  function conferencia(itens, agora) {
    const de = new Map(PLANILHAS.map((p) => [p.id, itens.filter((i) => i.base === p.id)]));
    const limites = PLANILHAS.map((p) => {
      const l = de.get(p.id), a = l.map((i) => i.ate).filter((x) => x != null), d = l.map((i) => i.de).filter((x) => x != null);
      return { p, l, ate: a.length ? Math.max(...a) : null, de: d.length ? Math.min(...d) : null };
    });
    const vespera = dia(agora - 3 * HORA) - DIA, datas = limites.filter((x) => x.ate !== null && !x.p.opcional).map((x) => dia(x.ate));
    const referencia = datas.length ? Math.min(Math.max(...datas), Math.max(vespera, Math.min(...datas))) : null;
    const linhas = limites.filter((x) => !(x.p.opcional && !x.l.length)).map(({ p, l, ate, de: ini }) => {
      const r = { id: p.id, nome: p.nome, fonte: p.fonte, usa: p.usa, extrair: p.extrair, arquivos: l, de: ini, ate, mes: Math.max(0, ...l.map((i) => i.mesRef || 0)) || null };
      if (!l.length) return { ...r, situacao: p.mensal ? "opcional" : "falta", motivo: p.mensal ? "Só quando houver mês novo" : "Falta enviar" };
      if (ate !== null && referencia !== null && dia(ate) < referencia - p.folga * DIA) return { ...r, situacao: "atrasada", motivo: "Para em " + dd(ate) + "; as outras vão até " + dd(referencia) };
      if (p.id === "o706" && ini !== null && dia(ini) > INICIO_706 + 3 * DIA) return { ...r, situacao: "parcial", motivo: "Começa em " + dd(ini) + ": as O.S em aberto de antes disso não aparecem" };
      const cortada = l.map((i) => i.cortada).find(Boolean);
      if (cortada) return { ...r, situacao: "parcial", motivo: "Veio com " + cortada.toLocaleString("pt-BR") + " linhas, o limite da exportação: faltam notas" };
      const aviso = l.map((i) => i.aviso).find(Boolean);
      if (aviso) return { ...r, situacao: "parcial", motivo: "Não serve para a Campanha: " + aviso };
      if (!p.mensal && !p.opcional && ate === null) return { ...r, situacao: "semdata", motivo: "O período aparece depois do Recalcular" };
      if (p.id === "cameras" && !r.mes) return { ...r, situacao: "parcial", motivo: "Sem o mês no nome do arquivo, conta como o mês do envio" };
      return { ...r, situacao: "certa", motivo: "" };
    });
    return { referencia, linhas };
  }

  /* O nome de cada fonte no dados.json → a planilha */
  const FONTES = { 706: "o706", 141: "b141" };
  const daFonte = (k) => planilha(FONTES[k] || k);

  /* O Exportar compara o arquivo novo com o que está no ar. Devolve a lista do que ficaria pior; vazia = pode seguir calado.
     novo, noAr: { dados, campanha } (dados = o D do painel; campanha = o resultado da aba). `conf`: a conferência de agora. */
  function comparar(novo, noAr, conf) {
    const pior = [], faltam = [], ditas = new Set();   // ditas: planilhas já citadas, para não repetir na segunda lista
    const a = novo.dados, b = noAr.dados;
    const mesmoMes = a && b && a.fim_iso.slice(0, 7) === b.fim_iso.slice(0, 7);
    if (a && b && a.fim_iso < b.fim_iso) { pior.push("Indicadores: dados até " + a.ate + " (no ar: " + b.ate + ")"); ditas.add("o706"); }   // a data do painel é a do 706
    if (mesmoMes) {
      const sumiu = [], velha = [];
      for (const [k, nome] of Object.entries(b.fontes || {})) {
        const p = daFonte(k);
        if (!nome || !p || p.id === "oficina" || p.id === "osPowerBI") continue;
        if (!(a.fontes || {})[k]) { sumiu.push(p.nome); ditas.add(p.id); continue; }
        const x = (a.fontes_ate || {})[p.id], y = (b.fontes_ate || {})[p.id];
        if (!x || !y || x >= y || ditas.has(p.id)) continue;
        ditas.add(p.id);
        velha.push(p.nome + " até " + ddaa(Date.parse(x)) + " (no ar: " + ddaa(Date.parse(y)) + ")");
      }
      if (sumiu.length) pior.push("Planilhas que o painel no ar tem e este arquivo não: " + sumiu.join(", "));
      velha.forEach((t) => pior.push(t));
      const some = Object.keys(b.areas || {}).filter((k) => !(a.areas || {})[k]);
      if (some.length) pior.push(some.length === 1 ? "Uma área do painel deixaria de aparecer" : some.length + " áreas do painel deixariam de aparecer");
    }
    const c = novo.campanha, d = noAr.campanha;
    if (c && d) {
      if (c.corte < d.corte) pior.push("Campanha: dados até " + ddaa(c.corte) + " (no ar: " + ddaa(d.corte) + ")");
      if (d.fechada && !c.fechada) pior.push("Campanha: a que está no ar foi fechada em " + ddaa(d.fechada.em) + ", e esta está aberta");
      const tinha = (d.bases || []).filter((x) => !x.falta).map((x) => x.id), sem = (c.bases || []).filter((x) => x.falta && tinha.includes(x.id)).map((x) => x.nome);
      if (sem.length) pior.push("Campanha sem: " + sem.join(", "));
    }
    for (const l of conf ? conf.linhas : []) if ((l.situacao === "falta" || l.situacao === "atrasada") && !ditas.has(l.id)) faltam.push(l.nome + (l.situacao === "atrasada" ? " (para em " + dd(l.ate) + ")" : ""));
    return { pior, faltam };
  }

  const API = { VERSAO, PLANILHAS, planilha, norm, data, abasParaLer, acertarTitulos, reconhecer, periodo, substitui, conferencia, comparar, dd, ddaa, isoDia, MESES };
  raiz.ARQUIVOS = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);

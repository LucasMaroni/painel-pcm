/**
 * painel-calculo.js — o cálculo do Painel de Indicadores dos líderes (Reunião Estratégica).
 *
 * Até 18/11 era o gerar_painel.py (Python, na máquina de quem atualizava), e o ADMIN enviava o HTML pronto.
 * Desde então (decisão da gerência) as bases ficam na pasta "Controle de Disponibilidade/Painel PCM/Arquivos Painel"
 * do SharePoint e o PORTAL calcula, com as MESMAS regras, linha por linha do Python (conferido contra ele com as
 * bases de 18/11: tools/paridade-painel.mjs). Trocou o arquivo, a próxima abertura do painel já usa.
 *
 * Script clássico e PURO: sem DOM e sem rede. Recebe as planilhas já lidas pelo SheetJS (linhas = matriz, com
 * as datas como número de série do Excel) e devolve o `D` que o painel (painel/painel-indicadores.html) desenha.
 * Exporta window.PAINEL_CALCULO (navegador) e module.exports (testes, tools/).
 *
 * DATAS: tudo em "ms ingênuo": o relógio da planilha lido como se fosse UTC, sem fuso (é o que o pandas faz).
 * Por isso só se usam os getters UTC aqui dentro.
 *
 * Nenhum nome de pessoa, CPF ou dado bancário vai para o painel além dos que o Python já levava (aprovador e
 * solicitante do Caixinha, colaborador da oficina).
 */
(function (raiz) {
  "use strict";

  // ─── Configuração (o que os gestores informam; era o topo do gerar_painel.py) ───────────────────
  // Meta do tempo de aceite S.O.S (S.O.S, documento oficial de 17/11): 20 min; QUANDO o time chegar a 20 min,
  // mantém 15 dias e depois -5 min a cada 15 dias, até 10 min. inicio = "AAAA-MM-DD" em que chegou; null = ainda não.
  const META_ACEITE_SOS = { inicio: null, de: 20, ate: 10, passo: 5, dias: 15 };
  // Configuração protegida (v1.8.0): projetos do PCM, aprovadores da Caixinha e marca das placas que não aparecem em
  // nenhuma 706 não ficam no código, que é público. Vêm do dados.json criptografado, por `configurar`.
  // Projeto com prazo e sem status = "Em desenvolvimento". Marca: quando a 706 tem a placa, vale a 706.
  let CFG = null;
  function configurar(c) { CFG = c; }
  function cfg() {
    if (!CFG) throw new Error("Falta a configuração do painel (aprovadores, marcas e projetos), que vem do dados.json publicado.");
    return CFG;
  }
  const CAIXINHA_DESDE = "2026-01-01";   // gráfico Caixinha por mês: daqui, no máximo os últimos 12 meses
  const MARCAS_CAMINHAO = new Set(["SCANIA", "VOLVO", "VOLKSWAGEN", "MERCEDES BENZ", "IVECO", "FIAT", "RENAULT", "DAF", "FORD", "INTERNATIONAL"]);
  const SETOR = {
    sos: "MANUTENÇÃO EXTERNA S.O.S", oficina: "OFICINA INTERNA", carretas: "MANUTENÇÃO CARRETAS",
    concessionarias: "MANUTENÇÃO EXTERNA CONCESSIONÁRIAS", sinistro: "SINISTRO", perifericos: "PERIFÉRICOS",
  };
  const SETORES_BI = new Set([
    "check list", "cws scania", "manutencao carretas", "manutencao de thermo king",
    "manutencao externa concessionarias", "manutencao externa outras oficinas",
    "manutencao externa s.o.s", "manutencao tacografos", "oficina interna",
    "perifericos", "revisoes caminhoes concessionarias", "sinistro",
    "tenda mercedes", "semi-novos",
  ]);
  const FAIXAS = [["Até 4 h", 0, 4], ["4 a 24 h", 4, 24], ["1 a 3 dias", 24, 72], ["Mais de 3 dias", 72, 1e9]];
  const FAIXAS_ABERTA = [["Até 1 dia", 24], ["1 a 3 dias", 72], ["3 a 7 dias", 168], ["7 a 15 dias", 360],
    ["15 a 30 dias", 720], ["Mais de 30 dias", Infinity]];
  const KM_MAX_TRECHO = 5000;
  const STATUS_PREV = ["CRÍTICO", "EM ATRASO", "ANTECIPAÇÃO"];
  const SITUACAO_AG = { "AGENDADO": "Agendado", "EM SERVIÇO": "Em serviço", "AGENDAR": "A agendar",
    "AGUARDANDO RETORNO OP": "Aguardando operação", "SEM PREVISÃO": "Sem previsão", "CANCELADO": "Cancelado" };
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const TIPOS_REVISAO = ["Revisão", "Tacógrafo", "Thermo King"];

  // ─── Utilidades (as mesmas do Python) ────────────────────────────────────────────────────────────
  const vazio = (v) => v === null || v === undefined || (typeof v === "number" && Number.isNaN(v));
  const DIA = 86400000;
  function norm(t) {
    return String(vazio(t) ? "nan" : t).normalize("NFKD").replace(/[^\x00-\x7f]/g, "").toLowerCase().split(/\s+/).filter(Boolean).join(" ");
  }
  const txt = (v) => (vazio(v) ? "" : String(v).split(/\s+/).filter(Boolean).join(" ").toUpperCase());
  const str = (v) => (vazio(v) ? "nan" : String(v));
  const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s);       // str.capitalize
  const titulo = (s) => String(s).toLowerCase().replace(/[\p{L}\p{N}]+/gu, (w) =>     // str.title
    w.replace(/^\P{L}*\p{L}/u, (x) => x.toUpperCase()));
  const num = (v) => {
    if (vazio(v) || v === "" || typeof v === "boolean") return null;
    const n = typeof v === "number" ? v : Number(String(v).trim());
    return Number.isFinite(n) ? n : null;
  };
  /** round(x, 2) do Python: correto sobre o valor binário; empate exato vai para o par. */
  function r2(v) {
    if (vazio(v) || !Number.isFinite(v)) return null;
    const mil = v * 1000;
    if (Number.isInteger(v * 8) && Number.isInteger(mil) && Math.abs(mil) % 10 === 5) {
      const base = Math.floor(v * 100), par = base % 2 === 0 ? base : base + 1;
      return par / 100;
    }
    return Number(v.toFixed(2));
  }
  function cmp(atual, anterior) {
    if (atual === null || atual === undefined || anterior === null || anterior === undefined || anterior === 0) return null;
    return r2(100 * (atual - anterior) / anterior);
  }
  const soma = (xs, f) => xs.reduce((s, x) => s + f(x), 0);
  const media = (vs) => (vs.length ? soma(vs, (v) => v) / vs.length : null);
  function mediana(vs) {
    if (!vs.length) return null;
    const s = [...vs].sort((a, b) => a - b), m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  /** value_counts(): maior contagem primeiro; empate na ordem em que apareceu. */
  function contar(vals) {
    const m = new Map();
    for (const v of vals) m.set(v, (m.get(v) || 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }
  /** groupby + sort_values(desc): maior valor primeiro; empate pela chave. */
  function agrupar(lista, chave, ini) {
    const m = new Map();
    for (const x of lista) {
      const k = chave(x);
      if (vazio(k)) continue;                  // groupby descarta chave vazia
      if (!m.has(k)) m.set(k, ini());
      m.get(k).push(x);
    }
    return m;
  }

  // ─── Datas ("ms ingênuo") ────────────────────────────────────────────────────────────────────────
  /** Data da planilha → ms. Número = série do Excel; Date; texto dd/mm/aaaa [hh:mm[:ss]] ou ISO. */
  function data(v) {
    if (vazio(v) || v === "") return null;
    if (typeof v === "number") return Math.round((v - 25569) * DIA);
    if (v instanceof Date) return Number.isFinite(v.getTime()) ? Date.UTC(v.getFullYear(), v.getMonth(), v.getDate(), v.getHours(), v.getMinutes(), v.getSeconds()) : null;
    const s = String(v).trim();
    let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
    if (m) return Date.UTC(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
    m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
    if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
    return null;
  }
  const D_ = (ms) => new Date(ms);
  const diaDe = (ms) => Math.floor(ms / DIA) * DIA;                       // normalize()
  const semana = (ms) => (D_(ms).getUTCDay() + 6) % 7;                    // weekday(): segunda = 0
  const ano = (ms) => D_(ms).getUTCFullYear();
  const mesN = (ms) => D_(ms).getUTCMonth() + 1;
  const diaN = (ms) => D_(ms).getUTCDate();
  const inicioMes = (ms) => Date.UTC(ano(ms), mesN(ms) - 1, 1);
  const somaMeses = (ms, k) => Date.UTC(ano(ms), mesN(ms) - 1 + k, 1);
  const p2 = (n) => String(n).padStart(2, "0");
  const fDM = (ms) => `${p2(diaN(ms))}/${p2(mesN(ms))}`;
  const fDMA = (ms) => `${fDM(ms)}/${ano(ms)}`;
  const fISO = (ms) => `${ano(ms)}-${p2(mesN(ms))}-${p2(diaN(ms))}`;
  const fAM = (ms) => `${ano(ms)}-${p2(mesN(ms))}`;
  const fHM = (ms) => `${p2(D_(ms).getUTCHours())}:${p2(D_(ms).getUTCMinutes())}`;
  const fISOs = (ms) => `${fISO(ms)}T${fHM(ms)}:${p2(D_(ms).getUTCSeconds())}`;
  const fGerado = (d) => `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}`;   // Date real, hora local
  const maxDe = (vs) => vs.reduce((m, v) => (v !== null && (m === null || v > m) ? v : m), null);
  const minDe = (vs) => vs.reduce((m, v) => (v !== null && (m === null || v < m) ? v : m), null);

  // ─── Planilhas → linhas ──────────────────────────────────────────────────────────────────────────
  /** Matriz (SheetJS header:1) → objetos, com o cabeçalho na linha `h` (o header= do pandas). */
  function objetos(linhas, h = 0, nomeCol = (c) => String(c ?? "").trim()) {
    const cab = (linhas[h] || []).map(nomeCol);
    const out = [];
    for (let i = h + 1; i < linhas.length; i++) {
      const l = linhas[i] || [];
      if (!l.some((c) => !vazio(c) && c !== "")) continue;
      const o = {};
      cab.forEach((c, j) => { if (c && !(c in o)) o[c] = vazio(l[j]) || l[j] === "" ? null : l[j]; });
      out.push(o);
    }
    return out;
  }
  const porData = (arqs) => [...arqs].sort((a, b) => (a.mtime || 0) - (b.mtime || 0));
  /** Junta os arquivos (do mais antigo ao mais novo) sem repetir a chave: vale o arquivo mais novo. */
  function semRepetir(listas, chave) {
    const m = new Map();
    for (const l of listas) for (const x of l) { const k = chave(x); if (m.has(k)) m.delete(k); m.set(k, x); }
    return [...m.values()];
  }

  // ---------------- Leitura (cada uma = a ler_* do Python) ----------------
  /**
   * @param oficina  o 706 que a gerência exporta todo dia SÓ com a Oficina Interna (18/11). Os 706 do Power BI (fluxo
   *   n8n) não trazem o mecânico: o "Funcionario" do BI é o responsável pela O.S. Por isso, nas O.S da Oficina
   *   Interna, vale este arquivo (entra por último, por cima do BI). Linha de outro setor nele é ignorada; O.S da
   *   oficina que só o BI tem continua (sem mecânico).
   */
  // Linha do cabeçalho do 706: cada mês pode vir com linhas de título diferentes; acha pela coluna, com 1 como padrão
  function cab706(linhas) {
    const i = (linhas || []).slice(0, 8).findIndex((l) => (l || []).some((c) => String(c ?? "").trim() === "Data/Hora Entrada"));
    return i < 0 ? 1 : i;
  }
  function ler706(arqs, oficina) {
    if ((!arqs || !arqs.length) && !oficina) throw new Error("Nenhum arquivo 706 na pasta Arquivos Painel.");
    const listas = porData(arqs || []).map((a) => objetos(a.linhas, cab706(a.linhas)).filter((x) => num(x["Filial OS"]) === 1));
    if (oficina) listas.push(objetos(oficina.linhas, cab706(oficina.linhas)).filter((x) => num(x["Filial OS"]) === 1 && str(x["Setor OS"]).trim() === SETOR.oficina));
    return semRepetir(listas, (x) => str(x.OS)).map((x) => {
      const abertura = data(x["Data/Hora Entrada"]), enc = data(x["Data Encerramento"]);
      const marca = str(x.Marca).toUpperCase().trim(), modelo = str(x.Modelo).toUpperCase();
      const mecTxt = vazio(x["Funcionário Cadastro"]) ? "NAN" : String(x["Funcionário Cadastro"]).split(/\s+/).filter(Boolean).join(" ").toUpperCase();
      return {
        OS: num(x.OS), abertura, enc, setor: str(x["Setor OS"]).trim(), cancelada: x["Situação Item"] === "Cancelado",
        desistencia: str(x.Conjunto).trim().toUpperCase() === "DESISTÊNCIA",
        retiradaPeca: /^(77\s*)?RETIRADA DE PE/i.test(str(x.Conjunto).trim()),   // o 706 de hoje traz o nome sem o código (v1.15.0)
        semirreboque: !MARCAS_CAMINHAO.has(marca) && (x["Tipo Veiculo"] === "CARRETA" || /\bSR|SEMI|REBOQUE/.test(modelo)),
        horas: abertura !== null && enc !== null ? (enc - abertura) / 3600000 : null,
        mec: ["", "NAN", "NONE"].includes(mecTxt) ? null : mecTxt,
        servico: str(x["Servicos Solicitados"]).trim(),
        Classificacao: vazio(x.Classificacao) ? null : x.Classificacao, Total: x.Total,
        Placa: vazio(x.Placa) ? null : x.Placa, Conjunto: x.Conjunto,
        Marca: ["", "NAN", "NONE"].includes(marca) ? null : marca,
      };
    });
  }

  function ler141(arq) {
    if (!arq) return null;
    const h = arq.linhas.findIndex((l) => (l || []).some((c) => String(c ?? "").trim() === "VR. NOTA"));
    if (h < 0) return null;
    return objetos(arq.linhas, h).filter((n) => !vazio(n["Nº DOCTO."]) && !vazio(n.FORNECEDOR));
  }

  function lerCaixinha(arqs) {
    if (!arqs || !arqs.length) return null;
    const listas = porData(arqs).map((a) => objetos(a.linhas, 0));
    const aprov = new Map(cfg().aprovadores.map((a) => [norm(a), a]));
    return semRepetir(listas, (x) => str(x.ID))
      .filter((x) => x.Status === "Pago" && aprov.has(norm(x.Gestor)) && norm(x["Classificação"]) === "despesa de veiculo")
      .map((x) => {
        const f = norm(x.Finalidade);
        return { criado: data(x.Criado), valor: num(x.Valor) || 0, aprovador: aprov.get(norm(x.Gestor)),
          solicitante: nomeCurto(x.Solicitante),
          grupo: f.includes("corretiva") ? "Corretiva" : f.includes("preventiva") ? "Preventiva" : "Socorro, guincho e outros" };
      });
  }

  const MESES_NUM = new Map(MESES.map((m, i) => [norm(m), i + 1]));
  /* A planilha traz só o nome do mês. O ano sai do mês mais recente do 706 (`iniRecente`), e não do mês que está sendo
     calculado: senão, ao recalcular janeiro, os meses de fevereiro em diante viravam do ano anterior (v1.8.0). */
  function lerPerifericos(arq, iniRecente) {
    if (!arq) return null;
    const d = arq.linhas;
    const topo = d.slice(0, 2).flat().map((v) => norm(vazio(v) ? "" : v)).join(" ");
    if (!topo.includes("sos") || !topo.includes("manutencao")) return null;
    const out = [];
    for (const r of d) {
      const k = MESES_NUM.get(norm((r || [])[0] ?? ""));
      if (!k) continue;
      const a = k <= mesN(iniRecente) ? ano(iniRecente) : ano(iniRecente) - 1;
      out.push({ mes: `${a}-${p2(k)}`, sos_v: num(r[1]), sos_n: num(r[2]), man_v: num(r[4]), man_n: num(r[5]) });
    }
    return out.sort((a, b) => (a.mes < b.mes ? -1 : 1));
  }

  /**
   * Notas fiscais (v1.14.0, 22/12): só a planilha Notas Fiscais Emitidas (QIVE, aba MARONI + TKS). Emitidas = as linhas;
   * recebidas pelo Fiscal = STATUS NF "LANÇADO" (decisão de 22/12: na planilha, LANÇADO quer dizer RECEBIDO PELO FISCAL).
   * O relatório SLA e o 141 não entram mais nesta área.
   * Nota repetida na planilha (mesmo número, CNPJ e emissão) conta uma vez, como na Campanha (23/12/2026).
   */
  const numeroNF = (v) => { const m = String(v ?? "").replace(/[.\s]/g, "").match(/\d+/); return m ? m[0].replace(/^0+/, "") : ""; };   // "000.222.344", "104/26"
  const soDigitos = (v) => String(v ?? "").replace(/\D/g, "").replace(/^0+/, "");
  function valorNF(v) {   // "R$ 6,021.19 " (como a QIVE exporta) ou "6.021,19"
    if (typeof v === "number") return v;
    const s = String(v ?? "").replace(/[^\d,.-]/g, "");
    return num(s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, ""));
  }
  function lerNotasFiscais(arq) {
    if (!arq) return null;
    const cab = (arq.linhas[0] || []).map((c) => String(c ?? "").trim());
    if (!cab.includes("Número NF") || !cab.includes("DATA EMISSÃO")) return null;
    const comStatus = cab.includes("STATUS NF"), vistas = new Set();
    return objetos(arq.linhas, 0).map((x) => ({
      num: numeroNF(x["Número NF"]), nf: String(x["Número NF"] ?? "").trim(),
      emitente: String(x["Nome Emitente"] ?? "").replace(/&amp;/gi, "&").trim().toUpperCase(), cnpj: soDigitos(x["CNPJ Emitente"]),
      valor: valorNF(x["Valor Qive"]), emissao: data(x["DATA EMISSÃO"]),
      dest: soDigitos(x["CNPJ Destinatário"]), empresa: String(x["Empresa Destinatária"] ?? "").trim() || "Sem empresa",
      // null = planilha sem a coluna STATUS NF (não dá para dizer se foi recebida)
      recebida: comStatus ? norm(x["STATUS NF"]) === "lancado" : null,
    })).filter((x) => x.num && x.emissao !== null).map((x) => {
      const k = [soDigitos(x.nf), x.cnpj, x.emissao].join("|"), repetida = vistas.has(k);
      vistas.add(k);
      return { ...x, repetida };
    });
  }

  /* `entregue` (nome mantido nos campos do resultado) = recebida pelo Fiscal: STATUS NF "LANÇADO" na planilha. */
  function cruzarNotas(emitidas, periodosPainel, iniMes, ultimoDia) {
    const comStatus = emitidas.some((e) => e.recebida !== null);
    const entregas = comStatus || null;
    const notas = emitidas.filter((e) => !e.repetida).map((e) => ({ ...e, entregue: e.recebida === true })), repetidas = emitidas.filter((e) => e.repetida);
    const emP = (l, a, b) => l.filter((x) => x.emissao >= a && x.emissao < b);
    const resumo = (l) => { const entregues = l.filter((x) => x.entregue).length; return { total: l.length, entregues, pendentes: l.length - entregues }; };
    const iniAnt = inicioMes(iniMes - DIA);
    // O mês vai até a última emissão da planilha, mesmo que o 706 pare antes: o total do mês bate com a planilha.
    const fimMes = somaMeses(iniMes, 1);
    const ultNF = maxDe(emP(notas, iniMes, fimMes).map((x) => diaDe(x.emissao)));
    const ultimo = ultNF !== null && ultNF > ultimoDia ? ultNF : ultimoDia;
    const periodos = ultimo === ultimoDia ? periodosPainel : montarPeriodos(iniMes, ultimo);
    const dd = (n) => String(n).padStart(2, "0"), mesAnt = dd(D_(iniAnt).getUTCMonth() + 1);
    const out = {};
    periodos.forEach((p, i) => {
      const l = emP(notas, p.ini, p.fim), r = resumo(l);
      // Mês: o mesmo trecho do mês anterior, sem passar do fim dele (dezembro até 31 × novembro até 30).
      const ant = p.id === "mes" ? [iniAnt, Math.min(iniAnt + (p.fim - p.ini), iniMes)] : i > 0 ? [periodos[i - 1].ini, periodos[i - 1].fim] : null;
      const la = ant ? emP(notas, ant[0], ant[1]) : [];
      const ra = la.length ? resumo(la) : null;
      const fora = l.filter(foraDaRegra), foraAnt = la.filter(foraDaRegra);
      const dias = [];
      for (let d = p.ini; d < Math.min(p.fim, ultimo + DIA); d += DIA) {
        const ld = l.filter((x) => diaDe(x.emissao) === d);
        dias.push({ dia: fDM(d), total: ld.length, entregues: ld.filter((x) => x.entregue).length, pendentes: ld.filter((x) => !x.entregue).length });
      }
      out[p.id] = {
        ...r, repetidas: emP(repetidas, p.ini, p.fim).length, pctEntregue: r.total ? r2(100 * r.entregues / r.total) : null, comEntregas: !!entregas, fonte: "status",
        faixa: fDM(p.ini) + " a " + fDM(Math.min(p.fim, ultimo + DIA) - DIA),
        rotAnt: p.id === "mes" ? "01 a " + dd(D_(ant[1] - DIA).getUTCDate()) + "/" + mesAnt : i > 0 ? periodos[i - 1].rotulo : null,
        var_total: ra ? cmp(r.total, ra.total) : null, var_entregues: ra && entregas ? cmp(r.entregues, ra.entregues) : null,
        var_pendentes: ra && entregas ? cmp(r.pendentes, ra.pendentes) : null, dias,
        fora: fora.length, foraEntregues: entregas ? fora.filter((x) => x.entregue).length : null,
        pctFora: r.total ? r2(100 * fora.length / r.total) : null, var_fora: ra ? cmp(fora.length, foraAnt.length) : null,
      };
    });
    return out;
  }

  /* Regra de prazo (comunicado de datas de pagamento): emissão de 01 a 12 paga dia 12 do mês seguinte, de 13 a 25 paga
     dia 28 do mês seguinte, de 26 a 31 é recusada. Vale o dia da EMISSÃO. Fora da regra = emitida de 26 a 31. */
  const DIA_LIMITE_PRAZO = 25;
  function foraDaRegra(x) { return D_(x.emissao).getUTCDate() > DIA_LIMITE_PRAZO; }

  /* Histórico dos últimos meses (até o mês do painel) e os emitentes com mais notas fora da regra nesses meses. */
  function regraPrazo(emitidas, iniMes, meses = 6) {
    const entregas = emitidas.some((e) => e.recebida !== null) || null;
    const notas = emitidas.filter((e) => !e.repetida).map((e) => ({ ...e, entregue: e.recebida === true }));
    const primeira = minDe(notas.map((x) => x.emissao));
    if (primeira === null) return null;
    let ini = somaMeses(iniMes, -(meses - 1));
    if (ini < inicioMes(primeira)) ini = inicioMes(primeira);
    const historico = [], janela = [];
    for (let m = ini; m <= iniMes; m = somaMeses(m, 1)) {
      const l = notas.filter((x) => x.emissao >= m && x.emissao < somaMeses(m, 1));
      const f = l.filter(foraDaRegra);
      const ultDia = maxDe(l.map((x) => D_(x.emissao).getUTCDate()));
      const dt = D_(m);
      historico.push({ mes: MESES[dt.getUTCMonth()].slice(0, 3) + "/" + String(dt.getUTCFullYear()).slice(2),
        nome: MESES[dt.getUTCMonth()], total: l.length, fora: f.length,
        foraEntregues: entregas ? f.filter((x) => x.entregue).length : null,
        pctFora: l.length ? r2(100 * f.length / l.length) : null,
        // Mês que ainda não chegou ao dia 26 na planilha: o número de fora da regra ainda não diz nada.
        emAndamento: ultDia === null || ultDia <= DIA_LIMITE_PRAZO });
      janela.push(...f);
    }
    const porEmitente = new Map();
    for (const x of janela) {
      const k = x.emitente;   // pelo nome: as filiais do mesmo fornecedor (CNPJs diferentes) somam juntas
      const o = porEmitente.get(k) || { emitente: x.emitente, n: 0, entregues: 0 };
      o.n++; if (x.entregue) o.entregues++;
      porEmitente.set(k, o);
    }
    const emitentes = [...porEmitente.values()].sort((a, b) => b.n - a.n || a.emitente.localeCompare(b.emitente)).slice(0, 10);
    return { historico, emitentes, totalFora: janela.length, comEntregas: !!entregas,
      faixa: historico.length ? historico[0].nome + " a " + historico[historico.length - 1].nome : null };
  }

  function lerAbastecimentos(arqs) {
    if (!arqs || !arqs.length) return null;
    const listas = porData(arqs).map((a) => objetos(a.linhas, 0));
    const todos = semRepetir(listas, (x) => str(x["Cod Abastecimento"])).map((x) => ({
      data: data(x.Data), km: num(x["Diferença Km"]), placa: txt(x.Placa).replace(/[^A-Z0-9]/g, "") }));
    const ok = todos.filter((x) => !(x.data === null || x.km === null || x.km < 0 || x.km > KM_MAX_TRECHO || x.placa === ""));
    return { linhas: ok, fora: todos.length - ok.length };
  }

  /**
   * Câmeras com problema (Periféricos). Desde 18/11 o arquivo tem nome fixo ("CAMERAS COM PROBLEMAS.xlsx") e é a
   * relação do mês em que foi trocado (decisão da gerência): o mês vem do nome, se tiver, senão da data do arquivo
   * no SharePoint. Os meses anteriores ficam no histórico guardado pelo portal (`hist`), para a comparação.
   */
  /** "AAAA-MM" do mês escrito no nome do arquivo (OUTUBRO...), sem ano: até o mês de referência é do mesmo ano. */
  function mesDoNome(nome, refMs) {
    const k = [...MESES_NUM.entries()].find(([n]) => norm(nome).includes(n));
    return k ? `${k[1] <= mesN(refMs) ? ano(refMs) : ano(refMs) - 1}-${p2(k[1])}` : null;
  }
  function lerCameras(arqs, iniMes, hist) {
    const meses = new Map((hist || []).map((m) => [m.mes, m]));
    for (const a of porData(arqs || [])) {
      // a.mes: o mês que o nome ORIGINAL trazia quando foi enviado pelo portal (gravado com o nome fixo).
      const mes = a.mes || mesDoNome(a.nome, iniMes) || (a.mtime ? fAM(a.mtime) : null);
      if (!mes) continue;
      const d = objetos(a.linhas, 0, txt).filter((x) => txt(x.PLACA) !== "");
      if (!d.length && !(a.linhas[0] || []).map(txt).includes("PLACA")) continue;
      const cols = new Set((a.linhas[0] || []).map(txt));
      const contagem = (col, rot) => contar(d.map((x) => txt(x[col]))).filter(([x]) => x).map(([x, n]) => ({ rot: rot(x), n }));
      meses.set(mes, {
        mes, n: new Set(d.map((x) => txt(x.PLACA))).size,
        cameras: ["FADIGA", "VIA", "CABINE"].filter((c) => cols.has(c)).map((c) => ({ rot: cap(c), n: d.filter((x) => txt(x[c]) !== "OK").length })),
        problemas: cols.has("PROBLEMA") ? contagem("PROBLEMA", cap) : [],
        operacoes: cols.has("OPERAÇÃO") ? contagem("OPERAÇÃO", nomeOperacao) : [],
      });
    }
    return [...meses.values()].sort((a, b) => (a.mes < b.mes ? -1 : 1));
  }

  // ─── Planilha de Revisões no formato "REVISÕES PENDENTES" (18/11, pedido da gerência) ────────────────
  // Abas: "REVISÕES E TACÓGRAFOS" (as pendências de revisão e de tacógrafo juntas, separadas por SERVIÇOS A
  // REALIZAR; uma linha de título antes do cabeçalho), "THERMO KING" (idem), "REALIZADOS" (desde fevereiro) e
  // "HISTORICO DE AGENDAMENTOS" (cancelado = linha com MOTIVO CANCELAMENTO). "POSTOS HOMOLOGADOS" não é lida.
  // Vira as mesmas cinco listas do formato antigo (Cavalos, Tacógrafo, Thermo King, Realizados, Cancelados):
  // os indicadores de Revisões não mudam.
  const abaPorNome = (abas, nome) => { const k = Object.keys(abas || {}).find((n) => txt(n) === txt(nome)); return k ? abas[k] : null; };
  /** Linhas da aba com o cabeçalho na linha (entre as 6 primeiras) que tem a coluna PLACA. A aba THERMO KING de dez/2026
      traz a placa em CARRETA. Aba preenchida sem nenhuma das duas é erro: antes virava zero calado (v1.8.2). */
  function tabelaRevisoes(linhas, aba) {
    const acha = (c) => (linhas || []).slice(0, 6).findIndex((l) => (l || []).map(txt).includes(c));
    const placa = acha("PLACA") >= 0 ? "PLACA" : "CARRETA", h = acha(placa);
    if (h < 0) {
      if ((linhas || []).filter((l) => (l || []).filter((c) => !vazio(c)).length > 1).length > 1) throw new Error(`A aba ${aba} da planilha de revisões não tem a coluna PLACA.`);
      return { d: [], cab: new Set() };
    }
    if (placa !== "PLACA") linhas = linhas.map((l, i) => (i === h ? l.map((c) => (txt(c) === placa ? "PLACA" : c)) : l));
    return { d: objetos(linhas, h, txt).filter((x) => !vazio(x.PLACA)), cab: new Set(linhas[h].map(txt)) };
  }
  function prepararRevisoes({ d, cab }, tipo) {
    for (const c of ["OPERAÇÃO", "STATUS ATUAL", "STATUS", "SERVIÇOS A REALIZAR", "LOCAL PARA REVISÃO", "LOCAL"]) {
      if (cab.has(c)) d.forEach((x) => { x[c] = txt(x[c]); });
    }
    // Grafias da planilha nova ("SEM PREVISÃP", "SEM PREVIÇO") contam como SEM PREVISÃO.
    d.forEach((x) => { if (/^SEM PREVI/.test(x.STATUS || "")) x.STATUS = "SEM PREVISÃO"; });
    const colData = cab.has("DATA ENTRADA") ? "DATA ENTRADA" : "DATA ENTRA";
    const mapa = { "REVISÃO": "Revisão", "TACÓGRAFO": "Tacógrafo", "THERMO KING": "Thermo King" };
    d.forEach((x) => { x.entrada = data(x[colData]); x.tipo = tipo || mapa[x["SERVIÇOS A REALIZAR"]] || "Outros"; });
    return d;
  }
  function lerRevisoesPendentes(abas) {
    const pend = prepararRevisoes(tabelaRevisoes(abaPorNome(abas, "REVISÕES E TACÓGRAFOS"), "REVISÕES E TACÓGRAFOS"), null);
    const hist = prepararRevisoes(tabelaRevisoes(abaPorNome(abas, "HISTORICO DE AGENDAMENTOS"), "HISTORICO DE AGENDAMENTOS"), null);
    return {
      "Cavalos": pend.filter((x) => x.tipo === "Revisão"),
      "Tacógrafo": pend.filter((x) => x.tipo === "Tacógrafo"),
      "Thermo King": prepararRevisoes(tabelaRevisoes(abaPorNome(abas, "THERMO KING"), "THERMO KING"), "Thermo King"),
      "Realizados": prepararRevisoes(tabelaRevisoes(abaPorNome(abas, "REALIZADOS"), "REALIZADOS"), null),
      "Cancelados": hist.filter((x) => { const m = txt(x["MOTIVO CANCELAMENTO"]); return m !== "" && m !== "-"; }),
    };
  }

  function lerRevisoes(arq) {
    if (!arq) return null;
    if (abaPorNome(arq.abas, "REVISÕES E TACÓGRAFOS")) return lerRevisoesPendentes(arq.abas);
    const abas = {};
    for (const [aba, tipo] of [["Cavalos", "Revisão"], ["Tacógrafo", "Tacógrafo"], ["Thermo King", "Thermo King"], ["Realizados", null], ["Cancelados", null]]) {
      const linhas = arq.abas[aba];
      if (!linhas) throw new Error(`A planilha de revisões não tem a aba ${aba}.`);
      let d = objetos(linhas, 0, txt).filter((x) => !vazio(x.PLACA));
      const cab = new Set((linhas[0] || []).map(txt));
      for (const c of ["OPERAÇÃO", "STATUS ATUAL", "STATUS", "SERVIÇOS A REALIZAR", "LOCAL PARA REVISÃO", "LOCAL"]) {
        if (cab.has(c)) d.forEach((x) => { x[c] = txt(x[c]); });
      }
      const colData = cab.has("DATA ENTRADA") ? "DATA ENTRADA" : "DATA ENTRA";
      const mapa = { "REVISÃO": "Revisão", "TACÓGRAFO": "Tacógrafo", "THERMO KING": "Thermo King" };
      d.forEach((x) => { x.entrada = data(x[colData]); x.tipo = tipo || mapa[x["SERVIÇOS A REALIZAR"]] || "Outros"; });
      abas[aba] = d;
    }
    return abas;
  }

  // ---------------- Nomes ----------------
  function nomeOperacao(s) {
    const fixos = { "FROTA ES": "Frota ES", "CDA": "CDA", "BAU AVULSO": "Baú avulso", "LOCAÇÃO": "Locação",
      "FRIGO - URBANO": "Frigo urbano", "NESTLE": "Nestlé" };
    return fixos[s] || (s ? titulo(s) : "Sem operação");
  }
  function nomeMecanico(nome) {
    const p = String(nome).split(/\s+/).filter(Boolean).map(cap);
    if (p.length <= 2) return p.join(" ");
    const part = new Set(["De", "Da", "Do", "Dos", "Das", "E"]), suf = new Set(["Filho", "Junior", "Júnior", "Neto", "Sobrinho"]);
    const fim = [p[p.length - 1]];
    if (suf.has(p[p.length - 1]) && p.length > 3) fim.unshift(p[p.length - 2]);
    const k = p.length - fim.length - 1;
    if (k > 0 && part.has(p[k]) && !suf.has(p[k + 1])) fim.unshift(p[k].toLowerCase());
    return [p[0], ...fim].join(" ");
  }
  function nomeCurto(nome) {
    const p = vazio(nome) ? [] : String(nome).split(/\s+/).filter(Boolean);
    if (!p.length) return "Sem solicitante";
    const c = p.map(cap);
    return c.length === 1 ? c[0] : `${c[0]} ${c[c.length - 1]}`;
  }
  function nomeSetor(s) {
    const fixos = { "LOCACAO": "Locação", "CONDUCAO DA FROTA": "Condução da frota", "MANUTENÇÃO EXTERNA S.O.S": "S.O.S",
      "CWS SCANIA": "CWS Scania", "SEMI-NOVOS": "Seminovos", "REVISÕES CAMINHÕES CONCESSIONÁRIAS": "Revisões · concessionárias",
      "MANUTENÇÃO DE THERMO KING": "Thermo King", "TENDA MERCEDES": "Tenda Mercedes" };
    if (s in fixos) return fixos[s];
    const t = cap(s).replace("Manutenção externa ", "Externa · ").replace("Manutenção ", "");
    return t.slice(0, 1).toUpperCase() + t.slice(1);
  }
  function nomeClassificacao(s) {
    const p = String(s).split(/\s+/).filter(Boolean).join(" ").toUpperCase().split(" ");
    let resto = p.slice(1).join(" ").toLowerCase();
    for (const [a, b] of [["caminhoes", "caminhões"], ["bau", "baú"], ["locacao", "locação"], ["perifericos", "periféricos"], ["thermo king", "Thermo King"], ["bid", "BID"]]) {
      resto = resto.replace(new RegExp(`(?<![\\p{L}\\p{N}_])${a}(?![\\p{L}\\p{N}_])`, "gu"), b);
    }
    return cap(p[0]) + (resto ? " · " + resto : "");
  }
  function categoria(c) {
    const u = str(c).toUpperCase();
    return u.includes("PREVENTIVA") ? "Preventiva" : u.includes("CORRETIVA") ? "Corretiva" : "Fora da regra";
  }

  // ---------------- Custo da O.S (706 × 141) ----------------
  function custoPorOs(o, n) {
    const porOs = new Map();
    if (n) {
      const notas = new Map();
      const linhas = n.map((x) => {
        const nota = `${str(x.FORNECEDOR).split(" - ")[0]}|${str(x["Nº DOCTO."]).trim()}|${str(x.SERIE)}`;
        const item = (num(x.QTD) || 0) * (num(x["VL UNIT"]) || 0);
        const vr = num(x["VR. NOTA"]);
        const g = notas.get(nota) || { vr: null, itens: 0 };
        if (vr !== null && (g.vr === null || vr > g.vr)) g.vr = vr;
        g.itens += item;
        notas.set(nota, g);
        return { nota, item, os: num(x.OS) };
      });
      for (const l of linhas) {
        const g = notas.get(l.nota), vr = g.vr === null ? g.itens : g.vr;
        const rateio = g.itens > 0 ? l.item * vr / g.itens : 0;
        if (l.os === null) continue;
        const k = Math.trunc(l.os);
        porOs.set(k, (porOs.get(k) || 0) + rateio);
      }
    }
    for (const x of o) {
      const nf = x.OS === null ? undefined : porOs.get(x.OS);
      x.tem_nf = (nf || 0) > 0;
      x.custo = x.tem_nf ? nf : (num(x.Total) || 0);
    }
    return o;
  }

  // ---------------- Períodos ----------------
  const inicioSemana1 = (iniMes) => iniMes + ((7 - semana(iniMes)) % 7) * DIA;
  function chaveSemana(ms, iniMes) {
    const seg1 = inicioSemana1(iniMes), seg = diaDe(ms) - semana(ms) * DIA;
    return seg >= seg1 ? seg : seg1;
  }
  function montarPeriodos(iniMes, ultimoDia) {
    const fimMes = somaMeses(iniMes, 1);
    const per = [];
    let k = 1, ini = iniMes, fim = inicioSemana1(iniMes) + 7 * DIA;
    while (ini <= ultimoDia) {
      const f = Math.min(fim, fimMes);
      const andamento = f - DIA > ultimoDia;
      per.push({ id: `s${k}`, rotulo: `Semana ${k}`, faixa: `${fDM(ini)} a ${fDM(f - DIA)}` + (andamento ? " · em andamento" : ""), ini, fim: f });
      k += 1; ini = f; fim = f + 7 * DIA;
    }
    per.push({ id: "mes", rotulo: "Mês", faixa: `${fDM(iniMes)} a ${fDM(ultimoDia)}`, ini: iniMes, fim: ultimoDia + DIA });
    return per;
  }
  function semanasTendencia(ini, ultimoDia) {
    let seg = ini - semana(ini) * DIA;
    const out = [];
    while (seg <= ultimoDia) {
      const f = seg + 7 * DIA;
      out.push({ ini: seg, fim: f, rot: fDM(seg), faixa: `${fDM(seg)} a ${fDM(f - DIA)}`, andamento: f - DIA > ultimoDia });
      seg = f;
    }
    return out;
  }

  // ---------------- Cálculos ----------------
  function tempoReparo(o, mask, ini, fim) {
    const h = o.filter((x) => mask(x) && !x.cancelada && x.enc !== null && x.enc >= ini && x.enc < fim && x.horas !== null && x.horas >= 0).map((x) => x.horas);
    return { media: h.length ? r2(media(h)) : null, mediana: h.length ? r2(mediana(h)) : null, n: h.length,
      faixas: FAIXAS.map(([rot, a, b]) => ({ rot, n: h.filter((v) => v >= a && v < b).length })) };
  }
  const abertasEm = (o, mask, ini, fim) => o.filter((x) => mask(x) && !x.cancelada && x.abertura !== null && x.abertura >= ini && x.abertura < fim);
  function atendPorColaborador(o, mask, ini, fim) {
    const x = o.filter((y) => mask(y) && !y.cancelada && y.enc !== null && y.enc >= ini && y.enc < fim);
    const com = x.filter((y) => y.mec !== null);
    const colab = new Set(com.map((y) => y.mec)).size;
    return { atend: com.length, colab, sem: x.length - com.length, v: colab ? r2(com.length / colab) : null };
  }
  function reincidencia(o, ini, fim, iniMes) {
    const s = abertasEm(o, (x) => x.setor === SETOR.sos, ini, fim);
    if (!s.length) return { pct: null, rep: 0, total: 0, conjuntos: [] };
    const g = new Map();
    for (const x of s) {
      if (x.Placa === null) continue;
      const conj = (vazio(x.Conjunto) ? "SEM CONJUNTO" : String(x.Conjunto)).trim();
      const k = `${chaveSemana(x.abertura, iniMes)}|${x.Placa}|${conj}`;
      const e = g.get(k) || { conj, n: 0 };
      e.n += 1; g.set(k, e);
    }
    const porConj = new Map();
    let rep = 0;
    for (const { conj, n } of g.values()) { const r = Math.max(n - 1, 0); rep += r; porConj.set(conj, (porConj.get(conj) || 0) + r); }
    const conjuntos = [...porConj.entries()].filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 6).map(([k, v]) => ({ rot: titulo(k), n: v }));
    return { pct: r2(100 * rep / s.length), rep, total: s.length, conjuntos };
  }
  function osEmAberto(o, momento) {
    const x = o.filter((y) => !y.cancelada && y.abertura !== null && y.abertura < momento && (y.enc === null || y.enc > momento))
      .map((y) => ({ y, idade: (momento - y.abertura) / 3600000, rot: nomeSetor(y.setor) }));
    const por = contar(x.map((z) => z.rot).sort()).sort((a, b) => b[1] - a[1]);
    const lim = [0, ...FAIXAS_ABERTA.map(([, b]) => b)];
    return { n: x.length, areas: por.map(([rot, n]) => ({ rot, n })),
      faixas: FAIXAS_ABERTA.map(([rot, b], i) => ({ rot, n: x.filter((z) => z.idade > lim[i] && z.idade <= b).length })),
      t_iso: fISOs(momento), lista: x.map((z) => [Math.trunc(z.y.OS), z.rot]) };
  }
  function feriados(a) {
    const A = a % 19, b = Math.floor(a / 100), c = a % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * A + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((A + 11 * h + 22 * l) / 451);
    const x = h + l - 7 * m + 114, pascoa = Date.UTC(a, Math.floor(x / 31) - 1, (x % 31) + 1);
    const fixos = [[1, 1], [4, 21], [5, 1], [9, 7], [10, 12], [11, 2], [11, 15], [11, 20], [12, 25]].map(([mm, dd]) => Date.UTC(a, mm - 1, dd));
    return new Set([...fixos, pascoa - 48 * DIA, pascoa - 47 * DIA, pascoa - 2 * DIA, pascoa + 60 * DIA]);
  }

  function indicadoresRevisoes(cc, periodos) {
    const pend = [...cc["Cavalos"], ...cc["Tacógrafo"], ...cc["Thermo King"]].map((x) => ({ ...x,
      // Thermo King sem STATUS (a aba antiga não tinha a coluna) = "SEM STATUS"; com STATUS (a planilha
      // REVISÕES PENDENTES tem), vale ele.
      situacao: vazio(x.STATUS) || x.STATUS === "" ? (x.tipo === "Thermo King" ? "SEM STATUS" : "") : x.STATUS }));
    const st = (s) => pend.filter((x) => x["STATUS ATUAL"] === s).length;
    function porOperacao(d) {
      const ops = new Map();
      for (const x of d) {
        const k = x["OPERAÇÃO"] ?? "";
        const e = ops.get(k) || { "CRÍTICO": 0, "EM ATRASO": 0, "ANTECIPAÇÃO": 0 };
        if (x["STATUS ATUAL"] in e && !vazio(x.PLACA)) e[x["STATUS ATUAL"]] += 1;
        ops.set(k, e);
      }
      return [...ops.entries()].map(([k, v]) => [k, v, v["CRÍTICO"] + v["EM ATRASO"] + v["ANTECIPAÇÃO"]])
        .sort((a, b) => b[2] - a[2] || (a[0] < b[0] ? -1 : 1))
        .map(([k, v]) => ({ rot: nomeOperacao(k), cri: v["CRÍTICO"], atr: v["EM ATRASO"], ant: v["ANTECIPAÇÃO"] }));
    }
    const vencida = (x) => x["STATUS ATUAL"] === "CRÍTICO" || x["STATUS ATUAL"] === "EM ATRASO";
    const agendada = (x) => x.situacao === "AGENDADO" || x.situacao === "EM SERVIÇO";
    const venc = pend.filter(vencida);
    const rotSit = (s) => SITUACAO_AG[s] || (s === "SEM STATUS" ? "Thermo King · sem status" : (cap(s) || "Sem status"));
    const out = {
      pend: { n: pend.length, cri: st("CRÍTICO"), atr: st("EM ATRASO"), ant: st("ANTECIPAÇÃO"),
        por_tipo: Object.fromEntries(TIPOS_REVISAO.map((t) => [t, pend.filter((x) => x.tipo === t).length])),
        tipos: Object.fromEntries(TIPOS_REVISAO.map((t) => { const x = pend.filter((y) => y.tipo === t); return [t, {
          n: x.length, cri: x.filter((y) => y["STATUS ATUAL"] === "CRÍTICO").length, atr: x.filter((y) => y["STATUS ATUAL"] === "EM ATRASO").length,
          ant: x.filter((y) => y["STATUS ATUAL"] === "ANTECIPAÇÃO").length, ag: x.filter((y) => vencida(y) && agendada(y)).length }]; })),
        ops: { todas: porOperacao(pend), ...Object.fromEntries(TIPOS_REVISAO.map((t) => [t, porOperacao(pend.filter((x) => x.tipo === t))])) } },
      venc: { n: venc.length, agendadas: venc.filter(agendada).length, situacao: contar(venc.map((x) => rotSit(x.situacao))).map(([rot, n]) => ({ rot, n })),
        por_tipo: Object.fromEntries(TIPOS_REVISAO.map((t) => { const v = venc.filter((x) => x.tipo === t);
          return [t, { n: v.length, ag: v.filter(agendada).length, situacao: contar(v.map((x) => rotSit(x.situacao))).map(([rot, n]) => ({ rot, n })) }]; })) },
    };
    const real = cc["Realizados"], canc = cc["Cancelados"];
    const em = (l, p) => l.filter((x) => x.entrada !== null && x.entrada >= p.ini && x.entrada < p.fim);
    periodos.forEach((p, i) => {
      const r = em(real, p), c = em(canc, p);
      const loc = r.map((x) => titulo(x["LOCAL PARA REVISÃO"] === "" || vazio(x["LOCAL PARA REVISÃO"]) ? "SEM LOCAL" : x["LOCAL PARA REVISÃO"]).replace(/Cws/g, "CWS"));
      const chave = loc.map((s) => norm(s).replace(/ /g, ""));
      const grafia = new Map();
      for (const k of new Set(chave)) grafia.set(k, contar(loc.filter((_, j) => chave[j] === k))[0][0]);
      const x = { real: r.length, canc: c.length,
        real_tipo: Object.fromEntries(TIPOS_REVISAO.map((t) => [t, r.filter((y) => y.tipo === t).length])),
        canc_tipo: Object.fromEntries(["Revisão", "Tacógrafo"].map((t) => [t, c.filter((y) => y.tipo === t).length])),
        locais: contar(chave.map((k) => grafia.get(k))).map(([rot, n]) => ({ rot, n })) };
      if (i > 0 && p.id !== "mes") x.real_var = cmp(x.real, em(real, periodos[i - 1]).length);
      out[p.id] = x;
    });
    out.real_serie = periodos.filter((p) => p.id !== "mes").map((p) => ({ id: p.id, rot: p.rotulo, v: out[p.id].real }));
    return out;
  }

  /* ───────── Histórico do Portal → objeto PORTAL (aceite + MTTR) ───────── */
  const SLA_ACEITE_MIN = 10;
  const DEP_AREA = {
    OFICINA_INTERNA: "oficina", SOS_EXTERNO: "sos", CONCESSIONARIAS: "concessionarias",
    SINISTROS: "acidentes", MANUTENCAO_CARRETAS: "semirreboques", PERIFERICOS: "perifericos",
    REVISAO_EXTERNA: "revisoes", CWS_SCANIA: "revisoes",
  };
  const DEP_ROTULO = {
    OFICINA_INTERNA: "Oficina Interna", SOS_EXTERNO: "S.O.S Externo", CONCESSIONARIAS: "Concessionárias",
    SINISTROS: "Sinistros", MANUTENCAO_CARRETAS: "Manutenção Carretas", PERIFERICOS: "Periféricos",
    REVISAO_EXTERNA: "Revisão Externa", CWS_SCANIA: "CWS Scania",
  };
  const AREAS_MTTR = new Set(["oficina", "frota", "concessionarias", "perifericos"]);   // perifericos: Periféricos (04/12)

  function parseDHM(s) {
    if (!s || typeof s !== "string") return null;
    const m = s.match(/(\d+)d\s*(\d+)h(?:\s*(\d+)m)?/);
    if (!m) return null;
    return ((+m[1]) * 24 * 60 + (+m[2]) * 60 + (+m[3] || 0)) * 60000;
  }

  function lerHistorico(arq) {
    if (!arq || !arq.linhas || arq.linhas.length < 2) return null;
    const linhas = arq.linhas;
    const cab = (linhas[0] || []).map((c) => String(c ?? "").trim());
    const iDep = cab.indexOf("Departamento");
    const iTipo = cab.indexOf("TipoVeiculo");
    const iAceite = cab.indexOf("TempoAteAceite");
    const iDur = cab.indexOf("Duracao");
    const iDurDep = cab.indexOf("DuracaoNoDepartamento");
    const iPlaca = cab.indexOf("Placa");
    const iOS = cab.indexOf("OrdemServico");
    const iDataOcor = cab.indexOf("DataOcorrencia");
    const iAberta = cab.indexOf("CasoAbertoEm");
    const iFechada = cab.indexOf("FechadaEm");
    const iSit = cab.indexOf("Situacao");
    const iEstado = cab.indexOf("EstadoAtual");
    const iOp = cab.indexOf("Operacao");
    // EntregueEm (11/12): a última entrega da Manutenção à Operação. O Excel do Histórico ainda não traz esta coluna;
    // quando trouxer, o MTTR do portal passa a parar na entrega, como o quadro de Indicadores (ver calcMttr).
    const iEntregue = cab.indexOf("EntregueEm");
    const iEtapa = cab.indexOf("EtapaManutencao");
    if (iDep < 0 || iAberta < 0) return null;
    /* O arquivo vem em UTC; aqui passa para o horário de Brasília, a régua do painel (v1.15.0). Antes, um chamado das 21h à meia-noite
       caía no dia seguinte. */
    const hora = (v) => { const t = data(v); return t === null ? null : t - BRASILIA_MS; };
    /* O mesmo caso em dois arquivos (o antigo e o novo) conta uma vez: vale o do arquivo enviado por último (v1.15.0). */
    const ultimo = new Map();
    for (let r = 1; r < linhas.length; r++) { const l = linhas[r]; if (l) ultimo.set(String(l[iPlaca] ?? "") + "|" + String(l[iAberta] ?? ""), r); }
    const casos = [], semDepartamento = [];
    for (let r = 1; r < linhas.length; r++) {
      const l = linhas[r]; if (!l || ultimo.get(String(l[iPlaca] ?? "") + "|" + String(l[iAberta] ?? "")) !== r) continue;
      const dep = String(l[iDep] ?? "").trim();
      const abertura = hora(l[iAberta]);
      if (abertura === null) continue;
      (dep ? casos : semDepartamento).push({
        dep,
        abertura,
        fechada: iFechada >= 0 ? hora(l[iFechada]) : null,
        aceiteMs: iAceite >= 0 ? parseDHM(String(l[iAceite] ?? "")) : null,
        duracaoMs: iDur >= 0 ? parseDHM(String(l[iDur] ?? "")) : null,
        duracaoDepMs: iDurDep >= 0 ? parseDHM(String(l[iDurDep] ?? "")) : null,
        placa: iPlaca >= 0 ? String(l[iPlaca] ?? "").trim() : "",
        os: iOS >= 0 ? String(l[iOS] ?? "").trim() : "",
        dataOcorrencia: iDataOcor >= 0 ? hora(l[iDataOcor]) : null,
        situacao: iSit >= 0 ? String(l[iSit] ?? "").trim() : "",
        tipoVeiculo: iTipo >= 0 ? String(l[iTipo] ?? "").trim() : "",
        estadoAtual: iEstado >= 0 ? String(l[iEstado] ?? "").trim() : "",
        operacao: iOp >= 0 ? String(l[iOp] ?? "").trim() : "",
        entregue: iEntregue >= 0 ? hora(l[iEntregue]) : null,
        etapa: iEtapa >= 0 && !vazio(l[iEtapa]) ? norm(l[iEtapa]) : "",
      });
    }
    // Casos sem departamento (ainda sem aceite, ou da Frota) só entram no MTTR geral, como no portal.
    if (casos.length) casos.semDepartamento = semDepartamento;
    return casos.length ? casos : null;
  }

  /* Motor (v1.15.0): em Concessionárias, o caso na etapa "Buscando fornecedor" é problema de motor e não entra nos números
     da área (cenário, aceite e MTTR pelo portal). No geral da frota ele continua contando. Nos outros departamentos a etapa
     é só a procura do prestador. */
  const ehMotor = (c) => c.dep === "CONCESSIONARIAS" && c.etapa === "buscando fornecedor";

  /* ───────── Log de movimentações do portal (v1.6.0) ─────────
     A lista "[Work - Ativos] Movimentacoes" do SharePoint (site MaroniDigital), baixada pela consulta do Power Query
     na planilha "Movimentacoes-Portal.xlsx". É a fonte do quadro de Indicadores do portal: com ela o MTTR do painel
     para na ENTREGA, como o do portal (o Excel do Histórico só tem a validação). Cópia de derivarOcorrencias,
     tempoNoDepartamento e indicadorMTTR do portal (WORK_CDF v2.17.0, src/regras.js), conferida em 11/12/2026:
     Periféricos nos últimos 15 dias deu 5h37, mediana 1h23, 91 casos (o portal mostrava 5h37, 1h24, 91).
     A planilha vem em UTC (a data serial do Excel e o texto "…Z"); aqui vai para o horário de Brasília, a régua do
     painel. Da Observacao (texto livre) o painel guarda só a marca de exclusão pelo Histórico (ver reduzir). */
  const PREFIXO_EXCLUSAO_HIST = "EXCLUSÃO NO HISTÓRICO";
  const placaNorm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  function dataUtc(v) {
    if (vazio(v) || v === "") return null;
    if (typeof v === "number") return Math.round((v - 25569) * DIA) - BRASILIA_MS;
    if (v instanceof Date) return Number.isFinite(v.getTime()) ? v.getTime() - BRASILIA_MS : null;
    const s = String(v).trim();
    if (/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:?\d{2})$/.test(s)) { const t = Date.parse(s); return Number.isFinite(t) ? t - BRASILIA_MS : null; }
    const t = data(s);   // sem fuso no texto: como a data serial, em UTC
    return t === null ? null : t - BRASILIA_MS;
  }
  const verdade = (v) => v === true || v === 1 || /^(true|verdadeiro|sim|1)$/i.test(String(v ?? "").trim());

  /* A consulta do Power Query traz a hora em UTC; a lista exportada direto para o Excel, já no horário de Brasília (v1.15.0).
     Nada no arquivo diz qual é. A prova é a abertura dos casos no Histórico. Sem caso em comum, vale UTC. */
  function horasDeBrasilia(movs, casos) {
    const abre = new Map();
    for (const c of casos || []) { const p = placaNorm(c.placa); if (!abre.has(p)) abre.set(p, []); abre.get(p).push(c.abertura); }
    let utc = 0, brasilia = 0;
    for (const m of movs) {
      if (m.ev !== "INSERCAO" || !abre.has(m.placa)) continue;
      const bate = (t) => abre.get(m.placa).some((a) => Math.abs(a - t) <= 60000);
      if (bate(m.t)) utc++; else if (bate(m.t + BRASILIA_MS)) brasilia++;
    }
    return brasilia > utc;
  }
  function lerMovimentacoes(arq, casos) {
    if (!arq || !arq.linhas || arq.linhas.length < 2) return null;
    const cab = (arq.linhas[0] || []).map((c) => String(c ?? "").trim());
    const i = (n) => cab.indexOf(n);
    const iPlaca = i("Placa"), iEv = i("Evento"), iDH = i("DataHora");
    if (iPlaca < 0 || iEv < 0 || iDH < 0) return null;
    const iDe = i("StatusDe"), iPara = i("StatusPara"), iTipo = i("TipoManutencao"), iObs = i("Observacao"),
      iDOc = i("DataOcorrencia"), iDep = i("Departamento"), iSP = i("SinistroPositivo");
    const txt = (l, k) => k >= 0 ? String(l[k] ?? "").trim() : "";
    const movs = [];
    for (let r = 1; r < arq.linhas.length; r++) {
      const l = arq.linhas[r]; if (!l) continue;
      const m = { placa: placaNorm(l[iPlaca]), ev: txt(l, iEv), de: txt(l, iDe), para: txt(l, iPara), tipo: txt(l, iTipo),
        t: dataUtc(l[iDH]), dataOc: iDOc >= 0 ? dataUtc(l[iDOc]) : null, dep: txt(l, iDep),
        exclHist: txt(l, iObs).startsWith(PREFIXO_EXCLUSAO_HIST) };
      // Sinistro positivo (separarSinistroPositivo): a marca E o passo de ATIVOS para ATIVOS.
      if (iSP >= 0 && verdade(l[iSP]) && m.de === "ATIVOS" && m.para === "ATIVOS") continue;
      if (m.ev === "AGENDAMENTO" || m.ev === "AGENDAMENTO_CANCELADO" || !m.placa || m.t === null) continue;
      movs.push(m);
    }
    if (horasDeBrasilia(movs, casos)) for (const m of movs) { m.t += BRASILIA_MS; if (m.dataOc !== null) m.dataOc += BRASILIA_MS; }
    return movs.length ? movs : null;
  }

  // derivarOcorrencias do portal: INSERCAO abre um caso; RECEBIMENTO, CANCELAMENTO ou EXCLUSAO fecham; OBSERVACAO e
  // AJUSTE_DATA são anotações; o departamento do caso é o último informado (passo ou anotação).
  function ocorrenciasDoLog(movs) {
    const porPlaca = new Map();
    for (const m of movs) { if (!porPlaca.has(m.placa)) porPlaca.set(m.placa, []); porPlaca.get(m.placa).push(m); }
    const ocs = [];
    for (const [placa, lista] of porPlaca) {
      lista.sort((a, b2) => a.t - b2.t);
      let atual = null;
      const daPlaca = [];
      for (const m of lista) {
        if (m.ev === "EXCLUSAO" && m.exclHist && m.dataOc !== null) {   // exclusão feita pelo Histórico
          const alvo = daPlaca.find((o) => o.aberta !== null && Math.floor(o.aberta / 1000) === Math.floor(m.dataOc / 1000));
          if (alvo) alvo.excluida = true;
          continue;
        }
        if (m.ev === "INSERCAO" || !atual) {
          atual = { placa, aberta: m.ev === "INSERCAO" ? m.t : null, fila: null, eventos: [], notas: [], dep: "", excluida: false, cancelada: false };
          ocs.push(atual); daPlaca.push(atual);
        }
        if (m.dep) atual.dep = m.dep;
        if (m.ev === "OBSERVACAO" || m.ev === "AJUSTE_DATA") { atual.notas.push(m); continue; }
        atual.eventos.push(m);
        if (!atual.fila && (m.para === "FROTA" || m.para === "MANUTENCAO" || m.para === "MANOBRA")) atual.fila = m.para;
        if (m.ev === "RECEBIMENTO" || m.ev === "CANCELAMENTO" || m.ev === "EXCLUSAO") {
          atual.cancelada = m.ev === "CANCELAMENTO"; atual.excluida = m.ev === "EXCLUSAO"; atual.fechada = m.t; atual = null;
        }
      }
    }
    for (const o of ocs) {
      const e0 = o.eventos[0];
      const manobra = o.fila === "MANOBRA" || !!(e0 && e0.ev === "INSERCAO" && e0.tipo === "MANOBRA");
      o.manutencao = !manobra && (o.fila === "MANUTENCAO" || !!(e0 && e0.ev === "INSERCAO" && e0.tipo));
      // Entrega = a ÚLTIMA ENTREGA/ENTREGA_PARCIAL da Manutenção para ENTREGUE (entrega recusada e refeita: vale a última).
      o.entrega = null;
      for (const m of o.eventos) if ((m.ev === "ENTREGA" || m.ev === "ENTREGA_PARCIAL") && m.para === "ENTREGUE" && (!m.de || m.de === "MANUTENCAO")) o.entrega = m.t;
    }
    return ocs;
  }

  /* Tempo de aceite (v1.15.1): a regra do Portal (cicloDeAceite e indicadorAceite), numa conta só para as abas Indicadores e Campanha.
     - Começa na ÚLTIMA vez em que o caso entrou em AGUARDANDO (reenviado depois de devolvido, o tempo recomeça) e vai até o aceite da
       Manutenção. O aceite da Frota não conta, e a manobra pedida dentro do caso não recomeça o tempo.
     - O caso é de quem ACEITOU, mesmo que depois passe para outro departamento, e do dia em que o ciclo começou.
     - Só cavalos, menos em Semirreboques, que conta também as carretas (decisão de 28/12/2026).
     - S.O.S, Periféricos e Semirreboques, que a Campanha separa em carregados e vazios: o caso sem a informação de carga não conta em
       nenhuma das duas abas (28/12/2026). No geral da Frota ele continua, como no Portal.
     - Ficam fora: manobra, casos da Frota, excluídos, devolvidos e não reenviados, e cancelados antes do aceite.
     Devolve um registro por caso: { placa, aberta, inicio, ms, dep, cavalo, carga }. ms null = ainda esperando o aceite; carga: "S", "N",
     "" (não informada) ou null (planilha sem essa coluna). */
  const EVENTOS_DE_MANOBRA = new Set(["PEDIDO_MANOBRA", "ACEITE_MANOBRA", "RETORNO_MANOBRA", "RECUSA_MANOBRA"]);
  const TODOS_OS_VEICULOS = new Set(["MANUTENCAO_CARRETAS"]);
  const COM_CARGA = new Set(["sos", "perifericos", "semirreboques"]);
  /* cargas: [placa, abertura, "S" | "N" | ""] de cada chamado (CAMPANHA_CALCULO.cargas). Devolve a carga de um caso, pela placa e pela abertura. */
  function leitorDeCarga(cargas) {
    if (!cargas || !cargas.length) return () => null;
    const m = new Map();
    for (const [p, ab, q] of cargas) if (q && ab != null) { const k = placaNorm(p); if (!m.has(k)) m.set(k, []); m.get(k).push([ab, q]); }
    return (placa, aberta) => { const x = aberta === null ? null : (m.get(placaNorm(placa)) || []).find(([ab]) => Math.abs(ab - aberta) <= 120000); return x ? x[1] : ""; };
  }
  function aceitesDoLog(ocorrencias, cavalos, cargaDe) {
    const r = [];
    for (const o of ocorrencias) {
      if (o.excluida) continue;
      let inicio = null, aceite = null, dep = "", frota = false;
      for (const m of o.eventos) {
        if (EVENTOS_DE_MANOBRA.has(m.ev)) continue;
        if (m.para === "AGUARDANDO") { inicio = m.t; aceite = null; dep = ""; frota = false; continue; }
        if (inicio !== null && aceite === null && m.ev === "ACEITE") { aceite = m.t; frota = m.para !== "MANUTENCAO"; dep = m.dep; }
      }
      if (inicio === null || frota) continue;
      const cavalo = cavalos.has(o.placa), carga = cargaDe(o.placa, o.aberta);
      if (aceite !== null) { dep = dep || o.dep; if (cavalo || TODOS_OS_VEICULOS.has(dep)) r.push({ placa: o.placa, aberta: o.aberta, inicio, ms: Math.max(0, aceite - inicio), dep, cavalo, carga }); }
      else if (cavalo && !o.fechada && o.manutencao && o.eventos[o.eventos.length - 1].para === "AGUARDANDO") r.push({ placa: o.placa, aberta: o.aberta, inicio, ms: null, dep: "", cavalo, carga });
    }
    return r;
  }
  /* Para a Campanha: os aceites que contam, das mesmas planilhas. null = sem as Movimentações (ela usa o tempo que vem no Excel do Portal). */
  function aceitesDoPortal(historico, movimentacoes, cargas) {
    const casos = lerHistorico(historico), movs = casos && lerMovimentacoes(movimentacoes, casos);
    return movs ? aceitesDoLog(ocorrenciasDoLog(movs), cavalosDoHistorico(casos), leitorDeCarga(cargas)).filter((a) => a.ms !== null) : null;
  }

  // tempoNoDepartamento do portal: a soma dos intervalos em que o departamento esteve com o caso, até a entrega.
  function tempoNoDepartamento(o, dep) {
    const passos = [...o.eventos, ...o.notas].sort((a, b2) => a.t - b2.t);
    let soma = 0, dentro = false, inicio = 0, atual = null;
    for (const m of passos) {
      if (m.t > o.entrega) break;
      if (m.dep && m.dep !== atual) {
        if (dentro) soma += Math.max(0, m.t - inicio);
        atual = m.dep; dentro = atual === dep;
        if (dentro) inicio = Math.max(m.t, o.aberta);
      }
    }
    if (dentro) soma += Math.max(0, o.entrega - inicio);
    return soma;
  }

  // As placas de cavalo, pelo TipoVeiculo do Excel do Histórico (o portal usa o cadastro de veículos; o log não tem o tipo).
  function cavalosDoHistorico(casos) {
    const s = new Set();
    for (const c of [...(casos || []), ...((casos && casos.semDepartamento) || [])])
      if (c.tipoVeiculo === "TRAÇÃO") s.add(placaNorm(c.placa));
    return s;
  }

  // Cenário atual de um departamento com a regra do Portal (indicadores.js do CDF): caso ABERTO com o veículo
  // EM MANUTENÇÃO, um por placa. EstadoAtual ≠ MANUTENCAO tira os entregues a validar, os aguardando aceite e os
  // sinistros positivos/negativos (que rodam com a operação). O momento é o último evento da planilha.
  const BRASILIA_MS = 3 * 3600000;
  const abrevMarca = (m) => ({ "MERCEDES BENZ": "MB", VOLKSWAGEN: "VW" }[m] || m);
  const placaChave = (p) => String(p || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  function cenarioPortal(casos, dep, marcas, soCavalos) {
    const momento = maxDe(casos.flatMap((c) => [c.abertura, c.fechada]));
    const porPlaca = new Map(), motor = new Set();
    for (const c of casos) {
      if (c.dep !== dep || c.situacao !== "ABERTA" || c.estadoAtual !== "MANUTENCAO") continue;
      if (soCavalos && /REBOQUE|CARRETA|BITREM|RODOTREM|VANDERLEIA|DOLLY/i.test(c.tipoVeiculo)) continue;
      const p = placaChave(c.placa);
      if (ehMotor(c)) { motor.add(p); continue; }
      if (!porPlaca.has(p) || c.abertura > porPlaca.get(p).abertura) porPlaca.set(p, c);
    }
    const lista = [...porPlaca].map(([p, c]) => ({
      placa: c.placa || "—", marca: marcas[p] || abrevMarca(cfg().marcas[p]) || "SEM MARCA", horas: (momento - c.abertura) / 3600000,
      situacao: c.situacao, os: c.os || null, operacao: c.operacao || null,
    })).sort((x, y) => y.horas - x.horas);
    const porFaixa = FAIXAS_ABERTA.map(([rot, ate], i) => {
      const de = i === 0 ? -Infinity : FAIXAS_ABERTA[i - 1][1];
      return { rot, n: lista.filter((x) => x.horas > de && x.horas <= ate).length };
    });
    return {
      total: lista.length, ...(motor.size ? { motor: motor.size } : {}), porMarca: contar(lista.map((x) => x.marca)).map(([rot, n]) => ({ rot, n })), porFaixa, fonte: "portal",
      lista: lista.slice(0, 100).map(({ horas, ...x }) => ({ ...x, dias: Math.max(0, Math.floor(horas / 24)) })),
      momento: fDM(momento) + " " + fHM(momento),
    };
  }
  // Marca de cada placa da frota do Portal, pela 706 (o histórico não traz a marca).
  function marcasDaFrota(o706, casos) {
    const frota = new Set(casos.map((c) => placaChave(c.placa)));
    const marcas = {};
    for (const x of o706) { const p = placaChave(x.Placa); if (x.Marca && frota.has(p)) marcas[p] = abrevMarca(x.Marca); }
    return marcas;
  }

  function calcSosCarretas(casos, intervalos, iniMes) {
    const sos = casos.filter((c) => c.dep === "SOS_EXTERNO");
    if (!sos.length) return null;
    const ehCarreta = (c) => c.tipoVeiculo === "REBOQUE";
    const porPeriodo = {};
    for (const p of intervalos) {
      const noP = sos.filter((c) => c.abertura >= p.ini && c.abertura < p.fim);
      const total = noP.length;
      const carretas = noP.filter(ehCarreta).length;
      const pct = total ? r2(100 * carretas / total) : null;
      let var_pp = null;
      if (p.ant) {
        const noAnt = sos.filter((c) => c.abertura >= p.ant.ini && c.abertura < p.ant.fim);
        const pctAnt = noAnt.length ? 100 * noAnt.filter(ehCarreta).length / noAnt.length : null;
        if (pct != null && pctAnt != null) var_pp = r2(pct - pctAnt);
      }
      porPeriodo[p.id] = { total, carretas, pct, var_pp };
    }
    const fimDoPainel = intervalos.find((p) => p.id === "mes").fim;   // o mês do painel para no mesmo dia do cartão (v1.15.0)
    const primeiro = inicioMes(Math.max(inicioMes(sos.reduce((m, c) => Math.min(m, c.abertura), Infinity)), somaMeses(iniMes, -11)));
    const meses = [];
    for (let m = primeiro; m <= iniMes; m = somaMeses(m, 1)) {
      const fimM = Math.min(somaMeses(m, 1), fimDoPainel);
      const noM = sos.filter((c) => c.abertura >= m && c.abertura < fimM);
      const total = noM.length;
      const carretas = noM.filter(ehCarreta).length;
      meses.push({ mes: fAM(m), total, carretas, pct: total ? r2(100 * carretas / total) : null, atual: m === iniMes });
    }
    return { semirreboques: { porPeriodo, meses } };
  }

  // movs (v1.6.0): o log de movimentações (lerMovimentacoes); com ele, o MTTR pelo portal para na entrega.
  function construirPortal(casos, periodos, iniMes, movs, cargas) {
    if (!casos || !casos.length) return null;
    const log = movs && movs.length ? { ocorrencias: ocorrenciasDoLog(movs), cavalos: cavalosDoHistorico(casos) } : null;
    const slaMs = SLA_ACEITE_MIN * 60000;
    const intervalos = periodos.map((p, i) => {
      const ant = p.id === "mes"
        ? { ini: inicioMes(iniMes - DIA), fim: inicioMes(iniMes - DIA) + (p.fim - p.ini) }
        : i > 0 ? { ini: periodos[i - 1].ini, fim: periodos[i - 1].fim } : null;
      return { id: p.id, ini: p.ini, fim: p.fim, ant };
    });

    const porArea = {};
    const todosAreas = new Set(Object.values(DEP_AREA));
    todosAreas.add("frota");
    for (const a of todosAreas) porArea[a] = [];
    for (const c of casos) {
      const a = DEP_AREA[c.dep];
      if (a && !ehMotor(c)) porArea[a].push(c);
      porArea.frota.push(c);
    }

    const aceite = {};
    const departamentos = {};
    const mttr = {};

    /* Aceite pelo log (v1.15.1): por área, os casos que ela aceitou; no geral (Frota), todos os aceitos mais os que já esperam há
       10 min ou mais, que contam como fora do SLA e não entram na média. "Agora" é o último registro do log. */
    const agoraLog = log ? maxDe(movs.map((m) => m.t)) : null;
    const cargaDe = leitorDeCarga(cargas);
    const aceites = log ? aceitesDoLog(log.ocorrencias, log.cavalos, cargaDe) : null;
    function calcAceiteLog(a) {
      const daArea = aceites.filter((c) => a === "frota" ? c.cavalo && (c.ms !== null || agoraLog - c.inicio >= slaMs)
        : c.ms !== null && DEP_AREA[c.dep] === a && !(a === "concessionarias" && motorNoLog(c)));
      const semInfo = (c) => COM_CARGA.has(a) && c.carga === "", lista = daArea.filter((c) => !semInfo(c)), fora = daArea.filter(semInfo);
      if (!daArea.length) return null;
      const media = (l) => { const t = l.filter((c) => c.ms !== null); return t.length ? Math.round(t.reduce((s, c) => s + c.ms, 0) / t.length) : null; };
      const out = {};
      for (const p of intervalos) {
        const noP = lista.filter((c) => c.inicio >= p.ini && c.inicio < p.fim), n = noP.length, mediaMs = media(noP);
        const dentro = noP.filter((c) => c.ms !== null && c.ms < slaMs).length;
        let antMediaMs = null, varPct = null;
        if (p.ant) {
          antMediaMs = media(lista.filter((c) => c.inicio >= p.ant.ini && c.inicio < p.ant.fim));
          if (mediaMs != null && antMediaMs != null && antMediaMs > 0) varPct = r2(100 * (mediaMs - antMediaMs) / antMediaMs);
        }
        out[p.id] = { mediaMs, n, nAceitos: noP.filter((c) => c.ms !== null).length, dentro, pctDentro: n ? r2(100 * dentro / n) : null, antMediaMs, var: varPct, soCavalos: a !== "semirreboques", semCarga: fora.filter((c) => c.inicio >= p.ini && c.inicio < p.fim).length, fonte: "log" };
      }
      return out;
    }
    /* Sem as Movimentações: o tempo que vem no Excel do Histórico, pelo departamento final, com os mesmos cortes. */
    function calcAceite(todos, intv, a) {
      const lista = todos.filter((c) => (a === "semirreboques" || ehCavalo(c)) && !(COM_CARGA.has(a) && cargaDe(c.placa, c.abertura) === ""));
      const out = {};
      for (const p of intv) {
        const noP = lista.filter((c) => c.abertura >= p.ini && c.abertura < p.fim && c.aceiteMs !== null);
        const n = noP.length;
        const tempos = noP.map((c) => c.aceiteMs);
        const mediaMs = n ? Math.round(tempos.reduce((s, t) => s + t, 0) / n) : null;
        const dentro = noP.filter((c) => c.aceiteMs < slaMs).length;
        let antMediaMs = null, varPct = null;
        if (p.ant) {
          const noAnt = lista.filter((c) => c.abertura >= p.ant.ini && c.abertura < p.ant.fim && c.aceiteMs !== null);
          antMediaMs = noAnt.length ? Math.round(noAnt.map((c) => c.aceiteMs).reduce((s, t) => s + t, 0) / noAnt.length) : null;
          if (mediaMs != null && antMediaMs != null && antMediaMs > 0) varPct = r2(100 * (mediaMs - antMediaMs) / antMediaMs);
        }
        out[p.id] = { mediaMs, n, nAceitos: n, dentro, pctDentro: n ? r2(100 * dentro / n) : null, antMediaMs, var: varPct, soCavalos: a !== "semirreboques" };
      }
      return out;
    }

    /* MTTR pelo portal (11/12, alinhado ao quadro de Indicadores do portal, docs "Calculos-SLA-Aceite-e-MTTR"):
       - só cavalos (TipoVeiculo = TRAÇÃO; sem cadastro também fica de fora) e só casos encerrados;
       - por departamento: o tempo do time no caso (DuracaoNoDepartamento), no departamento final;
         geral (Frota): da abertura do caso (CasoAbertoEm) ao fim, com os casos sem departamento;
       - fim: a ENTREGA quando o Excel trouxer EntregueEm (período pela entrega e a espera pela validação descontada);
         sem ela, a validação da Operação (FechadaEm), que soma a espera pela validação — o portal para na entrega.
       Entregues ainda não validados entram no portal; aqui só quando o Excel trouxer o tempo deles. */
    const ehCavalo = (c) => c.tipoVeiculo === "TRAÇÃO";
    const fimMttr = (c) => c.entregue ?? c.fechada;
    function tempoMttr(c, geral) {
      if (c.situacao !== "ENCERRADA" || c.fechada === null || !ehCavalo(c)) return null;
      const espera = c.entregue !== null ? Math.max(0, c.fechada - c.entregue) : 0;   // entrega → validação
      const t = geral ? fimMttr(c) - c.abertura : (c.duracaoDepMs ?? c.duracaoMs) === null ? null : (c.duracaoDepMs ?? c.duracaoMs) - espera;
      return t === null || t < 0 ? null : t;   // negativo = dado inválido; zero conta, como antes
    }
    function calcMttr(lista, intv, geral = false) {
      const out = {};
      const fim = lista.some((c) => c.entregue !== null) ? "entrega" : "validacao";
      const entra = (c, i0, i1) => { const f = fimMttr(c); return f !== null && f >= i0 && f < i1 && tempoMttr(c, geral) !== null; };
      for (const p of intv) {
        const noP = lista.filter((c) => entra(c, p.ini, p.fim));
        const n = noP.length;
        const tempos = noP.map((c) => tempoMttr(c, geral)).sort((a, b2) => a - b2);
        const mediaMs = n ? Math.round(tempos.reduce((s, t) => s + t, 0) / n) : null;
        const meio = Math.floor(n / 2);
        const medianaMs = n ? (n % 2 ? tempos[meio] : Math.round((tempos[meio - 1] + tempos[meio]) / 2)) : null;
        const horas = tempos.map((t) => t / 3600000);
        const faixas = FAIXAS.map(([rot, a2, b2]) => ({ rot, n: horas.filter((v) => v >= a2 && v < b2).length }));
        let antMediaMs = null, varPct = null;
        if (p.ant) {
          const noAnt = lista.filter((c) => entra(c, p.ant.ini, p.ant.fim));
          antMediaMs = noAnt.length ? Math.round(noAnt.map((c) => tempoMttr(c, geral)).reduce((s, t) => s + t, 0) / noAnt.length) : null;
          if (mediaMs != null && antMediaMs != null && antMediaMs > 0) varPct = r2(100 * (mediaMs - antMediaMs) / antMediaMs);
        }
        out[p.id] = { mediaMs, medianaMs, n, faixas, antMediaMs, var: varPct, fim, geral };
      }
      return out;
    }

    /* MTTR pelo log (v1.6.0), a conta do portal (indicadorMTTR): casos de manutenção de cavalo, sem cancelados nem
       excluídos, com abertura e entrega; o período é o da ENTREGA (entregues ainda não validados entram). Por
       departamento (`dep`): só os casos com aquele departamento final, com o tempo do departamento no caso até a
       entrega (zero fica de fora); geral (dep = null): da abertura à entrega. */
    /* O log não diz a etapa atual: o caso de motor é achado no Histórico, pela placa e pela abertura. */
    const motores = new Map();
    for (const c of casos) if (ehMotor(c)) { const p = placaNorm(c.placa); if (!motores.has(p)) motores.set(p, []); motores.get(p).push(c.abertura); }
    const motorNoLog = (o) => (motores.get(o.placa) || []).some((t) => Math.abs(t - o.aberta) <= 120000);
    function calcMttrLog(dep) {
      const casosLog = [];
      for (const o of log.ocorrencias) {
        if (dep && (o.dep !== dep || (dep === "CONCESSIONARIAS" && motorNoLog(o)))) continue;
        if (o.excluida || o.cancelada || o.aberta === null || o.entrega === null || !o.manutencao || !log.cavalos.has(o.placa)) continue;
        const t = dep ? tempoNoDepartamento(o, dep) : Math.max(0, o.entrega - o.aberta);
        if (dep && t === 0) continue;
        casosLog.push({ entrega: o.entrega, t });
      }
      const media = (l) => l.length ? Math.round(l.reduce((s, c) => s + c.t, 0) / l.length) : null;
      const out = {};
      for (const p of intervalos) {
        const noP = casosLog.filter((c) => c.entrega >= p.ini && c.entrega < p.fim);
        const tempos = noP.map((c) => c.t).sort((a, b2) => a - b2);
        const n = tempos.length, meio = Math.floor(n / 2);
        const mediaMs = media(noP);
        const medianaMs = n ? (n % 2 ? tempos[meio] : Math.round((tempos[meio - 1] + tempos[meio]) / 2)) : null;
        const horas = tempos.map((t) => t / 3600000);
        const faixas = FAIXAS.map(([rot, a2, b2]) => ({ rot, n: horas.filter((v) => v >= a2 && v < b2).length }));
        let antMediaMs = null, varPct = null;
        if (p.ant) {
          antMediaMs = media(casosLog.filter((c) => c.entrega >= p.ant.ini && c.entrega < p.ant.fim));
          if (mediaMs != null && antMediaMs != null && antMediaMs > 0) varPct = r2(100 * (mediaMs - antMediaMs) / antMediaMs);
        }
        out[p.id] = { mediaMs, medianaMs, n, faixas, antMediaMs, var: varPct, fim: "entrega", geral: !dep, fonte: "log" };
      }
      return out;
    }
    const depsDaArea = (a) => Object.keys(DEP_AREA).filter((d) => DEP_AREA[d] === a);

    for (const [a, lista] of Object.entries(porArea)) {
      if (a === "custos") continue;
      const ac = log ? calcAceiteLog(a) : lista.some((c) => c.aceiteMs !== null) ? calcAceite(lista, intervalos, a) : null;
      if (ac) aceite[a] = ac;
      if (!AREAS_MTTR.has(a)) continue;
      if (log && (a === "frota" || depsDaArea(a).length === 1)) mttr[a] = calcMttrLog(a === "frota" ? null : depsDaArea(a)[0]);
      else mttr[a] = a === "frota"   // sem o log: pelo Excel do Histórico, até a validação
        ? calcMttr([...lista, ...(casos.semDepartamento || [])], intervalos, true)   // geral: abertura → fim, todos os casos
        : calcMttr(lista, intervalos);
    }

    for (const [dep, a] of Object.entries(DEP_AREA)) {
      if (!departamentos[a]) departamentos[a] = DEP_ROTULO[dep] || dep;
      else if (!departamentos[a].includes(DEP_ROTULO[dep])) departamentos[a] += " + " + (DEP_ROTULO[dep] || dep);
    }

    const sosCarretas = calcSosCarretas(casos, intervalos, iniMes);

    /* Reincidência (v1.15.0), a regra da tela Indicadores do Portal: dos casos de manutenção de CAVALO abertos no período, quantos são
       de uma placa com outro caso encerrado (validado pela Operação) até 30 dias antes. Antes entravam todos os veículos, embora a tela
       dissesse cavalo. Com o log, os casos são os dele; sem o log, os do Histórico com departamento. */
    const JANELA_REINC = 30 * DIA;
    const casosReinc = log
      ? log.ocorrencias.filter((o) => !o.excluida && o.aberta !== null && o.manutencao && log.cavalos.has(o.placa))
        .map((o) => ({ placa: o.placa, abertura: o.aberta, fim: o.cancelada || !o.fechada ? null : o.fechada }))
      : casos.filter((c) => c.placa && ehCavalo(c)).map((c) => ({ placa: c.placa, abertura: c.abertura, fim: c.situacao === "ENCERRADA" ? c.fechada : null }));
    const finsDaPlaca = agrupar(casosReinc.filter((c) => c.fim !== null), (c) => c.placa, () => []);
    function calcReinc(ini, fim) {
      const noP = casosReinc.filter((c) => c.abertura >= ini && c.abertura < fim), lista = [];
      for (const c of noP) {
        const antes = (finsDaPlaca.get(c.placa) || []).map((x) => x.fim).filter((f) => f <= c.abertura && c.abertura - f <= JANELA_REINC);
        if (antes.length) lista.push({ placa: c.placa, dias: Math.floor((c.abertura - Math.max(...antes)) / DIA) });
      }
      return { lista: lista.sort((a, b) => a.dias - b.dias), pct: noP.length ? r2(100 * lista.length / noP.length) : null, rep: lista.length, total: noP.length, cavalos: true };
    }

    const reinc = {};
    for (const p of intervalos) {
      const rc = calcReinc(p.ini, p.fim);
      if (p.ant) {
        const ra = calcReinc(p.ant.ini, p.ant.fim);
        rc.var_pp = rc.pct !== null && ra.pct !== null ? r2(rc.pct - ra.pct) : null;
      }
      reinc[p.id] = rc;
    }

    return { aceite, mttr, departamentos, sosCarretas, slaMin: SLA_ACEITE_MIN, embutido: false,
      reincidencia: { frota: reinc } };
  }

  // O.S em aberto do Power BI (01/12, Frota): Export com colunas DATA, PLACA, DEPARTAMENTO,
  // ORDEM DE SERVIÇO, DIAS PARADOS, OPERAÇÃO. Agrupa por departamento e por faixas de dias parados.
  function lerOsPowerBI(arq) {
    if (!arq) return null;
    const rows = (arq.linhas || []).slice(1);   // pula cabeçalho
    if (!rows.length) return null;
    const CAB = (arq.linhas[0] || []).map(c => String(c ?? "").trim());
    const ci = k => CAB.indexOf(k);
    const iDep = ci("DEPARTAMENTO"), iDias = ci("DIAS PARADOS"), iOp = ci("OPERAÇÃO"), iOS = ci("ORDEM DE SERVIÇO");
    const lista = rows.map(r => ({
      dep: String(r[iDep] ?? "").trim() || "(sem departamento)",
      dias: Number(r[iDias]) || 0,
      op: String(r[iOp] ?? "").trim() || null,
      os: r[iOS] != null ? String(r[iOS]).trim() : null,
    })).filter(r => r.os);
    const FAIXAS = [[0, 1], [1, 7], [7, 30], [30, Infinity]];
    const FAIXAS_ROT = ["Até 1 dia", "1 a 7 dias", "7 a 30 dias", "Mais de 30 dias"];
    const depMap = new Map();
    for (const r of lista) {
      depMap.set(r.dep, (depMap.get(r.dep) || 0) + 1);
    }
    const areas = [...depMap.entries()].sort((a, b) => b[1] - a[1]).map(([rot, n]) => ({ rot, n }));
    const faixas = FAIXAS.map(([a, b], i) => ({ rot: FAIXAS_ROT[i], n: lista.filter(r => r.dias >= a && r.dias < b).length }));
    return { n: lista.length, areas, faixas, geradoEm: arq.mtime || null };
  }

  /**
   * O cálculo inteiro (main() do Python).
   * @param {Object} b  { o706: [{nome, mtime, linhas}], b141: {nome, linhas}|null, caixinha: [...], revisoes: {nome, abas}|null,
   *                      abastecimentos: [...], perifericos: {nome, linhas}|null, cameras: [...], camerasHist: [...],
   *                      historico: {nome, linhas}|null, osPowerBI: {nome, linhas}|null, notasfiscais: {nome, linhas}|null, agora: Date }
   */
  // ─── Reabertura de O.S (v1.7.0, fim da tela de Custos) ─────────────────────────────────────────
  // Número oficial = a lista de solicitações de reabertura (decisão de 15/12). O 706 entra só com as O.S abertas e o %.
  // Solicitação reprovada fica de fora; a mesma O.S reaberta 3 vezes conta 3; mês = mês da solicitação (Criado).
  // Usuário = quem solicitou a reabertura, não quem errou. Desde a v1.8.0 vai com o nome (os dados são publicados só com
  // senha): curto em `rot`, como na Caixinha, e completo em `nome`. Nomes curtos iguais de pessoas diferentes: vai o completo.
  const REAB_INICIO = "2026-09";   // controlado desde 02/09/2026
  // Set–nov entraram uma única vez (706 de 15/12): ficam no próprio resultado (`abertas`) e nenhum 706 novo os muda.
  const REAB_FIXOS = new Set(["2026-09", "2026-10", "2026-11"]);
  const REAB_SETOR = { "EXTERNO S.O.S": "MANUTENÇÃO EXTERNA S.O.S", "MANUTENÇÃO CONCESSIONÁRIAS": "MANUTENÇÃO EXTERNA CONCESSIONÁRIAS" };   // nome na lista → nome no 706
  const REAB_MOTIVOS = 6;          // colunas do quadro setor x motivo; o resto vai em "Outros"

  function lerReaberturas(arq) {
    if (!arq) return null;
    const cab = (arq.linhas[0] || []).map((c) => String(c ?? "").trim());
    const falta = ["Criado", "Departamento", "Status", "Solicitante", "Título", "Motivo"].filter((c) => !cab.includes(c));
    if (falta.length) throw new Error("A lista de reabertura (" + arq.nome + ") não tem a coluna " + falta.join(", ") + ".");
    const limpo = (v) => (vazio(v) ? "" : String(v).split(/\s+/).filter(Boolean).join(" "));
    return objetos(arq.linhas, 0).map((x) => {
      const n = /(?:^|\D)(\d{6})(?!\d)/.exec(limpo(x["Título"]));   // "311202" ou "O.S: 311202"; sem 6 dígitos não é O.S
      return { criado: data(x.Criado), setor: limpo(x.Departamento).toUpperCase() || "NÃO INFORMADO", reaberta: norm(x.Status).startsWith("reaberta"),
        os: n ? Number(n[1]) : null, motivo: limpo(x.Motivo) || "Não informado", quem: norm(limpo(x.Solicitante)), nome: limpo(x.Solicitante) };
    }).filter((x) => x.criado !== null);
  }

  /**
   * @param anterior  o bloco `reabertura` já publicado: guarda as O.S abertas de cada mês. Sem a lista nova, ele continua valendo.
   * O mês corrente vem sempre do 706 enviado; mês passado que não é fixo só muda se o 706 trouxer mais O.S que o guardado.
   */
  function calcReabertura(arq, anterior, o0, iniMes, ultimoDia) {
    const abertas = { ...((anterior && anterior.abertas) || {}) };
    const doMes706 = {};
    for (const x of o0) {
      if (x.abertura === null) continue;
      const m = fAM(x.abertura);
      if (m < REAB_INICIO || m > fAM(iniMes)) continue;
      const g = doMes706[m] || (doMes706[m] = {});
      g[x.setor] = (g[x.setor] || 0) + 1;
    }
    const totalDe = (g) => soma(Object.values(g), (n) => n);
    for (const [m, g] of Object.entries(doMes706)) {
      if (abertas[m] && REAB_FIXOS.has(m)) continue;
      if (!abertas[m] || m === fAM(iniMes) || totalDe(g) > totalDe(abertas[m])) abertas[m] = g;
    }
    const todas = lerReaberturas(arq);
    if (!todas) return anterior ? { ...anterior, abertas } : null;
    const l = todas.filter((x) => x.reaberta && fAM(x.criado) >= REAB_INICIO && fAM(x.criado) <= fAM(iniMes));
    if (!l.length) return anterior ? { ...anterior, abertas } : null;
    const dist = (xs) => new Set(xs.filter((x) => x.os !== null).map((x) => x.os)).size;
    const pct = (d, ab) => (ab ? Math.round(1e6 * d / ab) / 1e4 : null);   // 4 casas: a tela arredonda para 1 (com 2 casas, 3,549 viraria 3,6)

    const mes = [];
    for (let m = data(REAB_INICIO + "-01"); m <= iniMes; m = somaMeses(m, 1)) {
      const k = fAM(m), y = l.filter((x) => fAM(x.criado) === k), ab = abertas[k] ? totalDe(abertas[k]) : null, d = dist(y);
      mes.push({ mes: k, abertas: ab, reab: y.length, dist: d, pct: pct(d, ab), parcial: m === iniMes });
    }
    const completo = mes.every((m) => m.abertas !== null);   // falta o 706 de algum mês: sem % geral, para não enganar
    const abTotal = completo ? soma(mes, (m) => m.abertas) : null;
    const motivos = contar(l.map((x) => x.motivo)).map(([rot, n]) => ({ rot, n }));
    const porSetor = [...agrupar(l, (x) => x.setor, () => []).entries()].sort((a, b) => b[1].length - a[1].length);
    const setores = porSetor.map(([rot, y]) => {
      const s706 = norm(REAB_SETOR[rot] || rot);
      const ab = completo ? soma(mes, (m) => soma(Object.entries(abertas[m.mes]), ([s, n]) => (norm(s) === s706 ? n : 0))) : null;
      return { rot, abertas: ab, reab: y.length, dist: dist(y), pct: pct(dist(y), ab) };
    });
    const top = motivos.slice(0, REAB_MOTIVOS).map((m) => m.rot), temOutros = motivos.length > REAB_MOTIVOS;
    const cruz = { motivos: temOutros ? [...top, "Outros"] : top, linhas: porSetor.map(([rot, y]) => {
      const v = top.map((t) => y.filter((x) => x.motivo === t).length);
      return { rot, v: temOutros ? [...v, y.length - soma(v, (n) => n)] : v };
    }) };
    const usuarios = [...agrupar(l, (x) => x.quem, () => []).values()].sort((a, b) => b.length - a.length)
      .map((y) => ({ rot: nomeCurto(y[0].nome), nome: y[0].nome || "Sem solicitante", n: y.length, dist: dist(y) }));
    const curtos = contar(usuarios.map((u) => u.rot)).filter(([, n]) => n > 1).map(([rot]) => rot);
    usuarios.forEach((u) => { if (curtos.includes(u.rot)) u.rot = u.nome; });
    return { desde: "02/09/2026", ate: fDMA(maxDe(todas.map((x) => x.criado))), ate706: fDMA(ultimoDia), abertas,
      total: { abertas: abTotal, reab: l.length, dist: dist(l), pct: pct(dist(l), abTotal) }, mes, motivos, setores, cruz, usuarios };
  }

  function calcular(b, mesAlvo) {
    let o0 = ler706(b.o706, b.oficina);
    const n = ler141(b.b141);
    const cx = lerCaixinha(b.caixinha);
    let iniMes, ultimoDia, momentoExtracao;
    const ultAbertura = maxDe(o0.map((x) => x.abertura));   // antes do corte do mês alvo
    if (mesAlvo) {
      const [anoA, mesA] = mesAlvo.split("-").map(Number);
      iniMes = Date.UTC(anoA, mesA - 1, 1);
      const fimMes = somaMeses(iniMes, 1);
      o0 = o0.filter((x) => x.abertura === null || x.abertura < fimMes);
      o0.forEach((x) => { if (x.enc !== null && x.enc >= fimMes) { x.enc = null; x.horas = null; } });
      if (!o0.some((x) => x.abertura !== null)) throw new Error("Nenhuma O.S com abertura até " + mesAlvo + ".");
      ultimoDia = fimMes - DIA;
      momentoExtracao = fimMes - 60000;
    } else {
      const ult = maxDe(o0.map((x) => x.abertura));
      if (ult === null) throw new Error("O 706 não tem nenhuma O.S com data de entrada.");
      iniMes = inicioMes(ult); ultimoDia = diaDe(ult);
      momentoExtracao = Math.max(ult, maxDe(o0.map((x) => x.enc)) ?? ult);
    }
    const periodos = montarPeriodos(iniMes, ultimoDia);
    const iniAnt = inicioMes(iniMes - DIA);
    const temMesAnt = o0.some((x) => x.abertura !== null && x.abertura < iniMes) && o0.some((x) => x.abertura !== null && x.abertura >= iniAnt);
    const fimAntMesmo = iniAnt + (ultimoDia + DIA - iniMes);
    const oTodas = custoPorOs(o0, n);
    const o = oTodas.filter((x) => SETORES_BI.has(norm(x.setor)));
    o.forEach((x) => { x.cat = categoria(x.Classificacao); });
    const doMes = (x) => x.abertura !== null && x.abertura >= iniMes;
    const anterior = (p, i) => (p.id === "mes" ? (temMesAnt ? [iniAnt, fimAntMesmo] : null) : i > 0 ? [periodos[i - 1].ini, periodos[i - 1].fim] : null);
    const semanas = periodos.filter((p) => p.id !== "mes");
    const areas = { custos: {}, semirreboques: {}, oficina: {}, frota: {}, sos: {}, concessionarias: {}, acidentes: {}, perifericos: {} };
    const setorEh = (s) => (x) => x.setor === s;

    function trArea(mask) {
      const out = {};
      periodos.forEach((p, i) => {
        const t = tempoReparo(o, mask, p.ini, p.fim);
        const a = p.id !== "mes" ? anterior(p, i) : null;
        t.ant = a ? tempoReparo(o, mask, a[0], a[1]).media : null;
        t.var = cmp(t.media, t.ant);
        out[p.id] = t;
      });
      const serie = semanas.map((p) => { const t = tempoReparo(o, mask, p.ini, p.fim); return { rot: p.rotulo, id: p.id, v: t.media, n: t.n }; });
      return [out, serie];
    }

    // ---- Custos: custo de manutenção e Caixinha ----
    const t = {};
    const baseCusto = (x) => doMes(x);
    const cxEm = (i0, i1) => cx.filter((y) => y.criado !== null && y.criado >= i0 && y.criado < i1);
    const somaV = (l) => soma(l, (y) => y.valor);
    const somaC = (l) => soma(l, (y) => y.custo);
    periodos.forEach((p, i) => {
      const x = abertasEm(o, baseCusto, p.ini, p.fim);
      const r = {};
      for (const c of ["Corretiva", "Preventiva"]) { const y = x.filter((z) => z.cat === c); r[c] = { valor: r2(somaC(y)), n: y.length }; }
      const dentro = x.filter((z) => z.cat !== "Fora da regra");
      const tot = somaC(dentro);
      r.total = r2(tot);
      r.pct_nf = tot ? r2(100 * somaC(dentro.filter((z) => z.tem_nf)) / tot) : null;
      const pc = agrupar(dentro, (z) => z.Classificacao, () => []);
      r.classes = [...pc.entries()].map(([k, l]) => [k, somaC(l), l]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
        .map(([k, v, l]) => ({ rot: nomeClassificacao(k), v: r2(v), n: l.length, cat: l[0].cat }));
      if (i > 0 && p.id !== "mes") {
        const xa = abertasEm(o, baseCusto, periodos[i - 1].ini, periodos[i - 1].fim);
        for (const c of ["Corretiva", "Preventiva"]) r[c].var = cmp(r[c].valor, somaC(xa.filter((z) => z.cat === c)));
      }
      if (cx) {
        const y = cxEm(p.ini, p.fim);
        const porChave = (f) => [...agrupar(y, f, () => []).entries()].map(([k, l]) => [k, somaV(l), l.length])
          .sort((a2, b2) => b2[1] - a2[1] || (a2[0] < b2[0] ? -1 : 1)).map(([rot, v, nn]) => ({ rot, v: r2(v), n: nn }));
        r.caixinha = { valor: r2(somaV(y)), n: y.length, medio: y.length ? r2(somaV(y) / y.length) : null,
          grupos: ["Corretiva", "Preventiva", "Socorro, guincho e outros"].map((g) => { const z = y.filter((w) => w.grupo === g); return { rot: g, v: r2(somaV(z)), n: z.length }; }),
          aprovadores: porChave((w) => w.aprovador), solicitantes: porChave((w) => w.solicitante) };
        if (i > 0 && p.id !== "mes") r.caixinha.var = cmp(r.caixinha.valor, somaV(cxEm(periodos[i - 1].ini, periodos[i - 1].fim)));
        else if (p.id === "mes" && (minDe(cx.map((w) => w.criado)) ?? Infinity) <= iniAnt) r.caixinha.var = cmp(r.caixinha.valor, somaV(cxEm(iniAnt, fimAntMesmo)));
      }
      t[p.id] = r;
    });
    t.serie = semanas.map((p) => ({ rot: p.rotulo, id: p.id, Corretiva: t[p.id].Corretiva.valor, Preventiva: t[p.id].Preventiva.valor }));
    t.custo_mes = [];
    for (let m = Date.UTC(ano(iniMes), 0, 1); m <= iniMes; m = somaMeses(m, 1)) {
      const x = abertasEm(o, () => true, m, somaMeses(m, 1));
      const yc = x.filter((z) => z.cat === "Corretiva"), yp = x.filter((z) => z.cat === "Preventiva");
      t.custo_mes.push({ mes: fAM(m), c: r2(somaC(yc)), nc: yc.length, p: r2(somaC(yp)), np: yp.length });
    }
    const baseReg = abertasEm(o, baseCusto, iniMes, ultimoDia + DIA).filter((x) => x.cat === "Corretiva" || x.cat === "Preventiva");
    const nomesCl = [...new Set(baseReg.map((x) => nomeClassificacao(x.Classificacao)))].sort();
    t.reg = { classes: nomesCl, os: baseReg.map((x) => [diaN(x.abertura), x.cat === "Corretiva" ? 0 : 1, nomesCl.indexOf(nomeClassificacao(x.Classificacao)), r2(x.custo), x.tem_nf ? 1 : 0]) };
    if (cx) {
      const y = cxEm(iniMes, ultimoDia + DIA);
      const aps = [...new Set(y.map((w) => w.aprovador))].sort(), sols = [...new Set(y.map((w) => w.solicitante))].sort();
      Object.assign(t.reg, { aprovadores: aps, solicitantes: sols, cx: y.map((w) => [diaN(w.criado), r2(w.valor), aps.indexOf(w.aprovador), sols.indexOf(w.solicitante)]) });
      const diasMes = diaN(somaMeses(iniMes, 1) - DIA), decorridos = diaN(ultimoDia);
      const fer = feriados(ano(iniMes));
      const tipoDia = (d) => { const ms = iniMes + (d - 1) * DIA; return fer.has(ms) || semana(ms) === 6 ? "dom" : semana(ms) === 5 ? "sab" : "util"; };
      const reais = {}, qtd = {};
      for (let d = 1; d <= decorridos; d++) { reais[d] = 0; qtd[d] = 0; }
      for (const w of y) { const d = diaN(w.criado); reais[d] = (reais[d] || 0) + w.valor; qtd[d] = (qtd[d] || 0) + 1; }
      const somaReais = soma(Object.keys(reais).filter((d) => +d <= decorridos), (d) => reais[d]);
      const mediaGeral = decorridos ? somaReais / decorridos : 0;
      const perfil = {};
      for (const k of ["util", "sab", "dom"]) {
        const vs = []; for (let d = 1; d <= decorridos; d++) if (tipoDia(d) === k) vs.push(reais[d]);
        perfil[k] = { media: vs.length ? r2(soma(vs, (v) => v) / vs.length) : r2(mediaGeral), dias: vs.length };
      }
      t.cx_dia = [];
      for (let d = 1; d <= diasMes; d++) {
        const proj = d > decorridos;
        t.cx_dia.push({ d, tipo: tipoDia(d), v: proj ? perfil[tipoDia(d)].media : r2(reais[d]), n: proj ? null : (qtd[d] || 0), proj });
      }
      const resto = soma(t.cx_dia.filter((x) => x.proj), (x) => x.v);
      t.cx_proj = { mes: r2(somaReais + resto), real: r2(somaReais), resto: r2(resto), perfil, decorridos, dias_mes: diasMes,
        feriados: [...fer].sort((a2, b2) => a2 - b2).filter((f) => mesN(f) === mesN(iniMes) && ano(f) === ano(iniMes)).map(fDM) };
      const iniSerie = Math.max(data(CAIXINHA_DESDE), somaMeses(iniMes, -11));
      const ys = cxEm(iniSerie, ultimoDia + DIA);
      t.cx_mes = [];
      for (let m = inicioMes(iniSerie); m <= iniMes; m = somaMeses(m, 1)) {
        const z = ys.filter((w) => inicioMes(w.criado) === m);
        t.cx_mes.push({ mes: fAM(m), v: r2(somaV(z)), n: z.length, atual: m === iniMes });
      }
    }
    // Só no mês corrente: o quadro é o acumulado desde 02/09 e os arquivos dos meses fechados não mudam.
    if (!mesAlvo) { const rb = calcReabertura(b.reabertura, b.reaberturaAnterior, o0, iniMes, ultimoDia); if (rb) t.reabertura = rb; }
    areas.custos = t;

    // ---- Tendência (Semirreboques e Oficina) ----
    const iniTend = temMesAnt ? iniAnt : iniMes;
    const tend = semanasTendencia(iniTend, ultimoDia).filter((w) => w.ini >= iniTend);
    tend.forEach((w) => { w.pids = periodos.filter((p) => Math.floor((Math.min(w.fim, p.fim) - Math.max(w.ini, p.ini)) / DIA) >= 4).map((p) => p.id); });
    const tendRot = (w) => ({ rot: w.rot, faixa: w.faixa + (w.andamento ? " · em andamento" : ""), pids: w.pids });

    // ---- Semirreboques: semirreboques ----
    const mCarr = (x) => x.setor === SETOR.carretas && x.semirreboque;
    const mSosSr = (x) => x.setor === SETOR.sos && x.semirreboque;
    let [tr, serie] = trArea(mCarr);
    const c = { reparo: tr, reparo_serie: serie, sos: {} };
    periodos.forEach((p, i) => {
      const qt = abertasEm(o, mSosSr, p.ini, p.fim).length;
      const a = anterior(p, i);
      const qa = a ? abertasEm(o, mSosSr, a[0], a[1]).length : null;
      c.sos[p.id] = { n: qt, ant: qa, var: cmp(qt, qa),
        rot_ant: p.id === "mes" ? `${fDM(iniAnt)} a ${fDM(fimAntMesmo - DIA)}` : (i > 0 ? periodos[i - 1].rotulo : null) };
    });
    c.sos_mes_ant_total = temMesAnt ? abertasEm(o, mSosSr, iniAnt, iniMes).length : null;
    c.sos_serie = semanas.map((p) => ({ rot: p.rotulo, id: p.id, v: c.sos[p.id].n }));
    c.out = { reparo: temMesAnt ? tempoReparo(o, mCarr, iniAnt, iniMes).media : null, sos: c.sos_mes_ant_total };
    c.tend = tend.map((w) => { const tr2 = tempoReparo(o, mCarr, w.ini, w.fim);
      return { ...tendRot(w), sos: abertasEm(o, mSosSr, w.ini, w.fim).length, reparo: tr2.media, n: tr2.n }; });
    areas.semirreboques = c;

    // ---- Oficina: oficina interna, sem a retirada de peça: é saída de material, como no almoxarifado ----
    const mOf = (x) => x.setor === SETOR.oficina && !x.retiradaPeca;
    [tr, serie] = trArea(mOf);
    const rv = { reparo: tr, reparo_serie: serie, apc: {} };
    periodos.forEach((p, i) => {
      const v = atendPorColaborador(o, mOf, p.ini, p.fim);
      const a = anterior(p, i);
      const va = a ? atendPorColaborador(o, mOf, a[0], a[1]) : null;
      v.var = va ? cmp(v.v, va.v) : null;
      rv.apc[p.id] = v;
    });
    rv.out = { reparo: temMesAnt ? tempoReparo(o, mOf, iniAnt, iniMes).media : null };
    rv.tend = tend.map((w) => { const tr2 = tempoReparo(o, mOf, w.ini, w.fim);
      return { ...tendRot(w), reparo: tr2.media, n: tr2.n, ...atendPorColaborador(o, mOf, w.ini, w.fim) }; });
    // Classifica cada colaborador como eletricista ou mecânico pelo histórico completo dos serviços
    const PALAVRAS_ELET = ["eletric", "bateria", "lampada", "partida", "alternador", "tomada", "sirene", "cabo de for", "carga e anali", "transferencia de carga", "cabo de forca", "cabo de fraca"];
    const normServ = s => String(s).normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const ehServEletrico = s => PALAVRAS_ELET.some(k => normServ(s).includes(k));
    const colabTipo = new Map();
    {
      const totais = new Map();
      for (const x of o) {
        if (x.setor !== SETOR.oficina || x.retiradaPeca || !x.mec || x.cancelada) continue;
        if (!totais.has(x.mec)) totais.set(x.mec, { total: 0, elet: 0 });
        const t = totais.get(x.mec);
        t.total++;
        if (ehServEletrico(x.servico || "")) t.elet++;
      }
      for (const [nome, t] of totais)
        colabTipo.set(nome, t.total > 0 && t.elet / t.total >= 0.35 ? "eletricista" : "mecanico");
    }
    // Desistências: Conjunto === "DESISTÊNCIA" ficam fora da conta de atendimentos
    const ehDesist = x => x.desistencia === true;
    const porMecanico = (i0, i1, tipo) => new Map(contar(o.filter((x) => mOf(x) && !x.cancelada && !ehDesist(x) && x.enc !== null && x.enc >= i0 && x.enc < i1 && x.mec !== null && (!tipo || colabTipo.get(x.mec) === tipo)).map((x) => x.mec)));
    rv.mecs = {}; rv.mecs_elet = {}; rv.mecs_mec = {}; rv.desist = {}; rv.dias_rv = {};
    periodos.forEach((p, i) => {
      const at = porMecanico(p.ini, p.fim), atEl = porMecanico(p.ini, p.fim, "eletricista"), atMec = porMecanico(p.ini, p.fim, "mecanico");
      const a = p.id !== "mes" ? anterior(p, i) : null;
      const an = a ? porMecanico(a[0], a[1]) : null, anEl = a ? porMecanico(a[0], a[1], "eletricista") : null, anMec = a ? porMecanico(a[0], a[1], "mecanico") : null;
      const dias = r2((p.fim - p.ini) / 86400000);
      const toRow = (map, ant) => ([k, v]) => ({ rot: nomeMecanico(k), n: v, ant: ant ? (ant.get(k) || 0) : null, dias });
      rv.mecs[p.id]      = [...at.entries()].map(toRow(at, an));
      rv.mecs_elet[p.id] = [...atEl.entries()].map(toRow(atEl, anEl));
      rv.mecs_mec[p.id]  = [...atMec.entries()].map(toRow(atMec, anMec));
      // Desistências no período
      rv.desist[p.id] = o.filter(x => mOf(x) && !x.cancelada && ehDesist(x) && x.enc !== null && x.enc >= p.ini && x.enc < p.fim).length;
      // Dados diários: um slot por dia do período
      const diaSlots = [];
      for (let d = p.ini; d < p.fim; d += DIA) {
        const fim2 = d + DIA;
        const osNoDia = o.filter(x => mOf(x) && !x.cancelada && x.enc !== null && x.enc >= d && x.enc < fim2);
        const normais = osNoDia.filter(x => !ehDesist(x));
        const desistD = osNoDia.filter(x => ehDesist(x)).length;
        const mecMap = new Map(contar(normais.filter(x => x.mec !== null).map(x => x.mec)));
        const eletMap = new Map(contar(normais.filter(x => x.mec !== null && colabTipo.get(x.mec) === "eletricista").map(x => x.mec)));
        const mecMMap = new Map(contar(normais.filter(x => x.mec !== null && colabTipo.get(x.mec) === "mecanico").map(x => x.mec)));
        const semMO = normais.filter(x => x.mec === null).length;
        diaSlots.push({ d: fDM(d), ts: d, total: normais.length, desist: desistD, semMO,
          mecs_elet: [...eletMap.entries()].map(([k, v]) => ({ rot: nomeMecanico(k), n: v })),
          mecs_mec:  [...mecMMap.entries()].map(([k, v]) => ({ rot: nomeMecanico(k), n: v })) });
      }
      rv.dias_rv[p.id] = diaSlots;
    });
    areas.oficina = rv;

    // ---- Frota: O.S em aberto, MTTR, reincidência ----
    // A lista do Power BI é uma foto de agora: só vale no mês corrente (v1.8.0).
    const jm = { abertas: {}, reinc: {}, osPowerBI: mesAlvo ? null : lerOsPowerBI(b.osPowerBI) };
    [jm.mttr, jm.mttr_serie] = trArea((x) => x.setor !== SETOR.lavagem);
    periodos.forEach((p, i) => {
      const momento = Math.min(p.fim - 60000, momentoExtracao);
      const ab = osEmAberto(oTodas, momento);
      if (i > 0 && p.id !== "mes") ab.var = cmp(ab.n, osEmAberto(oTodas, periodos[i - 1].fim - 60000).n);
      ab.momento = `${fDM(momento)} ${fHM(momento)}`;
      jm.abertas[p.id] = ab;
      const rc = reincidencia(o, p.ini, p.fim, iniMes);
      const a = anterior(p, i);
      if (a) {
        const ra = reincidencia(o, a[0], a[1], p.id === "mes" ? iniAnt : iniMes);
        rc.ant = ra.pct;
        rc.var_pp = rc.pct !== null && ra.pct !== null ? r2(rc.pct - ra.pct) : null;
      }
      jm.reinc[p.id] = rc;
    });
    areas.frota = jm;

    // ---- Tempo de reparo por setor ----
    for (const [k, s] of [["sos", "sos"], ["concessionarias", "concessionarias"], ["acidentes", "sinistro"]]) {
      const [r, sr] = trArea(setorEh(SETOR[s]));
      areas[k] = { reparo: r, reparo_serie: sr };
    }

    // ---- Acidentes: km rodado (índice de sinistralidade) ----
    const ab = lerAbastecimentos(b.abastecimentos);
    if (ab && ab.linhas.length) {
      const fimDados = ultimoDia + DIA;
      const cols = [...periodos.map((p) => p.id), "ant_mes"];
      const ints = [...periodos.map((p) => [p.ini, Math.min(p.fim, fimDados)]), [iniAnt, fimAntMesmo]];
      const primeiro = Math.max(inicioMes(minDe(ab.linhas.map((x) => x.data))), somaMeses(iniMes, -5));
      for (let m = primeiro; m <= iniMes; m = somaMeses(m, 1)) { cols.push(fAM(m)); ints.push([m, Math.min(somaMeses(m, 1), fimDados)]); }
      const placas = {};
      ints.forEach(([i0, i1], k) => {
        const s = new Map();
        for (const x of ab.linhas) if (x.data >= i0 && x.data < i1) s.set(x.placa, (s.get(x.placa) || 0) + x.km);
        for (const [pl, v] of [...s.entries()].sort((a2, b2) => (a2[0] < b2[0] ? -1 : 1))) (placas[pl] ||= new Array(ints.length).fill(0))[k] = Math.round(v);
      });
      areas.acidentes.km = { cols, placas, fora: ab.fora, ate: fDM(maxDe(ab.linhas.map((x) => x.data))) };
    }

    // ---- Periféricos ----
    const iniRecente = ultAbertura === null ? iniMes : inicioMes(ultAbertura);
    const mp = lerPerifericos(b.perifericos, iniRecente);
    // Mês fechado: só vale a relação de câmeras até aquele mês, nunca a de um mês posterior (v1.8.0).
    const cams = lerCameras(b.cameras, iniRecente, b.camerasHist).filter((x) => !mesAlvo || x.mes <= fAM(iniMes));
    areas.perifericos = { meses: mp || [], mes_atual: fAM(iniMes), cameras: cams };

    // ---- Notas fiscais emitidas × recebidas pelo Fiscal (só a planilha da QIVE, STATUS NF) ----
    const nfEmitidas = lerNotasFiscais(b.notasfiscais);
    if (nfEmitidas && nfEmitidas.length) {
      areas.notas = { emitidas: cruzarNotas(nfEmitidas, periodos, iniMes, ultimoDia), prazo: regraPrazo(nfEmitidas, iniMes) };
      /* Os meses anteriores pela planilha de agora (v1.15.0): o arquivo de um mês fechado antes da v1.14.0 traz as notas pela regra
         antiga (141), e a tela abria vazia nele. O arquivo fechado não muda: a tela busca aqui. */
      if (!mesAlvo) {
        const meses = {}, primeira = inicioMes(minDe(nfEmitidas.map((x) => x.emissao)));
        for (let k = 1, m = somaMeses(iniMes, -1); k <= 5 && m >= primeira; k++, m = somaMeses(m, -1)) {
          const ultimoDoMes = somaMeses(m, 1) - DIA;
          meses[fAM(m)] = cruzarNotas(nfEmitidas, montarPeriodos(m, ultimoDoMes), m, ultimoDoMes).mes;
        }
        if (Object.keys(meses).length) areas.notas.meses = meses;
      }
    }

    // ---- Revisões ----
    const cc = lerRevisoes(b.revisoes);
    if (cc) {
      areas.revisoes = indicadoresRevisoes(cc, periodos);
      // As pendências são uma foto da planilha de agora: só valem no mês corrente, como o cenário atual (v1.8.0).
      if (mesAlvo) { areas.revisoes.pend = null; areas.revisoes.venc = null; }
    }

    const agora = b.agora instanceof Date ? b.agora : new Date();
    const nomes = (l) => porData(l || []).map((a) => a.nome);            // do mais antigo ao mais novo, como o Python
    const casosPortal = lerHistorico(b.historico);
    const portal = construirPortal(casosPortal, periodos, iniMes, lerMovimentacoes(b.movimentacoes, casosPortal), b.cargas) || {};

    // Cenário atual (Concessionárias e Acidentes): o histórico é uma foto de agora, então só vale no mês corrente. Concessionárias
    // conta só cavalos, como o "em manutenção por marca" do Portal; Acidentes, tudo o que está em Sinistros.
    const marcas = casosPortal && !mesAlvo ? marcasDaFrota(oTodas, casosPortal) : null;
    if (marcas) {
      areas.concessionarias.emAberto = cenarioPortal(casosPortal, "CONCESSIONARIAS", marcas, true);
      areas.acidentes.emAberto = cenarioPortal(casosPortal, "SINISTROS", marcas, false);
    }

    if (casosPortal && casosPortal.length) {
      const osAbertas706 = new Map();
      for (const x of oTodas) {
        if (!x.cancelada && x.enc === null && x.OS)
          osAbertas706.set(String(Math.trunc(x.OS)), { placa: x.Placa, area: nomeSetor(x.setor) });
      }
      const comCasoSet = new Set();
      const deveriamFechar = [];
      for (const c of casosPortal) {
        if (!c.os) continue;
        if (!osAbertas706.has(c.os)) continue;
        comCasoSet.add(c.os);
        if (c.situacao === "ENCERRADA" && c.fechada !== null) {
          const h = (momentoExtracao - c.fechada) / 3600000;
          if (h >= 4) {
            const i7 = osAbertas706.get(c.os);
            deveriamFechar.push({ os: c.os, placa: c.placa || i7.placa, area: c.dep || i7.area, horas: Math.round(h) });
          }
        }
      }
      deveriamFechar.sort((a, b) => b.horas - a.horas);
      const porAreaMap = new Map();
      for (const x of deveriamFechar) porAreaMap.set(x.area, (porAreaMap.get(x.area) || 0) + 1);
      const osFecharData = {
        total: deveriamFechar.length, comCaso: comCasoSet.size,
        lista: deveriamFechar.slice(0, 50),
        porArea: [...porAreaMap.entries()].sort((a, b) => b[1] - a[1]).map(([rot, n]) => ({ rot, n })),
      };
      portal.osFechar = { frota: {} };
      for (const p of periodos) portal.osFechar.frota[p.id] = osFecharData;
    }

    if (casosPortal && casosPortal.length && ab && ab.linhas.length) {
      const sinistCasos = casosPortal.filter((c) => c.dep === "SINISTROS");
      const placasPortal = new Set(casosPortal.map((c) => c.placa.replace(/[^A-Z0-9]/g, "")).filter(Boolean));
      const placasFora = ab ? [...new Set(ab.linhas.map((x) => x.placa))].filter((p) => !placasPortal.has(p)).length : 0;
      const kmEm = (ini, fim) => {
        let t = 0;
        for (const x of ab.linhas) if (x.data >= ini && x.data < fim && placasPortal.has(x.placa)) t += x.km;
        return t;
      };
      const sinEm = (ini, fim) => sinistCasos.filter((c) => {
        const d = c.dataOcorrencia || c.abertura;
        return d >= ini && d < fim;
      }).length;
      const porPeriodo = {};
      periodos.forEach((p, i) => {
        const n = sinEm(p.ini, p.fim), km = kmEm(p.ini, p.fim);
        const indice = km > 0 ? r2(n / km * 1e6) : null;
        const a = p.id === "mes" ? (temMesAnt ? [iniAnt, fimAntMesmo] : null)
          : i > 0 ? [periodos[i - 1].ini, periodos[i - 1].fim] : null;
        let var_ = null;
        if (a) {
          const nA = sinEm(a[0], a[1]), kmA = kmEm(a[0], a[1]);
          const iA = kmA > 0 ? nA / kmA * 1e6 : null;
          if (indice != null && iA != null && iA > 0) var_ = r2(100 * (indice - iA) / iA);
        }
        porPeriodo[p.id] = { indice, n, km, var: var_ };
      });
      const meses = [];
      const primSin = minDe(sinistCasos.map((c) => c.dataOcorrencia || c.abertura));
      const primMes = primSin ? Math.max(inicioMes(primSin), somaMeses(iniMes, -5)) : iniMes;
      const fimDoPainel = periodos.find((p) => p.id === "mes").fim;   // o mês do painel para no mesmo dia do cartão (v1.15.0)
      for (let m = primMes; m <= iniMes; m = somaMeses(m, 1)) {
        const fim = Math.min(somaMeses(m, 1), fimDoPainel);
        const n = sinEm(m, fim), km = kmEm(m, fim);
        meses.push({ mes: fAM(m), indice: km > 0 ? r2(n / km * 1e6) : null, n, km, parcial: m === iniMes });
      }
      portal.sinistralidade = { acidentes: { porPeriodo, meses, placasFora } };
    }

    return {
      mes: `${cap(MESES[mesN(iniMes) - 1])} ${ano(iniMes)}`,
      mes_ant: temMesAnt ? MESES[mesN(iniAnt) - 1] : null,
      ate: fDMA(ultimoDia), ini_iso: fISO(iniMes), fim_iso: fISO(ultimoDia),
      gerado: fGerado(agora),
      portal, marcas,
      fontes: { "706": nomes(b.o706), oficina: b.oficina ? b.oficina.nome : null, "141": b.b141 ? b.b141.nome : null, caixinha: nomes(b.caixinha).reverse().join(" + ") || null,
        revisoes: b.revisoes ? b.revisoes.nome : null, perifericos: b.perifericos ? b.perifericos.nome : null,
        cameras: nomes(b.cameras).join(", ") || null, abastecimentos: nomes(b.abastecimentos).reverse().join(" + ") || null,
        historico: b.historico ? b.historico.nome : null, movimentacoes: b.movimentacoes ? b.movimentacoes.nome : null,
        reabertura: b.reabertura ? b.reabertura.nome : null, notasfiscais: b.notasfiscais ? b.notasfiscais.nome : null },
      periodos: periodos.map((p) => ({ id: p.id, rotulo: p.rotulo, faixa: p.faixa, d1: diaN(p.ini), d2: diaN(Math.min(p.fim - DIA, ultimoDia)) })),
      areas,
      metas: { aceite: { sos: META_ACEITE_SOS } },
      projetos: cfg().projetos.map((p) => ({ ...p, status: p.status || (p.prazo ? "Em desenvolvimento" : "") })),
    };
  }

  /**
   * Qual base é cada arquivo da pasta (o mesmo começo de nome que o Python procurava). Nome fixo recomendado
   * entre parênteses; os outros nomes que começam igual também valem.
   */
  const BASES = [
    // Antes do o706 (o primeiro que casa vale): "706 ... OFICINA ..." é o da Oficina Interna, com o mecânico.
    { id: "oficina", rotulo: "706 · Oficina Interna (exportação diária, com o mecânico)", re: /^706.*oficina/i, exemplo: "706 - OFICINA INTERNA.xls" },
    // Desde 18/11 vem do Power BI: o fluxo n8n grava "706 - ORDEM DE SERVIÇO <MÊS>.xlsx" (e os apaga quando saem do período).
    { id: "o706", rotulo: "706 · Power BI (fluxo do n8n, demais setores)", re: /^706/i, varios: true, exemplo: "706 - ....xls",
      falta: "Nenhum arquivo · o fluxo do n8n grava aqui (dias úteis, 7h, 11h e 15h)" },
    { id: "b141", rotulo: "141 · notas de entrada", re: /^141/i, exemplo: "141 - ....xls" },
    { id: "caixinha", rotulo: "Caixinha · Solicitações de Depósitos", re: /^(solicita.*dep|cai?xinha)/i, varios: true, exemplo: "Solicitações de Depósitos.xlsx" },
    { id: "revisoes", rotulo: "Revisões · pendentes e realizadas", re: /^(indicadores \S+\.xls|revisoes pendentes)/i, exemplo: "REVISÕES PENDENTES.xlsx" },
    { id: "abastecimentos", rotulo: "Relatório de Abastecimentos (km)", re: /bastecimento/i, varios: true, exemplo: "Relatório de Abastecimentos.xlsx" },
    { id: "perifericos", rotulo: "Custo Periféricos", re: /^custo perif/i, exemplo: "Custo Periféricos.xlsx" },
    { id: "cameras", rotulo: "Câmeras com problemas", re: /^cameras com problema/i, varios: true, exemplo: "CAMERAS COM PROBLEMAS.xlsx" },
    { id: "historico", rotulo: "Histórico do Portal (aceite e MTTR)", re: /^disponibilidade_ocorrencias/i, exemplo: "Disponibilidade_Ocorrencias.xlsx" },
    // v1.6.0: a lista Movimentacoes do SharePoint, pela consulta do Power Query (Dados → Atualizar Tudo e salvar).
    { id: "movimentacoes", rotulo: "Movimentações do Portal (MTTR até a entrega)", re: /^movimenta/i, exemplo: "Movimentacoes-Portal.xlsx" },
    { id: "osPowerBI", rotulo: "O.S em aberto · Power BI", re: /^ordem de servi/i, exemplo: "Ordem de Serviço Power BI.xlsx" },
    // v1.7.0: a lista vem sempre inteira, então o arquivo novo substitui o anterior no gerenciador (substitui).
    { id: "reabertura", rotulo: "Reabertura de O.S · lista de solicitações", re: /^reabertura/i, substitui: true, exemplo: "Reabertura Lists.xlsx" },
    { id: "notasfiscais", rotulo: "Notas Fiscais Emitidas", re: /^notas\s*fiscais\s*emitidas/i, substitui: true, exemplo: "Notas Fiscais Emitidas.xlsx" },
  ];
  /**
   * Só as colunas que o cálculo usa de cada base grande, na mesma posição de cabeçalho. É o que o navegador guarda
   * de cada arquivo (por versão): ler o 706 ou o Caixinha inteiro leva de 10 a 20 s, e eles mudam pouco.
   * Base pequena (Revisões, Periféricos) vai inteira.
   */
  const COLUNAS = {
    o706: ["OS", "Data/Hora Entrada", "Data Encerramento", "Setor OS", "Situação Item", "Classificacao", "Total", "Placa",
      "Marca", "Modelo", "Tipo Veiculo", "Conjunto", "Funcionário Cadastro", "Servicos Solicitados", "Filial OS"],
    b141: ["FORNECEDOR", "Nº DOCTO.", "SERIE", "QTD", "VL UNIT", "VR. NOTA", "OS",
      "DAT. REFER", "EMISSÃO", "TIPONF", "TAREFA", "CFOP", "SERVIÇO",   // desde 04/12 (Notas fiscais): lançamento, emissão, tipo e classificação da nota
      "CNPJ FORNECEDOR"],   // desde 21/12: cruzamento com as notas emitidas (QIVE); no fim, para não desalinhar um 141 que não a tenha
    caixinha: ["ID", "Criado", "Status", "Classificação", "Finalidade", "Valor", "Gestor", "Solicitante"],
    abastecimentos: ["Cod Abastecimento", "Placa", "Data", "Diferença Km"],
    historico: ["Departamento", "TipoVeiculo", "TempoAteAceite", "Duracao", "CasoAbertoEm", "FechadaEm", "Situacao", "DuracaoNoDepartamento", "Placa", "OrdemServico", "DataOcorrencia",
      "EstadoAtual", "Operacao", "EntregueEm", "EtapaManutencao"],   // EntregueEm: quando o portal exportar (MTTR até a entrega)
    // Observacao: só a marca de exclusão pelo Histórico fica guardada (ver reduzir), nunca o texto livre.
    movimentacoes: ["Placa", "Evento", "StatusDe", "StatusPara", "TipoManutencao", "DataHora", "Observacao", "DataOcorrencia", "Departamento", "SinistroPositivo"],
    reabertura: ["ID", "Criado", "Departamento", "Status", "Solicitante", "Título", "Motivo"],   // sem Gestor e sem Observação (texto livre)
    notasfiscais: ["Número NF", "Nome Emitente", "CNPJ Emitente", "Valor Qive", "DATA EMISSÃO", "CNPJ Destinatário", "Empresa Destinatária",
      "STATUS NF"],   // v1.14.0: LANÇADO = recebida pelo Fiscal
  };
  COLUNAS.oficina = COLUNAS.o706;
  function reduzir(baseId, abas) {
    let primeira = abas[Object.keys(abas)[0]] || [];
    if (baseId === "movimentacoes") {   // a aba da consulta (a planilha pode ter abas vazias)
      const aba = Object.values(abas).find((l) => (l[0] || []).some((c) => String(c ?? "").trim() === "Evento"));
      if (aba) primeira = aba;
    }
    if (baseId === "reabertura") {   // a aba da lista (a planilha pode ter abas de análise)
      const aba = Object.values(abas).find((l) => ["Criado", "Motivo"].every((c) => (l[0] || []).some((v) => String(v ?? "").trim() === c)));
      if (aba) primeira = aba;
    }
    if (baseId === "notasfiscais") {
      const aba = Object.entries(abas).find(([n]) => /maroni.*tks|tks.*maroni/i.test(n));
      if (aba) primeira = aba[1];
    }
    if (baseId === "revisoes") {   // as abas que contam (a de postos homologados da REVISÕES PENDENTES não entra)
      return { linhas: primeira, abas: Object.fromEntries(Object.entries(abas).filter(([n]) => !/postos/i.test(n))) };
    }
    if (!COLUNAS[baseId]) return { linhas: primeira };
    const h = baseId === "o706" || baseId === "oficina" ? cab706(primeira)
      : baseId === "b141" ? primeira.findIndex((l) => (l || []).some((c) => String(c ?? "").trim() === "VR. NOTA")) : 0;
    if (h < 0) return { linhas: primeira };
    const cab = (primeira[h] || []).map((c) => String(c ?? "").trim());
    const idx = COLUNAS[baseId].map((c) => cab.indexOf(c)).filter((i) => i >= 0);
    const linhas = [...new Array(h).fill([]), ...primeira.slice(h).map((l) => idx.map((i) => { const v = (l || [])[i]; return v === undefined ? null : v; }))];
    if (baseId === "movimentacoes") {   // minimização: da Observacao (texto livre) só a marca de exclusão pelo Histórico
      const iObs = (linhas[h] || []).indexOf("Observacao");
      if (iObs >= 0) for (let r = h + 1; r < linhas.length; r++) {
        const v = linhas[r][iObs];
        linhas[r][iObs] = String(v ?? "").trim().startsWith(PREFIXO_EXCLUSAO_HIST) ? PREFIXO_EXCLUSAO_HIST : null;
      }
    }
    return { linhas };
  }

  function baseDoArquivo(nome) {
    const n = norm(nome);
    if (!/\.(xlsx?|xlsm)$/i.test(String(nome)) || String(nome).startsWith("~$")) return null;   // ~$ = temporário do Excel
    return BASES.find((b) => b.re.test(n)) || null;
  }

  // Versão das REGRAS deste arquivo. O cálculo guardado no SharePoint só vale com a mesma versão: mudou uma
  // regra (ou o formato do D), suba este número para todos recalcularem. Versão nova do portal sem mudança
  // aqui NÃO obriga a recalcular (quem abrisse primeiro esperaria a leitura das bases).
  function mesesDisponiveis(b) {
    try {
      const o0 = ler706(b.o706, b.oficina);
      const meses = new Set();
      for (const x of o0) if (x.abertura !== null) meses.add(fAM(x.abertura));
      return [...meses].sort();
    } catch { return []; }
  }

  const VERSAO = "2026-12-23.1";   // v1.15.0: horário do Portal, reincidência só de cavalos, motor e retirada de peça fora, notas dos meses anteriores, nota repetida uma vez

  // Troca só o cenário atual de um resultado do mês corrente por um histórico novo do Portal, sem reenviar as
  // 706: a marca vem do mapa da frota guardado no último cálculo completo.
  function atualizarCenarioAtual(dados, historicoArq) {
    const casos = lerHistorico(historicoArq);
    if (!casos) throw new Error("O histórico do Portal não tem as colunas esperadas.");
    const marcas = dados.marcas || {};
    return {
      ...dados, gerado: fGerado(new Date()), fontes: { ...dados.fontes, historico: historicoArq.nome },
      areas: { ...dados.areas,
        concessionarias: { ...dados.areas.concessionarias, emAberto: cenarioPortal(casos, "CONCESSIONARIAS", marcas, true) },
        acidentes: { ...dados.areas.acidentes, emAberto: cenarioPortal(casos, "SINISTROS", marcas, false) } },
    };
  }

  const API = { VERSAO, calcular, aceitesDoPortal, calcReabertura, ler706, mesesDisponiveis, atualizarCenarioAtual, baseDoArquivo, reduzir, mesDoNome, BASES, r2, montarPeriodos, feriados, nomeClassificacao, nomeMecanico, nomeSetor, data,
    configurar, CONFIG: { META_ACEITE_SOS, CAIXINHA_DESDE } };
  raiz.PAINEL_CALCULO = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : (typeof self !== "undefined" ? self : globalThis));

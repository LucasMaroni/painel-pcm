/* Campanha de Manutenção: o cálculo da aba "Campanha" do Painel de PCM.
   Recebe as linhas das planilhas (já abertas pelo leitor) e devolve cada indicador com a meta, a situação e a lista que
   explica o número. As regras partiram da planilha Indicadores_Campanha_Manutencao_v5; o que mudou está marcado com a data.
   Este código é público: nada de nomes de pessoas nem de dados aqui. Roda no navegador e no Node (testes). */
(function (raiz) {
  "use strict";
  const VERSAO = 10;         // mudou uma regra ou o formato do campanha.json: somar 1. A prévia do navegador é recalculada sozinha
  const VERSAO_BASES = 3;   // mudou o que se guarda de uma planilha (`guarda`, em BASES): somar 1. O navegador pede as planilhas de novo
  const MIN = 60000, HORA = 60 * MIN, DIA = 24 * HORA;
  const BRASILIA = 3 * HORA;   // o Portal exporta em UTC

  /* Datas: o milissegundo UTC do relógio de Brasília ("relógio de parede"), para não depender do fuso do computador. */
  const CAMPANHA = {
    nome: "Campanha de Manutenção", mes: "dezembro de 2026",
    ini: Date.UTC(2026, 11, 1), fim: Date.UTC(2026, 11, 31, 23, 59, 59),
    prazoNotas: Date.UTC(2027, 0, 8, 23, 59, 59),   // notas emitidas em dezembro: entregues ao fiscal até esta data
    portalDesde: Date.UTC(2026, 9, 1),               // os chamados antigos não contam, mas dizem quais OS são de casos antigos
    retornoMinHoras: 24, retornoMaxDias: 30,
    conjuntoPerifericos: 248, metaGeral: 90,
  };

  const DEPS = [
    ["oficina", "Oficina / Estoque"], ["preventivas", "Preventivas"], ["carretas", "Semi-reboques (Carretas)"],
    ["sos", "S.O.S / Sinistros"], ["notas", "Adm e Notas Fiscais"], ["perifericos", "Periféricos"],
    ["concessionarias", "Corretivas Concessionárias"],
  ];
  const NOME_DEP = Object.fromEntries(DEPS);

  /* Mapas da aba PARAMETROS. null = conhecido, mas fora da campanha. Setor que não está aqui vira aviso. */
  const SETOR_706 = {
    "OFICINA INTERNA": "oficina",
    "CWS SCANIA": "preventivas", "REVISOES CAMINHOES CONCESSIONARIAS": "preventivas", "MANUTENCAO TACOGRAFOS": "preventivas",
    "MANUTENCAO CARRETAS": "carretas",
    "MANUTENCAO EXTERNA S.O.S": "sos",
    "MANUTENCAO EXTERNA CONCESSIONARIAS": "concessionarias",
    "PERIFERICOS": null, "ALMOXARIFADO OFICINA": null, "LOCACAO": null, "MANUTENCAO CORPORATIVA": null, "SEMI-NOVOS": null,
    "CONDUCAO DA FROTA": null, "SUPRIMENTOS": null, "MANUTENCAO DE THERMO KING": null, "MANUTENCAO EXTERNA OUTRAS OFICINAS": null,
    "BORRACHARIA": null,
    "SINISTRO": null,   // fora também nas OS (18/12/2026): os chamados de Sinistros já não contavam
  };
  /* Carreta ou cavalo: pela marca, porque o "Tipo Veiculo" do 706 vem errado (18/12/2026) */
  const TIPO_DA_MARCA = {
    FACCHINI: "carreta", FOLLE: "carreta", IBIPORA: "carreta", RANDON: "carreta", RHODOSS: "carreta", THERMOSARA: "carreta",
    IVECO: "cavalo", "MERCEDES BENZ": "cavalo", SCANIA: "cavalo", VOLKSWAGEN: "cavalo", VOLVO: "cavalo",
    FIAT: "leve",   // utilitário: não é carreta nem cavalo
    // Ford fica de fora: em dezembro só existe na placa de uso interno (18/12/2026). Se aparecer outra, a tela avisa como marca nova
  };
  /* Placas de uso interno (estoque, acessórios): fora de todos os indicadores (18/12/2026). Como o código é público, a placa
     não fica escrita aqui, só o código dela. Para incluir outra: CAMPANHA_CALCULO.codigoDaPlaca("...") no console (F12). */
  const PLACAS_INTERNAS = new Set(["1ogm7f1d4u7"]);
  function codigoDaPlaca(v) {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (const ch of placa(v)) { const c = ch.charCodeAt(0); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  const DEPTO_PORTAL = {
    OFICINA_INTERNA: "oficina", REVISAO_EXTERNA: "preventivas", CWS_SCANIA: "preventivas", MANUTENCAO_CARRETAS: "carretas",
    SOS_EXTERNO: "sos", PERIFERICOS: "perifericos", CONCESSIONARIAS: "concessionarias",
    SINISTROS: null,   // decisão registrada na memória do projeto: só o S.O.S Externo conta
  };
  /* O que fica fora da conta (definido em 18/12/2026). A tela lista cada caso com o motivo, para dar para conferir. */
  const FORA = {
    antes: ["Antes de dezembro", "O caso entrou antes de 01/12/2026, e a campanha mede só dezembro."],
    operacao: ["Veículo não disponibilizado", "Entregue sem O.S. por indisponibilidade pelo operacional: o serviço não foi feito."],
    motor: ["Motor", "Na etapa Buscando fornecedor: problema de motor não entra no número de Concessionárias."],
  };
  const MOTIVOS = Object.keys(FORA), GRUPOS_FORA = MOTIVOS.map(m => [...FORA[m], 1]);
  /* A frase fixa que o Portal grava na entrega sem O.S. (o resto da observação é texto livre e não é guardado) */
  const ENTREGA_SEM_OS = /ENTREGA SEM O\.? ?S\.? ?\W* ?INDISPONIBILIDADE PELO OPERACIONAL/;
  /* Conjuntos do 706 que não são reparo: não contam como retorno */
  const NAO_E_REPARO = /^(\d+ )?(DESISTENCIA|RETIRADA DE PECA)/;
  /* Retirada de peça é saída de material: fica fora de tudo, como o almoxarifado, mesmo aberta no setor da oficina */
  const RETIRADA = /^(\d+ )?RETIRADA DE PECA/;
  const NOME_PORTAL = {
    OFICINA_INTERNA: "Oficina", REVISAO_EXTERNA: "Revisão externa", CWS_SCANIA: "CWS Scania", MANUTENCAO_CARRETAS: "Carretas",
    SOS_EXTERNO: "S.O.S", PERIFERICOS: "Periféricos", CONCESSIONARIAS: "Concessionárias", SINISTROS: "Sinistros",
  };

  /* ───────── Leitura dos valores ───────── */
  const norm = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toUpperCase();
  const texto = v => v == null ? "" : String(v).replace(/\s+/g, " ").trim();
  const digitos = v => String(v ?? "").replace(/\D/g, "");
  const semZeros = v => digitos(v).replace(/^0+/, "");
  const placa = v => String(v ?? "").toUpperCase().replace(/[\s-]/g, "");
  function numero(v) {
    if (typeof v === "number") return Number.isFinite(v) ? v : null;
    const s = texto(v);
    if (!s) return null;
    const x = Number(s.replace(",", "."));
    return Number.isFinite(x) ? x : null;
  }
  /* Data serial do Excel, "dd/mm/aaaa hh:mm" ou ISO. emUTC: o valor vem em UTC (Portal) e passa para Brasília. */
  function dataHora(v, emUTC) {
    if (v == null || v === "") return null;
    let t = null;
    if (typeof v === "number") {
      if (v < 20000 || v > 90000) return null;
      t = Math.round((v - 25569) * 86400) * 1000;
    } else {
      const s = String(v).trim();
      let m = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d))?)?/.exec(s);
      if (m) t = Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
      else if ((m = /^(\d\d?)\/(\d\d?)\/(\d{4})(?:[ ,T]+(\d\d?):(\d\d)(?::(\d\d))?)?/.exec(s)) && +m[2] <= 12)
        t = Date.UTC(+m[3], m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
    }
    return t == null ? null : emUTC ? t - BRASILIA : t;
  }
  /* "0d 00h 08m" → minutos */
  function espera(v) {
    const m = /(\d+)\s*d\s*(\d+)\s*h(?:\s*(\d+))?/.exec(String(v ?? ""));
    return m ? +m[1] * 1440 + +m[2] * 60 + +(m[3] || 0) : null;
  }
  /* O nome de empresa MEI pode trazer o CPF do dono: ele não é guardado nem mostrado (LGPD) */
  const semCPF = v => texto(texto(v).replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, " "));
  const numeroOS = v => typeof v === "number" ? String(Math.trunc(v)) : semZeros(String(v ?? "").replace(/\.0+$/, ""));
  /* O campo do Portal é livre: pode vir vazio, "0" ou com mais de um número */
  const numerosOS = v => v == null ? [] : (String(v).replace(/\.0+$/, "").match(/\d{4,}/g) || []).map(semZeros);
  const inicioDoDia = t => Math.floor(t / DIA) * DIA;

  /* ───────── As planilhas ─────────
     Cada base é reconhecida pelos nomes das colunas, e não pela posição nem pelo nome do arquivo: coluna nova ou fora de
     ordem não troca os dados. `guarda` devolve só o que a conta usa, e é o que fica no navegador. */
  const BASES = [
    {
      id: "os", nome: "706 · Histórico de Manutenções", fonte: "Rodopar", varios: true,
      /* Funcionário da OS (v1.16.0, só para as listas e o Excel): o 706 do Rodopar traz "Funcionario"; o do Power BI (n8n), "Funcionário Cadastro" */
      exige: ["OS", "Placa", "Data/Hora Entrada", "Data Encerramento", "Setor OS", "Marca", "Conjunto"],
      opcional: { conjunto: /^COD CONJUNTO/, atualizada: /^DATA ATUALIZACAO$/, funcionario: /^FUNCIONARIO$/, cadastro: /^FUNCIONARIO CADASTRO$/ },
      guarda(L, c) {
        const r = [], quem = l => texto(c.funcionario != null ? l[c.funcionario] : null) || texto(c.cadastro != null ? l[c.cadastro] : null);
        for (const l of L) {
          const n = numeroOS(l[c["OS"]]), p = placa(l[c["Placa"]]), ent = dataHora(l[c["Data/Hora Entrada"]]);
          if (!n || !p || ent == null) continue;
          r.push([n, p, ent, dataHora(l[c["Data Encerramento"]]), texto(l[c["Setor OS"]]),
            c.conjunto != null && numero(l[c.conjunto]) === CAMPANHA.conjuntoPerifericos ? 1 : 0, c.atualizada != null ? dataHora(l[c.atualizada]) : null, texto(l[c["Marca"]]), texto(l[c["Conjunto"]]), quem(l)]);
        }
        return { linhas: r };
      },
      chave: l => l[0], maisNova: (a, b) => (b[6] || 0) >= (a[6] || 0), data: l => l[2],
    },
    {
      id: "portal", nome: "Controle de Disponibilidade · Ocorrências", fonte: "Portal de Disponibilidade", varios: true,
      exige: ["IdMovimentacaoAbertura", "Placa", "TipoVeiculo", "Situacao", "EstadoAtual", "CasoAbertoEm", "FechadaEm", "OrdemServico",
        "Departamento", "EtapaManutencao", "TempoAteAceite", "VeiculoCarregado", "DataEntrega", "MTTRNoDepartamentoHoras"],
      opcional: { ocorrencia: /^DATAOCORRENCIA$/ },
      guarda(L, c) {
        const r = []; let ate = 0;
        for (const l of L) {
          const id = texto(l[c["IdMovimentacaoAbertura"]]), p = placa(l[c["Placa"]]);
          if (!id || !p) continue;
          const ab = dataHora(l[c["CasoAbertoEm"]], true), fe = dataHora(l[c["FechadaEm"]], true), en = dataHora(l[c["DataEntrega"]], true);
          const car = norm(l[c["VeiculoCarregado"]]);
          ate = Math.max(ate, ab || 0, fe || 0, en || 0, c.ocorrencia != null ? dataHora(l[c.ocorrencia], true) || 0 : 0);
          r.push([id, p, norm(l[c["TipoVeiculo"]]) === "TRACAO" ? 1 : 0, norm(l[c["Situacao"]]), norm(l[c["EstadoAtual"]]), ab, fe,
            numerosOS(l[c["OrdemServico"]]).join(" "), texto(l[c["Departamento"]]), texto(l[c["EtapaManutencao"]]), espera(l[c["TempoAteAceite"]]),
            car === "SIM" ? "S" : car === "NAO" ? "N" : "", en, numero(l[c["MTTRNoDepartamentoHoras"]])]);
        }
        return { linhas: r, extraidoEm: ate || null };
      },
      chave: l => l[0], maisNova: () => true, data: l => l[5],
    },
    {
      id: "movimentos", nome: "Movimentações do Portal", fonte: "Lista Movimentacoes do Portal de Disponibilidade", varios: true, podeVazia: true,
      exige: ["Placa", "Evento", "StatusPara", "DataHora", "Observacao"],
      guarda(L, c) {   // da observação (texto livre) só interessa se a entrega tem a frase fixa; ficam a placa e a hora
        const r = []; let ate = 0, comTexto = false;
        for (const l of L) {
          const p = placa(l[c["Placa"]]), t = dataHora(l[c["DataHora"]]);
          if (!p || t == null) continue;
          ate = Math.max(ate, t);
          if (!/^ENTREGA/.test(norm(l[c["Evento"]])) || norm(l[c["StatusPara"]]) !== "ENTREGUE") continue;
          const obs = norm(l[c["Observacao"]]);
          if (obs) comTexto = true;
          if (ENTREGA_SEM_OS.test(obs)) r.push([p, t]);
        }
        if (!comTexto) throw new Error("a coluna Observacao veio vazia, e é ela que diz quais entregas foram sem O.S. Envie o arquivo exportado direto da lista.");
        return { linhas: r, lidas: L.length, movidasAte: ate };
      },
      chave: l => l[0] + "|" + l[1], maisNova: () => true,
    },
    {
      id: "revisoes", nome: "Revisões e Tacógrafos", fonte: "Planilha de revisões pendentes", aba: /^REVIS.*TACOGRAF/,
      exige: ["PLACA", "STATUS ATUAL", "SERVIÇOS A REALIZAR"],
      opcional: { operacao: /^OPERACAO$/, km: /^KM ATUAL$/, vence: /^VENCIMENTO/, entrada: /^DATA ENTRADA$/, local: /^LOCAL PARA REVISAO$/, agenda: /^STATUS$/ },
      guarda(L, c, topo) {
        const r = [], v = (l, k) => c[k] == null ? null : l[c[k]];
        for (const l of L) {
          const p = placa(l[c["PLACA"]]);
          if (!p) continue;
          const vence = v(l, "vence");
          r.push([p, texto(v(l, "operacao")), numero(v(l, "km")), texto(l[c["STATUS ATUAL"]]), texto(l[c["SERVIÇOS A REALIZAR"]]),
            typeof vence === "number" ? vence : texto(vence), dataHora(v(l, "entrada")), texto(v(l, "local")), texto(v(l, "agenda"))]);
        }
        const m = topo.map(l => (l || []).map(texto).join(" ")).join(" ").match(/\d\d?\/\d\d?\/\d{4}/);
        return { linhas: r, atualizada: m ? dataHora(m[0]) : null };
      },
    },
    {
      id: "notas", nome: "Notas fiscais · aba MARONI + TKS", fonte: "Planilha do financeiro", aba: /^MARONI ?\+ ?TKS/,
      exige: ["Número NF", "Nome Emitente", "CNPJ Emitente", "DATA EMISSÃO", "Chave Acesso", "STATUS NF"],
      guarda(L, c) {   // só a aba MARONI + TKS conta; as outras abas da planilha não entram (18/12/2026)
        const r = [], vistas = new Set(); let ate = 0;
        for (const l of L) {
          const n = semZeros(l[c["Número NF"]]), cnpj = semZeros(l[c["CNPJ Emitente"]]), em = dataHora(l[c["DATA EMISSÃO"]]);
          if (!n || em == null) continue;
          ate = Math.max(ate, em);
          const k = n + "|" + cnpj;
          if (em < CAMPANHA.ini || em > CAMPANHA.fim || vistas.has(k)) continue;   // só as notas do mês da campanha ficam guardadas
          vistas.add(k);
          r.push([n, cnpj, semCPF(l[c["Nome Emitente"]]), em, digitos(l[c["Chave Acesso"]]), texto(l[c["STATUS NF"]])]);
        }
        return { linhas: r, lancadasAte: ate || null };
      },
      data: l => l[3],
    },
    {
      id: "sla", nome: "SLA das notas", fonte: "Portal de notas fiscais", varios: true,
      exige: ["NF", "CNPJ", "Chave de acesso", "Etapa atual", "Entrou na etapa em"],
      guarda(L, c) {
        const r = [];
        for (const l of L) {
          const n = semZeros(l[c["NF"]]), ent = dataHora(l[c["Entrou na etapa em"]]);
          if (!n || ent == null) continue;
          r.push([n, semZeros(l[c["CNPJ"]]), digitos(l[c["Chave de acesso"]]), texto(l[c["Etapa atual"]]), ent]);
        }
        return { linhas: r, lidas: L.filter(l => (l || []).some(x => texto(x))).length };
      },
      chave: l => l[0] + "|" + l[1], maisNova: (a, b) => b[4] < a[4], data: l => l[4],   // repetida: vale a primeira entrega
    },
  ];
  const baseDe = id => BASES.find(b => b.id === id);

  /* Acha a linha do cabeçalho e a posição de cada coluna. null = esta aba não é desta base. */
  function acharColunas(linhas, exige, opcional) {
    const quer = exige.map(norm);
    for (let i = 0; i < Math.min(linhas.length, 15); i++) {
      const cab = (linhas[i] || []).map(norm);
      if (!quer.every(q => cab.includes(q))) continue;
      const c = {};
      exige.forEach((nome, k) => { c[nome] = cab.indexOf(quer[k]); });
      for (const [nome, re] of Object.entries(opcional || {})) { const k = cab.findIndex(x => re.test(x)); if (k >= 0) c[nome] = k; }
      return { c, linha: i };
    }
    return null;
  }
  /* Abas que interessam num arquivo com várias: assim o leitor não abre as outras */
  function abasUteis(nomes) {
    const uteis = nomes.filter(n => BASES.some(b => b.aba && b.aba.test(norm(n))));
    return uteis.length ? uteis : nomes;
  }
  /* abas: { nome da aba: linhas }. Devolve { id, arquivo, aba, ...o que a base guarda }. */
  function ler(arquivo, abas) {
    const nomes = Object.keys(abas);
    for (const b of BASES) {
      const ordem = b.aba ? nomes.filter(n => b.aba.test(norm(n))) : nomes, partes = [];   // com `aba`, só ela vale: as outras têm colunas parecidas
      for (const n of ordem) {
        const a = acharColunas(abas[n], b.exige, b.opcional);
        if (!a) continue;
        const r = b.guarda(abas[n].slice(a.linha + 1), a.c, abas[n].slice(0, a.linha));
        if (!r.linhas.length && b.id !== "notas" && !b.podeVazia) throw new Error(arquivo + ": reconheci a base " + b.nome + ", mas não achei nenhuma linha com dados.");
        partes.push({ id: b.id, arquivo, aba: n, ...r });
        if (!b.varios) break;   // relatório grande pode vir dividido em abas: nessas bases, todas entram
      }
      if (partes.length) return partes.length === 1 ? partes[0] : juntar(partes);
    }
    throw new Error("Não reconheci a planilha " + arquivo + ". Confira se é uma destas: " + BASES.map(b => b.nome).join("; ") + ".");
  }
  /* Junta os arquivos da mesma base (ex.: a SLA exportada em partes). Linha repetida conta uma vez só, também dentro de um arquivo. */
  function juntar(partes) {
    const b = baseDe(partes[0].id), arquivos = partes.flatMap(p => p.arquivos || [{ nome: p.arquivo, aba: p.aba, linhas: p.lidas ?? p.linhas.length }]);
    if (partes.length === 1 && !b.chave) return { ...partes[0], arquivos };   // com chave, passa abaixo: o 706 por item repete a OS em várias linhas
    const m = new Map();
    for (const p of partes) for (const l of p.linhas) { const k = b.chave(l), a = m.get(k); if (!a || b.maisNova(a, l)) m.set(k, l); }
    const junto = { ...partes[partes.length - 1], linhas: [...m.values()], arquivos };
    for (const k of ["extraidoEm", "movidasAte"]) { const x = partes.map(p => p[k]).filter(Boolean); if (x.length) junto[k] = Math.max(...x); }
    return junto;
  }
  /* CSV exportado do portal de notas (; ou , e aspas) */
  function lerCSV(txt) {
    txt = txt.replace(/^\uFEFF/, "");
    const primeira = txt.slice(0, txt.search(/[\r\n]/) < 0 ? undefined : txt.search(/[\r\n]/));
    const sep = (primeira.match(/;/g) || []).length >= (primeira.match(/,/g) || []).length ? ";" : ",";
    const linhas = []; let l = [], campo = "", aspas = false;
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i];
      if (aspas) { if (ch === '"') { if (txt[i + 1] === '"') { campo += '"'; i++; } else aspas = false; } else campo += ch; }
      else if (ch === '"') aspas = true;
      else if (ch === sep) { l.push(campo); campo = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && txt[i + 1] === "\n") i++; l.push(campo); linhas.push(l); l = []; campo = ""; }
      else campo += ch;
    }
    if (campo || l.length) { l.push(campo); linhas.push(l); }
    return linhas.filter(x => x.some(c => c !== ""));
  }

  /* ───────── Contas ───────── */
  const media = x => x.length ? x.reduce((s, v) => s + v, 0) / x.length : null;
  function mediana(x) {
    if (!x.length) return null;
    const o = [...x].sort((a, b) => a - b), k = o.length >> 1;
    return o.length % 2 ? o[k] : (o[k - 1] + o[k]) / 2;
  }
  const CUMPRE = { "=": (v, m) => v === m, "<": (v, m) => v < m, "<=": (v, m) => v <= m, ">=": (v, m) => v >= m };
  const dd = t => { const d = new Date(t); return String(d.getUTCDate()).padStart(2, "0") + "/" + String(d.getUTCMonth() + 1).padStart(2, "0") + "/" + d.getUTCFullYear(); };
  const hh = t => { const d = new Date(t); return String(d.getUTCHours()).padStart(2, "0") + ":" + String(d.getUTCMinutes()).padStart(2, "0"); };
  const mil = n => String(n).replace(/\B(?=(\d{3})+$)/g, ".");
  const plural = (n, um, varios) => mil(n) + " " + (n === 1 ? um : varios);

  /* A data de corte sugerida: o dia anterior ao último registro do Portal, dentro do mês da campanha. Extração feita a
     partir das 18h (o fechamento de 31/12, à noite) vale para o próprio dia. */
  function corteSugerido(bases) {
    const ult = (bases.portal && bases.portal.extraidoEm) || (bases.os && bases.os.linhas.reduce((m, l) => Math.max(m, l[2]), 0));
    if (!ult) return null;
    return fimDoDia(Math.min(Math.max(inicioDoDia(ult - 18 * HORA), CAMPANHA.ini), CAMPANHA.fim));
  }
  const fimDoDia = t => inicioDoDia(t) + DIA - 1000;   // 23:59:59, como na planilha

  /* Cada indicador: valor, meta, situação, a conta por extenso (partes), a regra em palavras e as listas que explicam.
     Lista: colunas [[título, tipo]], grupos [[nome, o que fazer, certo?]] e linhas [[grupo, ...células]]. */
  function indicador(id, nome, meta, valor, extra) {
    const [op, v, un, txt] = meta;
    return { id, nome, meta: { op, v, txt }, un, valor: valor ?? null,
      situacao: valor == null ? "aguardando" : CUMPRE[op](valor, v) ? "dentro" : "fora", ...extra };
  }

  function calcular(bases, corte, agora) {
    corte = fimDoDia(corte);
    const C = CAMPANHA, OS = [], CH = [];
    const temOS = !!bases.os, temPortal = !!bases.portal, temMov = !!bases.movimentos;
    const setorNovo = new Map(), deptoNovo = new Map(), marcaNova = new Map(), internas = new Map(), codigos = new Map();
    const interna = p => { if (!codigos.has(p)) codigos.set(p, PLACAS_INTERNAS.has(codigoDaPlaca(p))); if (codigos.get(p)) internas.set(p, (internas.get(p) || 0) + 1); return codigos.get(p); };
    /* A campanha mede só dezembro (18/12/2026): OS com entrada antes de 01/12 não entra em nenhuma conta. */
    for (const [n, p, ent, enc, setor, per, , marca, conjunto, quem] of temOS ? bases.os.linhas : []) {
      if (ent < C.ini || interna(p)) continue;
      const s = norm(setor), dep = per ? "perifericos" : RETIRADA.test(norm(conjunto)) ? null : SETOR_706[s] ?? null;
      if (!per && s && !(s in SETOR_706)) setorNovo.set(setor, (setorNovo.get(setor) || 0) + 1);
      const tipo = TIPO_DA_MARCA[norm(marca)] || "";
      if (!tipo) marcaNova.set(marca || "sem marca", (marcaNova.get(marca || "sem marca") || 0) + 1);
      OS.push({ n, p, ent, enc, setor, dep, marca, tipo, conjunto, problema: NAO_E_REPARO.test(norm(conjunto)) ? "" : norm(conjunto), func: quem || "" });
    }
    /* A coluna do funcionário entra nas listas só se o 706 trouxe o nome (o lido antes da v1.16.0 não tem): sem ela, nada muda */
    const comFunc = OS.some(o => o.func), colFunc = nome => comFunc ? [[nome, "t"]] : [], func = o => comFunc ? [o ? o.func : ""] : [];
    /* Entregas sem O.S. por indisponibilidade pelo operacional: o par é a placa e a hora da entrega. As Movimentações vêm em
       UTC ou no horário de Brasília, conforme o jeito de exportar: os dois servem. */
    const semOS = new Map();
    for (const [p, t] of temMov ? bases.movimentos.linhas : []) { if (!semOS.has(p)) semOS.set(p, []); semOS.get(p).push(t); }
    const fuso = { direto: 0, utc: 0 };
    const entregueSemOS = (p, quando) => {
      if (quando == null || !semOS.has(p)) return false;
      const igual = d => semOS.get(p).some(t => Math.abs(t - d - quando) <= MIN);
      if (igual(0)) { fuso.direto++; return true; }
      if (igual(BRASILIA)) { fuso.utc++; return true; }
      return false;
    };
    for (const [id, p, tracao, sit, est, ab, fe, nums, depto, etapa, aceite, carga, entrega, horas] of temPortal ? bases.portal.linhas : []) {
      if (interna(p)) continue;
      const antes = ab == null || ab < C.ini, dep = DEPTO_PORTAL[depto] ?? null;   // sem data de abertura: é de antes do registro do Portal
      const parado = !nums && entregueSemOS(p, entrega);   // com o nº da OS no chamado, houve serviço: conta
      if (!antes && depto && !(depto in DEPTO_PORTAL)) deptoNovo.set(depto, (deptoNovo.get(depto) || 0) + 1);
      /* fora: por que o caso não conta ("" = conta). Entregue sem O.S. e de novo em manutenção: o caso continua, e volta a contar */
      const fora = dep === "concessionarias" && norm(etapa) === "BUSCANDO FORNECEDOR" ? "motor" : antes ? "antes" : parado && est !== "MANUTENCAO" ? "operacao" : "";
      CH.push({ id, p, tracao, sit, est, ab, fe, nums: nums ? nums.split(" ") : [], depto, dep, etapa, aceite, carga, entrega, horas, parado, fora });
    }
    const semInternas = internas.size ? " Fora da conta: placa de uso interno " + [...internas.keys()].join(", ") + "." : "";
    const validos = CH.filter(c => c.sit !== "CANCELADA");
    const movidasAte = temMov ? bases.movimentos.movidasAte - (fuso.utc > fuso.direto ? BRASILIA : 0) : null;
    const nomeDepto = c => c.depto ? NOME_PORTAL[c.depto] || c.depto : "sem departamento";
    /* A lista dos que ficaram fora de um indicador, com o motivo, e a frase que resume */
    const listaFora = (l, colunas, linha) => ({ nome: "Fora da conta", grupos: GRUPOS_FORA, colunas, linhas: l.map(c => [MOTIVOS.indexOf(c.fora || "operacao"), ...linha(c)]).sort((a, b) => a[0] - b[0]) });
    const obsFora = l => {
      const n = m => l.filter(c => (c.fora || "operacao") === m).length, partes = [];
      if (n("antes")) partes.push(plural(n("antes"), "caso de antes de dezembro", "casos de antes de dezembro"));
      if (n("operacao")) partes.push(plural(n("operacao"), "entregue sem O.S. (veículo não disponibilizado pela operação)", "entregues sem O.S. (veículo não disponibilizado pela operação)"));
      if (n("motor")) partes.push(plural(n("motor"), "de motor (buscando fornecedor)", "de motor (buscando fornecedor)"));
      return partes.length ? ["Fora da conta: " + partes.join(", ") + ". Veja a lista Fora da conta."] : [];
    };
    const ind = {};   // departamento → indicadores
    for (const [d] of DEPS) ind[d] = [];

    /* ── OS abertas = chamados ──
       OS abertas no Rodopar menos chamados em manutenção no Portal, no corte, só com o que entrou desde 01/12 (18/12/2026).
       As listas mostram a diferença real: o par de cada uma pelo nº da OS e, na falta dele, pela placa. */
    const inicio706 = OS.reduce((m, o) => Math.min(m, o.ent), Infinity);
    const osAberta = o => o.ent <= corte && (o.enc == null || o.enc > corte);
    const abertas = OS.filter(osAberta);
    const abertos = validos.filter(c => (c.ab == null || c.ab <= corte) && (c.fe == null || c.fe > corte));
    const naConta = c => c.fora !== "antes" && c.fora !== "motor";
    const emManut = abertos.filter(c => c.est === "MANUTENCAO");
    const indexa = (lista, chaves) => { const m = new Map(); for (const x of lista) for (const k of chaves(x)) { if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return m; };
    const abertosPorN = indexa(abertos, c => c.nums), abertosPorP = indexa(abertos, c => [c.p]);
    const todosPorN = indexa(validos, c => c.nums);
    const osPorN = indexa(OS, o => [o.n]), abertasPorP = indexa(abertas, o => [o.p]);
    const GRUPOS_OS = [
      ["Certa", "O chamado está em manutenção com o nº desta OS.", 1],
      ["Sem chamado aberto", "Abrir o chamado no Portal. Se o serviço já acabou, encerrar a OS no Rodopar."],
      ["Chamado já encerrado", "O chamado foi encerrado no Portal: encerrar a OS no Rodopar."],
      ["Chamado entregue", "O veículo já foi entregue: validar o chamado no Portal e encerrar a OS no Rodopar."],
      ["Falta o nº da OS no chamado", "A placa tem chamado em manutenção sem o nº desta OS: informar o nº no Portal."],
      ["Chamado em outro departamento", "Acertar o departamento do chamado no Portal ou o setor da OS no Rodopar."],
      ["Chamado sem aceite", "Aceitar o chamado no Portal."],
    ];
    const GRUPOS_CH = [
      ["Certo", "A OS deste chamado está aberta no Rodopar.", 1],
      ["Sem nº e sem OS aberta", "Abrir a OS no Rodopar e informar o nº no chamado."],
      ["Falta o nº da OS", "A placa tem OS aberta no Rodopar: informar o nº no chamado."],
      ["OS já encerrada", "A OS foi encerrada no Rodopar: encerrar o chamado ou conferir a OS."],
      ["OS fora do 706 de dezembro", "Conferir se o nº foi digitado certo ou se a OS entrou antes de 01/12/2026."],
      ["OS em outro setor", "Acertar o setor da OS no Rodopar ou o departamento do chamado."],
    ];
    function parDaOS(o) {   // [grupo, chamado]. Grupo -1: a OS é de um caso fora da conta (antes de dezembro, motor) e sai junto com ele
      const acha = (l, exato) => {
        const m = l.filter(c => c.est === "MANUTENCAO"), doDep = m.find(c => c.dep === o.dep);
        if (doDep) return [exato ? 0 : 4, doDep];
        if (m.length) return [5, m[0]];
        const e = l.find(c => c.est === "ENTREGUE");
        if (e) return [3, e];
        const f = l.find(c => c.fe != null);   // encerrado entre o corte e a extração
        return f ? [2, f] : [6, l[0]];
      };
      const nAb = (abertosPorN.get(o.n) || []).filter(naConta), nTodos = todosPorN.get(o.n) || [], pAb = abertosPorP.get(o.p) || [];
      if (nAb.length) return acha(nAb, true);
      if (nTodos.length) { const c = nTodos.find(naConta); return c ? [2, c] : [-1, nTodos[0]]; }
      const p = pAb.filter(naConta), doDep = c => c.est === "MANUTENCAO" && c.dep === o.dep;
      const fora = p.some(doDep) ? null : pAb.find(c => !naConta(c) && doDep(c));   // sem o nº: vale a placa, se o caso está no mesmo departamento
      if (fora) return [-1, fora];
      return p.length ? acha(p, false) : pAb.length ? acha(pAb, false) : [1, null];
    }
    function parDoChamado(c) {   // [grupo, OS]
      const l = c.nums.flatMap(n => osPorN.get(n) || []), ab = l.filter(osAberta);
      if (ab.length) { const d = ab.find(o => o.dep === c.dep); return d ? [0, d] : [5, ab[0]]; }
      if (l.length) return [3, l[0]];
      if (c.nums.length) return [4, null];
      const p = abertasPorP.get(c.p) || [], d = p.find(o => o.dep === c.dep);
      return d ? [2, d] : p.length ? [5, p[0]] : [1, null];
    }
    const porGrupo = (a, b) => (a[0] === 0) - (b[0] === 0) || a[0] - b[0];   // as certas no fim
    for (const dep of ["oficina", "preventivas", "carretas", "sos", "perifericos", "concessionarias"]) {
      const pares = abertas.filter(o => o.dep === dep).map(o => [o, ...parDaOS(o)]), a = pares.filter(x => x[1] >= 0), osFora = pares.filter(x => x[1] < 0);
      const b = emManut.filter(c => c.dep === dep && naConta(c)), chFora = emManut.filter(c => c.dep === dep && !naConta(c)), tem = temOS && temPortal;
      const la = a.map(([o, g, c]) => [g, o.p, o.n, o.setor, o.ent, (corte - o.ent) / DIA, c ? c.id : "", c ? nomeDepto(c) : "", ...func(o)])
        .sort((x, y) => porGrupo(x, y) || y[5] - x[5]);
      const lb = b.map(c => {
        const [g, o] = parDoChamado(c);
        return [g, c.p, c.id, c.nums.join(", "), c.ab, (corte - c.ab) / DIA, c.etapa, o ? o.n : "", o ? o.setor : "", ...func(o)];
      }).sort((x, y) => porGrupo(x, y) || y[5] - x[5]);
      /* Fora da conta: os chamados e, ao lado, a OS que saiu junto */
      const comOS = new Set(osFora.map(x => x[2])), lf = [...osFora.map(([o, , c]) => ({ c, o })), ...chFora.filter(c => !comOS.has(c)).map(c => ({ c, o: null }))]
        .map(({ c, o }) => [MOTIVOS.indexOf(c.fora), c.p, c.id, c.ab, c.etapa, o ? o.n : c.nums.join(", "), o ? o.ent : null, ...func(o)]).sort((x, y) => x[0] - y[0]);
      ind[dep].push(indicador(dep + "-os", "OS aberto = Chamados (diferença)", ["=", 0, "n", "0"], tem ? Math.abs(a.length - b.length) : null, {
        partes: [["OS abertas no Rodopar", a.length, "n"], "−", ["Chamados em manutenção no Portal", b.length, "n"], "=", ["Diferença", Math.abs(a.length - b.length), "n"]],
        corrigir: la.filter(l => l[0]).length + lb.filter(l => l[0]).length,
        obs: lf.length ? ["Fora da conta: " + plural(chFora.length, "chamado", "chamados") + " e " + plural(osFora.length, "OS", "OS") + " de casos de antes de dezembro" + (dep === "concessionarias" ? " ou de motor (buscando fornecedor)" : "") + ". Veja a lista Fora da conta."] : [],
        regra: "OS do 706 com entrada de " + dd(C.ini) + " até o corte e sem encerramento, menos os chamados do Portal abertos no mesmo período e em manutenção. A OS de um caso que está fora da conta sai junto com ele. A diferença é só entre os totais; as listas mostram o par de cada OS e de cada chamado." + semInternas,
        listas: [
          { nome: "OS abertas no Rodopar", grupos: GRUPOS_OS, linhas: la,
            colunas: [["Placa", "t"], ["OS", "t"], ["Setor da OS", "t"], ["Entrada", "dh"], ["Aberta há", "dias"], ["Chamado", "t"], ["Departamento do chamado", "t"], ...colFunc("Funcionário")] },
          { nome: "Chamados em manutenção no Portal", grupos: GRUPOS_CH, linhas: lb,
            colunas: [["Placa", "t"], ["Chamado", "t"], ["OS informada", "t"], ["Aberto em", "dh"], ["Aberto há", "dias"], ["Etapa", "t"], ["OS no Rodopar", "t"], ["Setor da OS", "t"], ...colFunc("Funcionário da OS")] },
          ...(lf.length ? [{ nome: "Fora da conta", grupos: GRUPOS_FORA, linhas: lf,
            colunas: [["Placa", "t"], ["Chamado", "t"], ["Chamado aberto em", "dh"], ["Etapa", "t"], ["OS", "t"], ["Entrada da OS", "dh"], ...colFunc("Funcionário da OS")] }] : []),
        ],
      }));
    }

    /* ── Retorno de serviços ── (regra definida em 18/12/2026)
       Só conta o mesmo problema, que é o Conjunto do 706. Ponto 0: a primeira OS do veículo no setor com aquele problema,
       dentro do mês. Conta cada OS seguinte do mesmo problema, de qualquer setor de manutenção, aberta de 24 h a 30 dias
       depois do encerramento do ponto 0. OS aberta a menos de 24 h do último retorno contado é a mesma visita e não conta de
       novo. Desistência e Retirada de peça não são reparo e ficam fora. Em Carretas contam só as carretas; na Oficina, cavalos e
       carretas. */
    const doMes = OS.filter(o => o.dep && o.ent <= corte).sort((a, b) => a.ent - b.ent || a.n - b.n);
    const doMesPorP = indexa(doMes, o => [o.p]), doMesPorProblema = indexa(doMes.filter(o => o.problema), o => [o.p + "|" + o.problema]);
    const semConjunto = doMes.filter(o => !o.conjunto).length;
    function retorno(dep, conta) {
      const r = [], mesma = [];
      for (const l of doMesPorProblema.values()) {
        const zero = l.find(o => o.dep === dep);
        if (!zero || zero.enc == null || !conta(zero.tipo)) continue;
        let ultimo = null;
        for (const o of l) {
          if (o === zero || o.ent < zero.enc + C.retornoMinHoras * HORA || o.ent > zero.enc + C.retornoMaxDias * DIA) continue;
          if (ultimo && o.ent - ultimo.ent < C.retornoMinHoras * HORA) { mesma.push({ o, zero }); continue; }
          r.push({ o, zero }); ultimo = o;
        }
      }
      const quantos = d => r.filter(x => x.o.dep === d).length;
      const ordem = [...new Set(r.map(x => x.o.dep))].sort((a, b) => (b === dep) - (a === dep) || quantos(b) - quantos(a));
      const grupos = ordem.map(d => [d === dep ? "Mesmo departamento" : "Foi para " + NOME_DEP[d], "Mesmo problema de novo: conferir o que foi feito na primeira OS."]);
      /* Outra placa de uso interno, ainda fora da lista PLACAS_INTERNAS: avisa, mas não tira da conta */
      const porPlaca = indexa(r, x => [x.o.p]), [repetida, vezes] = [...porPlaca].reduce((m, [k, v]) => v.length > m[1] ? [k, v.length] : m, ["", 0]);
      const obs = vezes >= 10 ? ["A placa " + repetida + " tem " + mil(doMesPorP.get(repetida).length) + " OS no mês e responde por " + vezes + " destes " + mil(r.length) + " retornos. Confira se é placa de uso interno, e não um veículo."] : [];
      if (semConjunto) obs.push(plural(semConjunto, "OS do mês veio", "OS do mês vieram") + " sem o conjunto no 706 e " + (semConjunto === 1 ? "fica" : "ficam") + " fora desta conta.");
      const linha = g => ({ o, zero }) => [g(o), o.p, o.conjunto, (o.tipo === "carreta" ? "Carreta" : "Cavalo") + " · " + (o.marca || "sem marca"), o.n, o.setor, o.ent, zero.n, zero.enc, (o.ent - zero.enc) / DIA, ...func(o)];
      const porSituacao = (a, b) => a[0] - b[0] || a[9] - b[9];
      return { n: r.length, placas: porPlaca.size, obs, carretas: r.filter(x => x.o.tipo === "carreta").length,
        listas: [{ nome: "Retornos", grupos, linhas: r.map(linha(o => ordem.indexOf(o.dep))).sort(porSituacao) },
          { nome: "Mesma visita, não contam", grupos: [["Mesma visita", "Aberta a menos de 24 horas do retorno já contado: não entra no número.", 1]], linhas: mesma.map(linha(() => 0)).sort(porSituacao) }]
          .map(l => ({ ...l, colunas: [["Placa", "t"], ["Problema", "t"], ["Veículo", "t"], ["Nova OS", "t"], ["Setor da nova OS", "t"], ["Entrada", "dh"], ["Primeira OS", "t"], ["Encerrada em", "dh"], ["Voltou depois de", "dias"], ...colFunc("Funcionário da nova OS")] })) };
    }
    for (const [dep, op, txt, conta, quais] of [["oficina", "<", "< 10", t => t !== "leve", "Contam cavalos e carretas"], ["carretas", "<=", "≤ 10", t => t === "carreta", "Contam só as carretas"]]) {
      const r = retorno(dep, conta);
      ind[dep].push(indicador(dep + "-retorno", "Retorno de serviços", [op, 10, "n", txt], temOS ? r.n : null, {
        partes: [["Retornos", r.n, "n"], ...(dep === "oficina" ? [null, ["De cavalos", r.n - r.carretas, "n"], null, ["De carretas", r.carretas, "n"]] : []), null, ["Placas diferentes", r.placas, "n"]], obs: r.obs,
        regra: "Só conta o mesmo problema, que é o Conjunto do 706. O ponto 0 é a primeira OS do veículo em " + NOME_DEP[dep] + " no mês com aquele problema. Conta cada OS seguinte do mesmo problema, de qualquer setor de manutenção, aberta de 24 horas a 30 dias depois do encerramento dela. "
          + "OS abertas a menos de 24 horas uma da outra são a mesma visita e contam uma vez. Desistência e Retirada de peça não são reparo e não contam. " + quais + ", pela marca, porque o tipo de veículo vem errado no 706." + semInternas,
        listas: r.listas,
      }));
    }

    /* ── TMM da Oficina ── média de entrada → encerramento das OS que entraram e foram encerradas no mês */
    {
      const l = OS.filter(o => o.dep === "oficina" && o.enc != null && o.enc <= corte && o.enc >= o.ent);
      const h = l.map(o => (o.enc - o.ent) / HORA);
      ind.oficina.push(indicador("oficina-tmm", "TMM (Tempo Médio de Manutenção)", ["<=", 24, "h", "≤ 1 dia"], temOS ? media(h) : null, {
        partes: [["Soma das horas", h.reduce((s, v) => s + v, 0), "h"], "÷", ["OS encerradas no mês", l.length, "n"], "=", ["Média", media(h), "h"]],
        regra: "Média do tempo entre a entrada e o encerramento das OS da Oficina que entraram e foram encerradas de " + dd(C.ini) + " até o corte. Retirada de peça não entra: é saída de material, como no almoxarifado." + semInternas,
        listas: [{ nome: "OS encerradas", grupos: [["Até 1 dia", "", 1], ["Acima de 1 dia", ""]],
          colunas: [["Placa", "t"], ["OS", "t"], ["Entrada", "dh"], ["Encerramento", "dh"], ["Tempo", "h"], ...colFunc("Funcionário")],
          linhas: l.map(o => [(o.enc - o.ent) / HORA > 24 ? 1 : 0, o.p, o.n, o.ent, o.enc, (o.enc - o.ent) / HORA, ...func(o)]).sort((a, b) => b[5] - a[5]) }],
      }));
    }

    /* ── Preventivas e tacógrafos ── */
    {
      const linhas = bases.revisoes ? bases.revisoes.linhas : [];
      const conta = (id, nome, servico, status, limite) => {
        const l = linhas.filter(x => norm(x[4]) === servico && norm(x[3]) === status);
        ind.preventivas.push(indicador(id, nome, ["<=", limite, "n", "≤ " + limite], bases.revisoes ? l.length : null, {
          partes: [["Veículos", l.length, "n"]],
          regra: "Linhas da aba Revisões e Tacógrafos com o serviço " + (servico === "REVISAO" ? "Revisão" : "Tacógrafo") + " e o status " + (status === "CRITICO" ? "Crítico" : "Em atraso") + ".",
          listas: [{ nome: "Veículos", grupos: [["Sem data agendada", "Agendar o serviço."], ["Com data agendada", "Acompanhar a entrada na data marcada."]],
            colunas: [["Placa", "t"], ["Operação", "t"], ["KM atual", "n"], ["Vencimento", servico === "REVISAO" ? "n" : "d"], ["Entrada agendada", "d"], ["Local", "t"], ["Situação", "t"]],
            linhas: l.map(x => [x[6] ? 1 : 0, x[0], x[1], x[2], servico === "REVISAO" ? x[5] : dataHora(x[5]) ?? x[5], x[6], x[7], x[8]]).sort((a, b) => a[0] - b[0] || String(a[1]).localeCompare(b[1])) }],
        }));
      };
      conta("preventivas-critico", "Prev. Caminhões - Crítico", "REVISAO", "CRITICO", 1);
      conta("preventivas-vencido", "Prev. Caminhões - Vencido", "REVISAO", "EM ATRASO", 40);
      conta("tacografos-critico", "Tacógrafos - Crítico", "TACOGRAFO", "CRITICO", 1);
      conta("tacografos-vencido", "Tacógrafos - Vencido", "TACOGRAFO", "EM ATRASO", 10);
    }

    /* ── Tempo de recepção e tempo de reparo ── (Portal; só casos que entraram desde 01/12 e que a operação disponibilizou) */
    const semVeiculo = " Ficam fora os casos que a operação não disponibilizou (entrega sem O.S.).";
    /* Recepção (v1.15.1): os aceites são os da aba Indicadores (PAINEL_CALCULO.aceitesDoPortal, a regra do Portal), aqui separados em
       carregados e vazios. O chamado, achado pela placa e pela abertura, só diz a carga; sem ela, o caso conta nos Indicadores e fica fora daqui. A entrega sem O.S. conta: a espera pelo aceite
       aconteceu antes dela (regra do negócio, 28/12/2026). Sem as Movimentações, vale o tempo do Excel, pelo departamento atual do caso. */
    const pelaPlaca = indexa(CH, c => [c.p]);
    const chamadoDe = a => (pelaPlaca.get(a.placa) || []).filter(c => c.ab != null && a.aberta != null && Math.abs(c.ab - a.aberta) <= 2 * MIN)
      .sort((x, y) => Math.abs(x.ab - a.aberta) - Math.abs(y.ab - a.aberta))[0];
    const recebidos = bases.aceites
      ? bases.aceites.filter(a => a.inicio >= C.ini && a.inicio <= corte).map(a => {
        const c = chamadoDe(a);
        return { p: a.placa, id: c ? c.id : "", entrou: a.inicio, carga: c ? c.carga : "", dep: DEPTO_PORTAL[a.dep] ?? null, aceite: a.ms / MIN };
      })
      : CH.filter(c => (c.tracao || c.dep === "carretas") && c.ab >= C.ini && c.ab <= corte && c.aceite != null).map(c => ({ ...c, entrou: c.ab }));
    function recepcao(dep) {
      const l = recebidos.filter(c => c.dep === dep), com = q => l.filter(c => c.carga === q), semCarga = com("").length;
      const obs = l.length ? [plural(com("S").length, "carregado", "carregados") + " e " + plural(com("N").length, "vazio", "vazios") + "."
        + (semCarga ? " Fora da conta: " + plural(semCarga, "caso", "casos") + " sem informação de carga no Portal." : "")
        + (bases.aceites ? " Na aba Indicadores contam todos os " + l.length + "." : "")] : [];
      for (const [carga, nome, limite] of [["S", "carregados", 10], ["N", "vazios", 20]]) {
        const x = com(carga), v = x.map(c => c.aceite);
        ind[dep].push(indicador(dep + "-recepcao-" + nome, "Tempo recepção - " + nome[0].toUpperCase() + nome.slice(1), ["<=", limite, "minm", "≤ " + limite + " min"], media(v), {
          partes: [["Soma das esperas", v.reduce((s, y) => s + y, 0), "min"], "÷", ["Chamados", x.length, "n"], "=", ["Média", media(v), "minm"]],
          obs,
          regra: "Média do tempo até o aceite dos casos que entraram na fila da Manutenção de " + dd(C.ini) + " até o corte, " + (dep === "carretas" ? "de carretas e cavalos" : "só de cavalos") + ", com veículo " + (carga === "S" ? "carregado" : "vazio") + "." + (bases.aceites
            ? " É a regra do Portal, a mesma da aba Indicadores: o tempo é corrido, da última entrada em Aguardando aceite até o aceite, e o caso conta para o departamento que aceitou, mesmo que depois passe para outro."
            : " Sem as Movimentações, o caso conta para o departamento em que está agora."),
          listas: [{ nome: "Chamados", grupos: [["Dentro de " + limite + " min", "", 1], ["Acima de " + limite + " min", ""]],
            colunas: [["Placa", "t"], ["Chamado", "t"], ["Entrou na fila", "dh"], ["Espera até o aceite", "min"]],
            linhas: x.map(c => [c.aceite > limite ? 1 : 0, c.p, c.id, c.entrou, c.aceite]).sort((a, b) => b[4] - a[4]) }],
        }));
      }
    }
    function reparo(dep, mttr, med) {
      const todos = validos.filter(c => c.dep === dep && c.tracao && c.entrega != null && c.entrega >= C.ini && c.entrega <= corte && c.horas != null);
      const conta = c => !c.fora && !c.parado, x = todos.filter(conta), fora = todos.filter(c => !conta(c)), v = x.map(c => c.horas);
      const regra = " do tempo no departamento (campo MTTRNoDepartamentoHoras do Portal), só de cavalos, dos casos abertos e entregues de " + dd(C.ini) + " a " + dd(corte) + "." + semVeiculo;
      const lista = { nome: "Casos entregues", grupos: [["Dentro da meta do MTTR", "", 1], ["Acima da meta do MTTR", ""]],
        colunas: [["Placa", "t"], ["Chamado", "t"], ["Aberto em", "dh"], ["Entregue em", "dh"], ["Tempo no departamento", "h"]],
        linhas: x.map(c => [c.horas > mttr[1] ? 1 : 0, c.p, c.id, c.ab, c.entrega, c.horas]).sort((a, b) => b[5] - a[5]) };
      const listas = [lista, ...(fora.length ? [listaFora(fora, lista.colunas, c => [c.p, c.id, c.ab, c.entrega, c.horas])] : [])], obs = obsFora(fora);
      ind[dep].push(indicador(dep + "-mttr", "MTTR (dezembro)", ["<=", mttr[1], "h", mttr[0]], media(v), {
        partes: [["Soma das horas", v.reduce((s, y) => s + y, 0), "h"], "÷", ["Casos entregues", x.length, "n"], "=", ["Média", media(v), "h"]], obs, regra: "Média" + regra, listas }));
      ind[dep].push(indicador(dep + "-mediana", "Mediana de reparo (dezembro)", ["<=", med[1], "h", med[0]], mediana(v), {
        partes: [["Casos entregues", x.length, "n"], null, ["Caso do meio", mediana(v), "h"]], obs, regra: "Mediana" + regra + " Metade dos casos leva menos que isso e metade leva mais.", listasDe: dep + "-mttr" }));
    }
    const h = (d, hr, m) => d * 24 + hr + m / 60;
    recepcao("carretas"); reparo("carretas", ["≤ 13d 12h 54min", h(13, 12, 54)], ["≤ 6d 5h 54min", h(6, 5, 54)]);
    recepcao("sos"); reparo("sos", ["≤ 13h", 13], ["≤ 4h 06min", h(0, 4, 6)]);
    recepcao("perifericos");
    ind.perifericos.push(indicador("perifericos-rastreadores", "Saúde de frota (rastreadores)", [">=", 98, "pct", "≥ 98%"], null, {
      regra: "Rastreadores com comunicação nas últimas 24 horas. Falta definir o relatório do sistema de rastreamento que traz essa informação.", listas: [] }));
    reparo("perifericos", ["≤ 10h 49min", h(0, 10, 49)], ["≤ 3h 22min", h(0, 3, 22)]);

    /* ── Média diária de internados ── uma foto às 23:59 de cada dia, até o corte, só com os casos que entraram desde 01/12;
       fora os de motor e os que a operação não disponibilizou */
    {
      const conc = validos.filter(c => c.dep === "concessionarias");
      const dias = []; for (let d = C.ini; d <= corte; d += DIA) dias.push(fimDoDia(d));
      const internado = (c, t) => (c.ab == null || c.ab <= t) && (c.fe == null || c.fe > t);
      const base = conc.filter(c => !c.fora), serie = dias.map(t => [inicioDoDia(t), base.filter(c => internado(c, t)).length]);
      const soma = serie.reduce((s, x) => s + x[1], 0);
      const linhas = base.map(c => [internado(c, corte) ? 0 : 1, c.p, c.id, c.ab, c.fe, c.etapa, dias.filter(t => internado(c, t)).length]).filter(l => l[6] > 0).sort((a, b) => b[6] - a[6] || a[3] - b[3]);
      const fora = conc.filter(c => c.fora && dias.some(t => internado(c, t)));
      ind.concessionarias.push(indicador("concessionarias-internados", "Média diária veículos internados", ["<=", 25, "media", "≤ 25"], temPortal ? soma / dias.length : null, {
        partes: [["Soma das fotos diárias", soma, "n"], "÷", ["Dias", dias.length, "n"], "=", ["Média", soma / dias.length, "media"]], serie,
        obs: obsFora(fora),
        regra: "Chamados de Concessionárias abertos às 23:59 de cada dia, de " + dd(C.ini) + " até o corte, só dos casos que entraram desde " + dd(C.ini) + ". Ficam fora os de motor (etapa Buscando fornecedor) e os que a operação não disponibilizou (entrega sem O.S.).",
        listas: [{ nome: "Veículos que entraram na conta", grupos: [["Internado no corte", "Cada dia parado soma na média."], ["Já encerrado", "", 1]],
          colunas: [["Placa", "t"], ["Chamado", "t"], ["Aberto em", "dh"], ["Encerrado em", "dh"], ["Etapa", "t"], ["Dias na conta", "n"]], linhas },
          ...(fora.length ? [listaFora(fora, [["Placa", "t"], ["Chamado", "t"], ["Aberto em", "dh"], ["Encerrado em", "dh"], ["Etapa", "t"]], c => [c.p, c.id, c.ab, c.fe, c.etapa])] : [])],
      }));
    }

    /* ── Notas fiscais ── (texto da campanha, 18/12/2026; entregue = lançado, 23/12/2026)
       Emitidas de 01 a 31/12: 100% entregues ao fiscal até 08/01/2027, em média até 15 dias depois da emissão.
       Entregue é a nota com STATUS NF LANÇADO na planilha do financeiro, como na aba Indicadores. A planilha não traz a data, então o
       tempo vem da SLA: uma linha por nota, com o dia em que ela entrou no fiscal, qualquer que seja a etapa de hoje. */
    const notas = bases.notas ? bases.notas.linhas : [], slaChave = new Map(), slaNum = new Map();
    for (const l of bases.sla ? bases.sla.linhas : []) { if (l[2]) slaChave.set(l[2], l); slaNum.set(l[0] + "|" + l[1], l); }
    let lancadaSemSla = 0;
    {
      const pend = [], ok = [];
      for (const [n, cnpj, forn, em, chave, st] of notas) {
        const s = (chave && slaChave.get(chave)) || slaNum.get(n + "|" + cnpj), lancada = norm(st) === "LANCADO";
        if (lancada && !(s && s[4] > C.prazoNotas)) {
          const d = s ? Math.max(0, Math.round((inicioDoDia(s[4]) - inicioDoDia(em)) / DIA)) : null;
          ok.push([d == null ? 2 : d > 15 ? 1 : 0, n, forn, em, s ? s[4] : null, d, s ? s[3] : null]);
        } else pend.push([lancada ? 2 : s ? 1 : 0, n, forn, em, (inicioDoDia(corte) - inicioDoDia(em)) / DIA, s ? s[3] : null]);
      }
      pend.sort((a, b) => a[0] - b[0] || b[4] - a[4]); ok.sort((a, b) => (b[5] ?? -1) - (a[5] ?? -1));
      const dias = ok.filter(l => l[5] != null).map(l => l[5]), total = notas.length, pct = total ? 100 * ok.length / total : null;
      lancadaSemSla = ok.length - dias.length;
      const entregues = { nome: "Entregues ao fiscal",
        grupos: [["Até 15 dias", "", 1], ["Acima de 15 dias", ""], ["Sem data na SLA", "Conferir a nota na SLA. Ela conta como entregue, mas fica fora do tempo médio."]],
        colunas: [["NF", "t"], ["Fornecedor", "t"], ["Emissão", "d"], ["Entregue ao fiscal", "d"], ["Dias até a entrega", "n"], ["Etapa na SLA", "t"]], linhas: ok };
      ind.notas.push(indicador("notas-entregues", "NFs dez entregues no fiscal", [">=", 100, "pct", "100%"], pct, {
        partes: [["Lançadas (STATUS NF)", ok.length, "n"], "÷", ["Notas emitidas em dezembro", total, "n"], "=", ["Entregues", pct, "pct"]],
        regra: "Notas emitidas de 01 a 31/12 na aba MARONI + TKS da planilha do financeiro. Entregue é só a nota com STATUS NF LANÇADO. Nota repetida na planilha conta uma vez. A planilha não traz a data do lançamento: para o prazo de 08/01/2027, vale a planilha desse dia.",
        listas: [{ nome: "Faltam entregar", linhas: pend,
          grupos: [[bases.sla ? "Não entregue" : "Não lançada", "Entregar a nota ao fiscal até 08/01/2027."],
            ["No fiscal, falta lançar", "Cobrar o lançamento. A SLA mostra a nota no fiscal, mas o STATUS NF ainda não é LANÇADO."],
            ["Entregue fora do prazo", "Lançada, mas chegou ao fiscal depois de 08/01/2027."]],
          colunas: [["NF", "t"], ["Fornecedor", "t"], ["Emissão", "d"], ["Dias desde a emissão", "n"], ["Etapa na SLA", "t"]] }, entregues],
      }));
      ind.notas.push(indicador("notas-tempo", "Tempo médio entrega NF", ["<=", 15, "diasm", "≤ 15 dias"], media(dias), {
        partes: [["Soma dos dias", dias.reduce((s, v) => s + v, 0), "n"], "÷", ["Notas lançadas com data na SLA", dias.length, "n"], "=", ["Média", media(dias), "diasm"]],
        regra: "Média dos dias entre a emissão e a chegada ao fiscal, só das notas com STATUS NF LANÇADO. O dia da chegada vem da SLA, porque a planilha do financeiro não traz essa data. Nota lançada que não está na SLA fica fora da média.", listas: [entregues],
      }));
    }

    /* A ordem da tela é a da planilha */
    const ORDEM = { oficina: ["os", "retorno", "tmm"], carretas: ["os", "retorno", "recepcao-carregados", "recepcao-vazios", "mttr", "mediana"] };
    for (const d in ORDEM) ind[d].sort((a, b) => ORDEM[d].indexOf(a.id.slice(d.length + 1)) - ORDEM[d].indexOf(b.id.slice(d.length + 1)));
    const todos = DEPS.flatMap(([d]) => ind[d]);

    /* ── Avisos sobre as planilhas ── o que deixa o número parcial. `afeta`: os indicadores que levam o sinal. */
    const avisos = [], avisa = (titulo, txt, afeta) => avisos.push({ titulo, texto: txt, afeta: afeta || [] });
    const idsOS = todos.filter(i => i.id.endsWith("-os")).map(i => i.id), doPortal = todos.filter(i => /-(os|recepcao|mttr|mediana|internados)/.test(i.id)).map(i => i.id);
    if (temOS) {
      const ate = OS.reduce((m, o) => Math.max(m, o.ent), 0);
      if (inicio706 >= C.ini + DIA) avisa("O 706 começa em " + dd(inicio706), "Extraia o 706 desde " + dd(C.ini) + ": faltam as OS do começo do mês.", [...idsOS, "oficina-retorno", "oficina-tmm", "carretas-retorno"]);
      if (ate < corte - DIA / 2) avisa("O 706 vai só até " + dd(ate) + " " + hh(ate), "A data de corte é " + dd(corte) + ". Extraia o 706 de novo ou mude a data de corte.", [...idsOS, "oficina-retorno", "oficina-tmm", "carretas-retorno"]);
    }
    if (temPortal) {
      const ext = bases.portal.extraidoEm, de = CH.reduce((m, c) => c.ab != null ? Math.min(m, c.ab) : m, Infinity), semOs = doPortal.filter(i => !i.endsWith("-os"));
      if (ext < corte - DIA / 2) avisa("O Portal vai só até " + dd(ext) + " " + hh(ext), "A data de corte é " + dd(corte) + ". Extraia o Portal de novo ou mude a data de corte.", doPortal);
      else if (ext > corte + 1.5 * DIA) avisa("O Portal foi extraído bem depois do corte", "O último registro é de " + dd(ext) + " " + hh(ext) + ". O estado de cada chamado é o da extração, e não o de " + dd(corte) + ", então a diferença de OS não é um retrato exato do corte.", idsOS);
      if (de > C.portalDesde + 3 * DIA) avisa("O Portal começa em " + dd(de), "Extraia os chamados desde " + dd(C.portalDesde) + ". Os de antes de dezembro não contam, mas mostram quais OS são de casos antigos.", de >= C.ini + DIA ? doPortal : idsOS);
      if (!temMov) avisa("Faltam as Movimentações do Portal", "Sem elas, os casos que a operação não disponibilizou (entrega sem O.S.) ainda estão na conta, e o tempo de recepção não segue a regra do Portal.", semOs);
      else if (movidasAte < Math.min(corte, ext) - DIA / 2) avisa("As Movimentações vão só até " + dd(movidasAte) + " " + hh(movidasAte), "Os aceites feitos depois disso não aparecem, e as entregas sem O.S. ainda estão na conta. Exporte a lista de novo.", semOs);
    }
    if (bases.sla) {
      const cheio = bases.sla.arquivos.find(a => a.linhas >= 1000 && a.linhas % 1000 === 0);
      if (cheio) avisa("A SLA parece cortada em " + mil(cheio.linhas) + " linhas", "O número redondo indica limite da exportação. Exporte em partes (por período) e envie todas juntas."
        + (lancadaSemSla ? " " + plural(lancadaSemSla, "nota já lançada não aparece", "notas já lançadas não aparecem") + " no arquivo." : ""), ["notas-tempo"]);
    }
    if (bases.revisoes && bases.revisoes.atualizada != null && bases.revisoes.atualizada < inicioDoDia(corte) - 2 * DIA)
      avisa("Revisões de " + dd(bases.revisoes.atualizada), "A planilha de revisões está mais de 2 dias atrás da data de corte.", todos.filter(i => /^(preventivas-(critico|vencido)|tacografos)/.test(i.id)).map(i => i.id));
    const lista = m => [...m].sort((a, b) => b[1] - a[1]).map(([n, q]) => n + " (" + mil(q) + ")").join(", ");
    if (marcaNova.size) avisa("Marca nova no 706", lista(marcaNova) + ". Falta dizer se é carreta ou cavalo. Por enquanto não entra no retorno de Carretas.", ["carretas-retorno"]);
    if (internas.size) avisa("Placa de uso interno fora da conta", [...internas].map(([p, q]) => p + ", com " + mil(q) + " OS").join("; ") + ". Não entra em nenhum indicador.");
    if (setorNovo.size) avisa("Setor do 706 sem departamento na campanha", lista(setorNovo) + ". Essas OS ficam fora da conta.");
    if (deptoNovo.size) avisa("Departamento do Portal fora da campanha", lista(deptoNovo) + ". Esses chamados ficam fora da conta.");

    const faixa = (id, f) => { const l = bases[id].linhas.map(f).filter(x => x != null); return l.length ? [l.reduce((m, x) => Math.min(m, x), Infinity), l.reduce((m, x) => Math.max(m, x), 0)] : [null, null]; };
    const resumoBases = BASES.map(b => {
      const x = bases[b.id];
      if (!x) return { id: b.id, nome: b.nome, falta: true };
      const [de, ate] = b.data ? faixa(b.id, b.data) : [x.atualizada, x.atualizada];
      return { id: b.id, nome: b.nome, arquivos: x.arquivos, linhas: x.linhas.length, de, ate: b.id === "portal" ? x.extraidoEm : b.id === "movimentos" ? movidasAte : b.id === "notas" ? x.lancadasAte : ate };
    });
    return {
      v: VERSAO, nome: C.nome, mes: C.mes, nota: "OS e chamados: só os que entraram a partir de " + dd(C.ini) + ".", ini: C.ini, fim: C.fim, corte, gerado: agora, bases: resumoBases, avisos,
      geral: placar(todos),
      deps: DEPS.map(([id, nome]) => ({ id, nome, ind: ind[id] })),
    };
  }

  /* ───────── Fechamento ───────── (v1.15.0)
     Em 31/12 a campanha é fechada: os números param de mudar, mesmo com planilhas novas no envio. Só os de notas seguem, porque o
     prazo de entrega ao fiscal vai até 08/01/2027. O que está fechado vai dentro do campanha.json: vale em qualquer navegador. */
  const SEGUE_ABERTO = "notas";
  function podeFechar(r, agora) {
    if (!r) return "Recalcule antes de fechar.";
    if (r.fechada) return "A campanha já está fechada.";
    if (inicioDoDia(agora) < inicioDoDia(CAMPANHA.fim)) return "Disponível a partir de " + dd(CAMPANHA.fim) + ".";
    if (inicioDoDia(r.corte) < inicioDoDia(CAMPANHA.fim)) return "Os dados vão só até " + dd(r.corte) + ". Recalcule com as planilhas até " + dd(CAMPANHA.fim) + ".";
    return "";   // pode
  }
  const fechar = (r, agora) => ({ ...r, gerado: agora, fechada: { em: agora, corte: r.corte } });
  const reabrir = (r, agora) => { const { fechada, ...aberta } = r; return { ...aberta, gerado: agora }; };
  const placar = todos => {
    const n = s => todos.filter(i => i.situacao === s).length, dentro = n("dentro"), fora = n("fora");
    return { dentro, fora, aguardando: n("aguardando"), pct: dentro + fora ? 100 * dentro / (dentro + fora) : null, meta: CAMPANHA.metaGeral };
  };
  /* A campanha fechada `f` com as notas do cálculo novo `n`. Sem a planilha de notas, nada muda; sem a SLA, só o tempo médio fica como estava. */
  function manterFechada(f, n) {
    const veio = id => n.bases.some(b => b.id === id && !b.falta), comSla = veio("sla");
    if (!veio("notas")) return { ...f, gerado: n.gerado };
    const soNota = a => a.afeta.length > 0 && a.afeta.every(i => i.startsWith("notas-"));
    const deps = f.deps.map(d => d.id !== SEGUE_ABERTO ? d : { ...d, ind: n.deps.find(x => x.id === d.id).ind.map(i => i.id === "notas-tempo" && !comSla ? d.ind.find(x => x.id === i.id) : i) });
    return { ...f, gerado: n.gerado, deps, geral: placar(deps.flatMap(d => d.ind)),
      bases: f.bases.map(b => b.id === "notas" || (b.id === "sla" && comSla) ? n.bases.find(x => x.id === b.id) : b),
      avisos: comSla ? [...f.avisos.filter(a => !soNota(a)), ...n.avisos.filter(soNota)] : f.avisos };
  }

  const API = { podeFechar, fechar, reabrir, manterFechada, VERSAO, CAMPANHA, DEPS, BASES: BASES.map(({ id, nome, fonte, varios }) => ({ id, nome, fonte, varios: !!varios })), abasUteis, ler, lerCSV, juntar, calcular, corteSugerido, codigoDaPlaca, VERSAO_BASES, cumpre: (op, v, meta) => CUMPRE[op](v, meta), fimDoDia, inicioDoDia };
  raiz.CAMPANHA_CALCULO = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);

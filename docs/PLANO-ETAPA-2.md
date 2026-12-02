# Plano da Etapa 2 — Personalizável em todas as áreas

**Situação:** planejado, não iniciado · **Data:** 02/12/2026 · **Responsáveis pelo ambiente:** Lucas Alves e Paulo Araujo
Levantamento feito com apoio do Claude Code (IA), a partir do código da v1.1.1; decisões tomadas por Paulo Araujo.

## Objetivo

Hoje o filtro **Personalizável** (escolher datas dentro do mês) só calcula na tela do Tiago. Nas demais áreas a tela avisa que ainda não está disponível. A Etapa 2 faz o Personalizável calcular nas outras áreas.

## Ponto de partida

- **O cálculo vive neste repositório** (`painel-calculo.js`): no modo desenvolvedor, envia-se as planilhas → **Recalcular** → **Exportar dados.json**. Em 30/11/2026 o cálculo saiu do portal (WORK_CDF, commit `0a51416`). O comentário do topo do `painel-calculo.js` ainda diz que o portal calcula; atualizar na fase 1.
- **Por que só o Tiago tem Personalizável:** o `dados.json` traz as O.S e o Caixinha dele linha a linha (`areas.tiago.reg`) e o painel soma o intervalo no navegador (`tiagoIntervalo`). As demais áreas recebem os números **já fechados** por semana e mês: não dá para recortar um número pronto.

## Como fazer

1. **O cálculo grava "por dia".** `calcular()` passa a gravar, em cada área, um bloco `dia` com o mês dia a dia, com o mínimo de dado:
   - **totais diários** onde basta somar (contagens, somas, médias): S.O.S de semirreboque, desistências, aceite, sinistros, km;
   - **lista compacta** só onde o valor de cada registro é necessário: mediana e faixas de tempo, atendimentos por colaborador, reincidência.
2. **Regras num lugar só.** A soma do intervalo fica no `painel-calculo.js`, numa função nova `intervalo(D, area, d1, d2)`, que devolve o resultado **no mesmo formato do mês** (`a.reparo[pid]`, `a.apc[pid]`, …). O `index.html` monta a tela com `pid = "custom"` usando esse resultado: as telas quase não mudam e as regras não se duplicam.
3. **Sem comparação no Personalizado** (sem chip de % contra período anterior), como no Tiago hoje.
4. **Fotos do momento** (disponibilidade, parados, sinistros abertos, O.S do Power BI, "deveriam estar fechadas", pendências do Carlos) mostram o mesmo valor em qualquer período.

## Área por área

| Área | Passa a calcular no Personalizável | Continua igual em qualquer período |
|---|---|---|
| **Ruberval** | Tempo de reparo (média, mediana, faixas); atendimentos por colaborador / eletricistas / mecânicos; desistências e sem mão de obra; gráfico diário; MTTR do portal (⇄); aceite | Disponibilidade e parados |
| **Carlão** | MTTR de semirreboques; S.O.S de semirreboques; índice de S.O.S de carretas (portal) | Tendência semanal; mês a mês |
| **Dilton** | Tempo de reparo do S.O.S; tempo de aceite e meta | — |
| **Flávio** | Tempo de reparo das concessionárias; MTTR do portal; aceite | — |
| **Wesley** | Tempo de reparo de sinistro; aceite; índice de sinistralidade (sinistros ÷ km do dia) | Km por placa: **só no mês** |
| **José Marcos** | MTTR geral; reincidência (706 e portal); O.S em aberto (foto no fim do último dia escolhido) | O.S do Power BI; "deveriam estar fechadas" |
| **Carlos** | Realizados, cancelados e locais, por tipo | Pendências e vencidas |
| **Mirella** | — | Fontes mensais (custo e câmeras): **só no mês** |
| **Tiago** | Já funciona | — |

## Fases

Cada fase é uma versão: teste de paridade, entrada no `CHANGELOG.md`, tag.

| Versão | Escopo |
|---|---|
| **v1.2.0** — base + 706 | Bloco `dia` e função `intervalo`; tempo de reparo de todas as áreas; Ruberval completo; S.O.S do Carlão; MTTR, reincidência (706) e O.S em aberto do José Marcos. Medir quanto o `dados.json` cresce. |
| **v1.3.0** — Histórico do Portal | Aceite; MTTR do portal; S.O.S de carretas; reincidência do portal; sinistralidade. |
| **v1.4.0** — Carlos | Realizados, cancelados e locais. |

**Teste de paridade (obrigatório antes de publicar cada fase):**
- Personalizado de 01 ao último dia = **exatamente** o número do Mês;
- Personalizado 01/11 a 08/11 = a antiga Semana 1 (os números por semana estão no `dados-2026-11.json`).

## Dependências e riscos

- **Planilhas do mês** da pasta "Controle de Disponibilidade/Painel PCM/Arquivos Painel" (706, 706 Oficina Interna, 141, Caixinha, Histórico do Portal, Abastecimentos, Revisões do Carlos): o `dados.json` atual não tem os registros, é preciso recalcular a partir das bases.
- **Novembro pode ficar sem Personalizável:** o fluxo do n8n apaga os 706 quando saem do período. Sem as bases de novembro, o `dados-2026-11.json` continua só com o mês fechado.
- **Ambiente compartilhado:** combinar com o Lucas antes da fase 1 e trabalhar em branch com PR (hoje as publicações vão direto na `main`).
- **Tamanho do `dados.json`:** cresce com as listas por registro; medir na fase 1 (o de novembro já tem ~500 KB).
- **Achado menor (sem efeito hoje):** o MTTR do José Marcos exclui `SETOR.lavagem`, que não existe no código; o filtro não exclui nada.

## Decisões registradas

| Data | Decisão | Quem |
|---|---|---|
| 02/12/2026 | Personalizável sem comparação com período anterior. | Paulo Araujo |
| 02/12/2026 | Km por placa do Wesley só no mês. | Paulo Araujo |
| 02/12/2026 | Visibilidade: o repositório e o site são públicos e o `dados.json` traz nomes de colaboradores (oficina, com atendimentos) e de solicitantes do Caixinha (com valores), além de placas. Decidido seguir assim: os indicadores são usados pela diretoria. A Etapa 2 aumenta o dado por registro publicado. | Paulo Araujo |

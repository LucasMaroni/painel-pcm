# Histórico de versões — Painel de PCM

Cada publicação do painel ganha um número de versão (aparece no rodapé do painel), uma entrada neste arquivo e uma tag no git (`vX.Y.Z`).

Numeração `X.Y.Z`:
- **X** muda quando o painel muda de forma (ex.: nova fonte de dados, troca do cálculo);
- **Y** para funcionalidade nova ou mudança visível para quem usa (filtro, tela, indicador);
- **Z** para correção sem mudança de comportamento (texto, cor, ajuste de layout).

Troca de dados (`dados.json` do dia) não muda a versão.

Responsáveis pelo ambiente: Lucas Alves e Paulo Araujo.

---

## v1.5.1 — 09/12/2026

**Feito com apoio do Claude Code (IA)**; mudanças revisadas e aprovadas por Lucas Alves.

### Alterado
- **Tiago abre no Mês (mais recente)** em vez do Ano. O filtro "Ano 2026" continua disponível no seletor de período.
- **Custo mensal preservado ao recalcular:** quando o 706 de meses anteriores não está mais no gerenciador, o painel busca os custos salvos de cada mês no navegador (IndexedDB) e preenche automaticamente. Na sexta, basta enviar só o 706 de dezembro e recalcular — os meses anteriores não zeram.

### Corrigido
- **Pastas vazias no gerenciador não abriam** (Oficina Interna, Telemetria, Gerência Geral | Custos): ao clicar, a pasta voltava para a tela inicial. Agora todas as pastas reconhecidas abrem normalmente, com a mensagem "Pasta vazia" e o nome do arquivo esperado.
- **Contagem de arquivos nas subpastas de Sinistros** mostrava o total do grupo pai em vez de contar só a subpasta.
- **Ano 2026 fixo nas subpastas de mês** do gerenciador: em janeiro de 2027 nenhum mês novo apareceria. Agora gera meses de 2026 até o ano/mês atual dinamicamente.

---

## v1.5.0 — 07/12/2026

**Feito com apoio do Claude Code (IA)**; mudanças revisadas e aprovadas por Lucas Alves.

### Novo
- **Tela da Amanda (Notas fiscais)**, a primeira versão, só com o que o 141 já entrega:
  - **Notas de produtos** e **notas de serviços** lançadas no período (uma nota = fornecedor + número + série; "lançada" = `DAT. REFER`). Produto × serviço vem do que a nota traz: CFOP = produto, código de serviço = serviço; CT-e (frete) fica à parte. Confere com o `TIPONF` do 141.
  - **Fora das regras de faturamento**, por ora só "sem OS": notas de manutenção (tarefa de manutenção, peças, guincho, pneu ou revisão) lançadas sem número de OS, com a lista (fornecedor, nota, tipo, data).
  - **Notas lançadas por dia**, empilhadas por produto, serviço e CT-e/outras.
  - **Pagamento atrasado**: em stand-by, sem fonte.
- A comparação com o mês anterior só aparece quando o 141 tem esse trecho.

### Em aberto (documento da Amanda)
- **Emitidas × lançadas** (produtos e serviços): depende do arquivo da QIVE, em mapeamento (as notas de serviço ainda não existem lá).
- **Prazo de pagamento (12 e 28), sem identificação e sem criação de OS/OC** (a OC não está no 141) e **pagamento atrasado com os motivos**: faltam a regra exata e a fonte.

### Corrigido
- Abrir um mês em que a área salva (ou o link `#área`) não existe deixava a tela em branco; agora o painel abre na primeira área disponível. Aparecia ao abrir novembro com a Amanda selecionada.

### Técnico
- `COLUNAS.b141` ganhou `DAT. REFER`, `EMISSÃO`, `TIPONF`, `TAREFA`, `CFOP` e `SERVIÇO`. **O 141 que já está guardado no navegador não tem essas colunas:** o Recalcular avisa e pede para remover o 141 no gerenciador e enviar de novo (sem isso a Amanda sumiria sem aviso).
- Versão do cálculo: `2026-12-07.1`.

### Dados publicados
- `dados.json`: só ganhou `areas.amanda` (141 de 01 a 03/12: 287 notas, 109 de produtos, 163 de serviços, 15 CT-e/outras; 83 das 171 notas de manutenção sem OS), conferido contra a contagem direta no 141. O resto não mudou. `gerado`: 07/12/2026 11:19.
- `dados-2026-11.json`: sem a Amanda (não há 141 de novembro para recalcular); aparece no próximo Recalcular com os 141 dos meses.

---

## v1.4.0 — 04/12/2026

**Feito com apoio do Claude Code (IA)**; mudanças revisadas e aprovadas por Lucas Alves.

### Novo
- **Mirella:** o cartão "Manutenção · custo por atendimento" deu lugar ao **MTTR pelo Portal**, no mesmo modelo do Flávio. Conta os casos do departamento Periféricos entregues no período, da abertura do caso à entrega, e mostra a mediana, o número de casos e a comparação com o mesmo trecho do mês anterior. O custo da manutenção por atendimento continua na dica do gráfico "Custo por veículo atendido por mês".

### Técnico
- `AREAS_MTTR` passa a incluir `mirella` (o cálculo do Portal já ligava Periféricos à Mirella). Versão do cálculo: `2026-12-04.11`.

### Dados publicados
- `dados.json` e `dados-2026-11.json` só ganharam `portal.mttr.mirella`, calculado com o mesmo histórico do Portal (`Disponibilidade_Ocorrencias (3).xlsx`). Para conferir, o MTTR do Ruberval, do Flávio e do José Marcos e o tempo de aceite foram recalculados e saíram idênticos aos publicados.
- Dezembro (01 a 03/12): 20,8 h, mediana 17,0 h, 31 casos. Novembro: 29,9 h, mediana 24,0 h, 206 casos.
- O `gerado` do `dados.json` passou para 04/12/2026 15:44, para valer sobre cálculos locais anteriores (que não têm o MTTR da Mirella).

---

## v1.3.2 — 04/12/2026

### Corrigido
- **Wesley:** três veículos em sinistro apareciam "SEM MARCA" porque não constam em nenhuma 706 (TLO5C22 SCANIA, TPS2E59 MERCEDES BENZ, UPJ0J04 VOLKSWAGEN). A marca informada pelo PCM fica em `MARCAS_INFORMADAS`, no topo do `painel-calculo.js`, e só vale quando a 706 não tem a placa — continua valendo no próximo Recalcular.
- Versão do cálculo: `2026-12-04.10`. `dados.json` republicado só com essa mudança no Wesley (SCANIA 3, VW 3, VOLVO 2, MB 1, IVECO 1).

---

## v1.3.1 — 04/12/2026

**Feito com apoio do Claude Code (IA)**; mudanças revisadas e aprovadas por Lucas Alves.

### Corrigido
- **Cenário atual contava 50 veículos nas concessionárias (Portal: 39).** Ao guardar a planilha do Portal, o cálculo descartava as colunas `EstadoAtual` e `Operacao`, e o filtro nunca funcionava no navegador. A regra agora é a mesma do Portal: caso aberto com o veículo **em manutenção**, um por placa — saem os entregues a validar, os aguardando aceite e os sinistros positivos/negativos. Flávio conta só cavalos, como o "Em manutenção por marca" do Portal.
- **Recalcular só com o histórico do Portal** (sem 706) troca só o cenário atual do mês corrente. Antes dava erro e nada mudava.
- **Recarregar a página depois de Recalcular** voltava para o `dados.json` publicado (e o Exportar baixava o antigo). Agora vale o cálculo do navegador quando é mais novo que o publicado.
- **Mês fechado** não mostra cenário atual (ele é uma foto de agora): aparece "O cenário atual aparece só no mês corrente."
- O erro do Recalcular mostra a causa real, em vez de "Nenhum resultado para o mês mais recente".

### Técnico
- `dados.json` guarda `marcas` (placa → marca, pela 706) para o recálculo só com o Portal ter marca.
- Versão do cálculo: `2026-12-04.9`.

### Dados publicados
- `dados.json`: só o cenário atual mudou (Portal de 04/12 12:09 — Flávio 39: SCANIA 29, MB 7, VOLVO 2, VW 1; Wesley 10); o resto é o cálculo de 04/12 13:04.
- `dados-2026-11.json`: sem o cenário atual.

---

## v1.3.0 — 04/12/2026

**Feito com apoio do Claude Code (IA)**; mudanças revisadas e aprovadas por Lucas Alves.

### Novo
- **Flávio:** "Tempo de reparo por faixa" deu lugar ao cenário atual das concessionárias, pelo Portal de Disponibilidade: em manutenção por marca, por tempo e a lista de veículos.
- **Wesley:** "Tempo de reparo por faixa" deu lugar a "Sinistros por marca" e à tabela "Casos abertos" (placa, marca, operação), pelo Portal.
- **Gerenciador de arquivos:** todas as pastas aparecem, mesmo vazias.
- O repositório publica só `dados.json` e os meses fechados que precisam de arquivo; os demais meses ficam no navegador de quem recalcula.

---

## v1.2.0 — 04/12/2026

**Feito com apoio do Claude Code (IA)**; mudanças revisadas e aprovadas por Lucas Alves.

### Novo
- **Todos os meses no filtro de período**: ao Recalcular com planilhas mensais (706 e 141 de cada mês), o painel computa cada mês separadamente e disponibiliza todos no filtro — antes, só o mês mais recente e os que tivessem arquivo `dados-AAAA-MM.json` publicado no repositório.
- **Visão Ano 2026 completa**: o gráfico "Custo por mês" do Tiago agora preenche todos os meses que foram calculados localmente, mesmo sem JSON publicado.
- **Exportar todos os meses**: "Exportar dados.json" agora baixa também os `dados-AAAA-MM.json` de cada mês fechado, prontos para publicar no repositório.
- **`calcular(entrada, mesAlvo)`** no `painel-calculo.js`: parâmetro opcional que faz o cálculo para um mês específico (O.S posteriores ignoradas, encerramentos futuros tratados como abertos).
- **`mesesDisponiveis(entrada)`**: função auxiliar que descobre quais meses têm dados de O.S no 706.

### Técnico
- Resultados por mês gravados no IndexedDB (`dados-mes-AAAA-MM`, `dados-meses-lista`); `limparTudo` apaga tudo.
- `carregarDados()` e `carregaAno()` consultam IndexedDB quando o JSON do servidor não existe.
- Versão do cálculo: `2026-12-04.1`.

---

## v1.1.1 — 02/12/2026

**Publicado por:** Paulo Araujo (pnepomuceno20).
**Feito com apoio do Claude Code (IA)**; mudanças revisadas e aprovadas por Paulo Araujo antes da publicação.

### Corrigido
- **Personalizável nas áreas sem registro por dia** (todas, menos o Tiago): o botão do filtro mostrava "Personalizado undefined/12 a undefined/12". Agora mostra "Personalizado · indisponível nesta área". O erro entrou na v1.1.0.
- **Aviso do Personalizável** fica no topo do bloco (antes aparecia no meio da tela) e passa a dizer "Escolha um mês no filtro de período".
- **Trocar de área estando no Personalizado:** se a nova área não tem registro por dia, ou se ainda não foram escolhidas datas, o painel volta ao mês. Antes, ir do Personalizável do Ruberval para o Tiago abria a tela do Tiago zerada, sem datas.
- Texto dos blocos que só existem no mês: "Disponível por semana ou mês" virou "Disponível só no mês".

### Testado antes de publicar
No Edge, simulando os cliques: Ruberval → Personalizável (botão e aviso corretos); Ruberval Personalizável → Tiago (volta ao mês); Tiago → Personalizado 01/12 a 01/12 (calcula, 7 cartões); Tiago Personalizado → Ruberval (volta ao mês).

### Continua pendente
- O Personalizável **calcular** nas demais áreas (Etapa 2, no `painel-calculo.js` do portal).

---

## v1.1.0 — 02/12/2026

**Publicado por:** Paulo Araujo (pnepomuceno20).
**Feito com apoio do Claude Code (IA)**; mudanças revisadas e aprovadas por Paulo Araujo antes da publicação.

### Mudou
- **Filtro de período:** as semanas (Semana 1 a 5) saíram da lista. Ficam só os **meses** e o **Personalizável**, em todas as áreas.
- **Seletor de mês:** o filtro lista o mês corrente (`dados.json`, com `*` enquanto está em andamento) e os meses fechados (`dados-AAAA-MM.json`). Trocar de mês recarrega o painel com o arquivo daquele mês e mantém a área aberta. Também dá para abrir um mês pelo endereço: `?mes=AAAA-MM`.
- **Personalizável:** deixou de aparecer desligado nas áreas sem registro por dia. Na tela do Tiago abre o seletor de datas (dentro do mês selecionado); nas demais áreas a tela avisa que ainda não está disponível.
- **Links antigos** com semana (`#area/s1`) abrem no mês.
- **Rodapé:** passa a mostrar a versão do painel (`v1.1.0`). Se for pedido um mês sem arquivo, o rodapé avisa e o painel mostra o mês corrente.

### Dados publicados
- `dados.json`: Dezembro 2026, dados até 02/12/2026, gerado em 02/12/2026 14:21 (mês em andamento).
- `dados-2026-11.json` (novo): Novembro 2026 fechado, dados até 30/11/2026, gerado em 01/12/2026 17:24. Recuperado do histórico do git (commit `3799776`, o último com novembro).

### Documentação
- `README.md` (novo): arquivos, filtro de período, atualização do dia, **passo obrigatório da virada do mês** e publicação.
- `CHANGELOG.md` (este arquivo).

### Ocorrências do dia
- 15:12: o `dados.json` foi apagado da `main` (commit `4deb671`), e o painel publicado passou a abrir pedindo as planilhas.
- 15:19: o `dados.json` foi restaurado com os dados de dezembro (commit `4670157`), junto da mudança do filtro (`b604159`).
- O deploy do GitHub Pages ficou parado por um incidente do GitHub Actions (githubstatus.com: Actions em *major outage*); o site voltou depois que o GitHub normalizou.
- Os uploads das 15:31 (`3421e53`) e 15:36 (`63506ac`) não alteraram nenhum arquivo.

### Pendente
- **Personalizável nas demais áreas** (Ruberval, Dilton, Flávio, Wesley, Carlão, Mirella, José Marcos, Carlos): exige que o `painel-calculo.js` do portal exporte os registros por dia de cada área e que o painel recalcule no intervalo escolhido.
- **Período de mais de um mês** (ex.: 01/11 até hoje como um único número): exige mudar o cálculo do portal, que hoje trabalha com um mês por vez.

---

## v1.0.0 — 30/11/2026 a 02/12/2026 (base)

**Publicado por:** Lucas Alves. Registrada como base a partir do commit `3799776` (02/12/2026 13:59), o último antes das mudanças da v1.1.0.

- Painel de PCM standalone no GitHub Pages: telas por gestor (Tiago, Carlão, Ruberval, José Marcos, Dilton, Flávio, Wesley, Mirella, Carlos), cartões de resumo, gráficos e tabelas.
- Dados em `dados.json`, gerado no portal; modo desenvolvedor para enviar as planilhas e recalcular no navegador (`painel-calculo.js`, `xlsx-bundle.js`).
- Filtro de período com Semana 1 a 5, Mês (acumulado) e Personalizável (este só na tela do Tiago).
- Tela de projetos do PCM (Carlos), tema claro/escuro, tela cheia e navegação pelo teclado.

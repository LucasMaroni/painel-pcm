# Histórico de versões — Painel de PCM

Cada publicação do painel ganha um número de versão (aparece no rodapé do painel), uma entrada neste arquivo e uma tag no git (`vX.Y.Z`).

Numeração `X.Y.Z`:
- **X** muda quando o painel muda de forma (ex.: nova fonte de dados, troca do cálculo);
- **Y** para funcionalidade nova ou mudança visível para quem usa (filtro, tela, indicador);
- **Z** para correção sem mudança de comportamento (texto, cor, ajuste de layout).

Troca de dados (`dados.json` do dia) não muda a versão.

Responsáveis pelo ambiente: Lucas Alves e Paulo Araujo.

---

## v1.16.0 — 30/12/2026

**Publicado por:** Lucas Alves (LucasMaroni).
**Feito com apoio do Claude Code (IA)**; pedido por Lucas Alves em 30/12/2026.

### Novo
- **Baixar Excel na aba Campanha:** a janela que abre cada indicador ganhou o botão **Baixar Excel**, ao lado da busca. Ele baixa a lista que está na tela, com o filtro, a busca e a ordem aplicados. Data e número vão como valor do Excel, para filtrar e somar lá, e o cabeçalho já vem com filtro. A aba *Sobre* do arquivo diz o departamento, o indicador, a lista, o filtro, a data dos dados, a meta e a regra.
- **Funcionário da OS nas listas da Campanha:** as listas com OS do 706 mostram quem é o funcionário da OS. São elas: OS abertas no Rodopar, chamados em manutenção, Fora da conta, Retorno de serviços e TMM da Oficina. O nome vem da coluna *Funcionario* do 706 do Rodopar ou, no 706 do Power BI (n8n), da *Funcionário Cadastro*. Também sai no Excel.

### Sem mudança
- Nenhum número da campanha muda: o funcionário só aparece nas listas.
- O `VERSAO` da campanha e o `VERSAO_BASES` não mudam. O formato só ganhou uma coluna, que a tela mostra quando existe. Assim, uma campanha já fechada no navegador não se perde, e o navegador não pede a SLA de novo.

### Conferido
- **Contas:** com o 706 de dezembro (6.837 linhas), os 29 indicadores saem iguais à v1.15.3, no valor, na situação e no tamanho de cada lista. O funcionário veio em todas as OS.
- **No Edge, com o 706 de dezembro e o Portal de 22/12/2026:** S.O.S / Sinistros, OS aberto = Chamados. O Excel da lista inteira saiu com 167 linhas, as mesmas da tela, e com o filtro *Sem chamado aberto*, com 108 linhas. Datas, dias e OS saíram como número do Excel, e o funcionário veio preenchido em todas as linhas.
- **Não conferido:** celular, porque o painel é usado em monitor.

**Para o funcionário aparecer:** enviar o 706 de novo, porque o já guardado no navegador foi lido sem essa coluna, e depois **Recalcular** e **Exportar**. Sem isso, as listas ficam como antes, e o botão de Excel funciona do mesmo jeito.

---

## v1.15.3 — 30/12/2026

**Publicado por:** Paulo Araujo (pnepomuceno20).
**Feito com apoio do Claude Code (IA)**; ajuste pedido por Paulo Araujo em 30/12/2026.

### Corrigido
- **Notas fiscais emitidas:** o painel aceita a coluna da data com os dois títulos, *DATA EMISSÃO* e *DATA EMISSÃO 2*. A planilha passou a vir com o segundo, e a área de Notas fiscais ficava vazia e a Campanha não lia o arquivo. Nenhuma conta mudou.

Quem já tinha enviado a planilha com o título novo precisa enviá-la de novo.

---

## v1.15.2 — 28/12/2026

**Publicado por:** Paulo Araujo (pnepomuceno20).
**Feito com apoio do Claude Code (IA)**; ajuste pedido por Paulo Araujo em 28/12/2026.

### Mudou
- **Tempo de aceite na aba Indicadores conta todos os casos**, com ou sem a informação de carga, como no Portal. Na v1.15.1, S.O.S, Periféricos e Semirreboques deixavam de fora os casos sem ela.
- **Campanha, sem mudança nos números:** o tempo de recepção segue só com os casos que dizem se o veículo estava carregado ou vazio. O detalhe mostra quantos ficam fora e quantos contam nos Indicadores.

### Conferido
- Com as planilhas de 28/12/2026 e o código do Portal: casos, casos no SLA e média iguais em S.O.S, Periféricos, Oficina, Acidentes, Revisões e no geral da Frota. Semirreboques não se compara, porque conta também as carretas, e Concessionárias deixa de fora os casos de motor.
- Nenhum outro número das duas abas mudou.

É preciso **Recalcular e Exportar** para os números novos aparecerem. Os meses fechados não mudam.

---

## v1.15.1 — 28/12/2026

**Publicado por:** Paulo Araujo (pnepomuceno20).
**Feito com apoio do Claude Code (IA)**; ajustes pedidos por Paulo Araujo em 23 e 28/12/2026.

### Mudou
- **Tempo de aceite com a regra do Portal, nas abas Indicadores e Campanha:** o tempo é corrido, da última entrada em *Aguardando aceite* até o aceite. O caso conta para o departamento que aceitou (antes, para o departamento em que estava no fim), e só entram cavalos, menos em Semirreboques, que conta também as carretas. O geral da Frota inclui quem já espera há 10 minutos ou mais, como fora do SLA.
- **Uma conta só:** nos Indicadores o tempo é único; na Campanha, os mesmos aceites aparecem separados em carregados e vazios. Em S.O.S, Periféricos e Semirreboques, o caso sem a informação de carga não conta em nenhuma das duas abas, e a tela diz quantos são. No geral da Frota ele continua.
- **Entrega sem O.S.:** passa a contar no tempo de recepção, porque a espera pelo aceite aconteceu. Nos outros indicadores da Campanha continua fora.
- **Concessionárias:** o Portal não tem esse quadro. O painel mantém o cartão, com a mesma regra e sem os casos de motor.

### Corrigido
- **Barras dos gráficos:** em todas as áreas, param no tamanho final 1 segundo depois de a tela abrir. Antes, cada barra esperava a anterior: com 23 dias no mês, as últimas só paravam depois de 3 segundos, e um print tirado nesse intervalo mostrava barras menores que os números.
- **Índice de S.O.S de carretas, mês a mês:** começa em setembro/2026, quando o S.O.S passou a usar o Portal. O mês anterior, quase sem chamados, saía como 0,0% e parecia índice de verdade. O cartão e os outros meses não mudam.

### Conferido
- **Tempo das barras, no Edge, em todas as áreas:** 1,2 segundo depois de a tela aparecer, 149 das 338 barras ainda subiam, e a mais lenta parava em 3,9 segundos. Agora nenhuma passa de 1 segundo.
- **Barras e índice, sem mexer no resto:** comparadas quadro a quadro com a v1.15.0, com as planilhas de 23/12/2026, em monitor e notebook.
- **Tempo de aceite:** conferido com o código do Portal, com as planilhas de 28/12/2026. Casos, casos no SLA e média iguais em Oficina, Acidentes, Revisões e no geral da Frota. Em S.O.S e Periféricos, a conta também fecha: os casos mostrados mais os sem informação de carga dão o total do Portal. Em Semirreboques não há como comparar, porque o Portal não conta carretas. Nenhum outro número das duas abas mudou.

É preciso **Recalcular e Exportar**: os arquivos publicados antes seguem com a regra antiga. Os meses fechados não mudam.

---

## v1.15.0 — 23/12/2026

**Publicado por:** Paulo Araujo (pnepomuceno20).
**Feito com apoio do Claude Code (IA)**; regras definidas por Paulo Araujo em 18 e 23/12/2026.
A v1.9.0 segue reservada para os projetos salvos pelo n8n.

### Novo
- **Um envio só para as duas abas:** as planilhas entram uma vez, no gerenciador, e o Recalcular refaz Indicadores e Campanha com a mesma data. O painel reconhece cada planilha pelas colunas, e não pelo nome do arquivo. O 706, o Portal e a SLA podem vir em partes.
- **Conferência antes do Recalcular:** uma linha por planilha, com o período que ela cobre, o que falta enviar e o que parou antes das outras.
- **Exportar:** baixa o `dados.json` e o `campanha.json` juntos. Se o arquivo novo tiver menos informação que o que está no ar, avisa antes e mostra o que ficaria pior.
- **Fechar campanha:** em 31/12/2026, congela os números. As planilhas de janeiro mudam só os dois indicadores de notas, até 08/01/2027. Dá para reabrir.
- **Lista Fora da conta:** em cada indicador da campanha, os casos que não entraram e o motivo.

### Alterado na aba Campanha
- **Só dezembro:** contam apenas as O.S e os chamados que entraram a partir de 01/12/2026. A O.S de um chamado mais antigo sai junto com ele, para não virar diferença. O MTTR e a mediana deixam de ser dos últimos 30 dias e passam a ser dos casos abertos e entregues em dezembro.
- **Veículo não disponibilizado pela operação:** o caso entregue sem O.S por indisponibilidade pelo operacional sai do tempo de recepção, do MTTR, da mediana e dos internados. Vale a frase fixa que o Portal grava na entrega, lida da planilha de Movimentações. Se o chamado tem nº de O.S, ele conta.
- **Retorno de serviços:** conta só o mesmo problema, que é o Conjunto do 706. O ponto 0 passa a ser a primeira O.S do veículo com aquele problema. Desistência e Retirada de peça não contam.
- **Retirada de peça:** é saída de material e fica fora de toda a campanha, como o almoxarifado.
- **Motor em Concessionárias:** os casos na etapa Buscando fornecedor, que já não entravam nos internados, saem também da diferença entre O.S e chamados.
- **Nota entregue ao fiscal:** conta só a nota com STATUS NF LANÇADO na planilha do financeiro, como na aba Indicadores. Antes valia a entrega registrada na SLA, mesmo sem lançamento. A lista Faltam entregar separa as notas que já estão no fiscal e só faltam lançar.
- **O relatório SLA volta a ser aceito**, só para o tempo médio das notas na Campanha, porque a planilha de notas não traz a data da entrega. A área de Notas fiscais continua usando só a planilha de notas (v1.14.0). O painel guarda o que a conta usa, e não o arquivo, que traz nomes e e-mails.

### Alterado na aba Indicadores
- **Concessionárias:** os casos de motor (etapa Buscando fornecedor) saem dos veículos em manutenção, do tempo de aceite e do MTTR pelo portal. A tela diz quantos ficaram fora. No geral da frota eles continuam contando.
- **Reincidência de falhas:** passa a seguir a regra da tela Indicadores do Portal: só cavalos, pelo histórico de movimentações. Antes entravam também as carretas. Nos meses fechados, a tela avisa que o cálculo é o da regra antiga.
- **Notas fiscais:** os meses fechados antes da v1.14.0, que apareciam vazios, mostram os números da planilha de notas. No mês em andamento, recebidas e pendentes não são mais comparadas com o mês anterior, que já teve tempo de receber tudo. Nota repetida na planilha conta uma vez, como na Campanha, e a tela diz quantas ficaram fora.
- **Visão geral da frota:** mostra o cargo do gestor, nas duas abas.

### Corrigido
- **Horário do Portal:** o arquivo vem em UTC e o painel lia como Brasília. Chamado aberto depois das 21h caía no dia seguinte. As Movimentações podem vir em UTC ou no horário de Brasília: o painel descobre qual é pela abertura dos casos.
- **Chamado repetido** em dois arquivos do Portal contava duas vezes.
- **S.O.S de carretas e sinistralidade:** a barra do mês ia até um dia diferente do cartão.
- **Retirada de peça na Oficina:** deveria ficar fora e estava entrando, porque o 706 atual traz o nome do conjunto sem o código 77. Muda o tempo de reparo e o número de atendimentos sem mecânico.
- **706 com a mesma O.S em várias linhas:** a campanha contava a O.S mais de uma vez. O modelo com as colunas fora do lugar agora é recusado, com a explicação.
- **Gráficos:** valores que se sobrepunham nos gráficos por dia e por mês de Custos; em Caixinha por mês, o valor de cima agora é o da projeção, e o pago aparece dentro da coluna; percentual que saía cortado dentro da barra; legenda do gráfico de notas; filete de "ainda não recebidas" em dia sem pendência; nomes cortados.
- **Monitor:** as listas paravam no meio do quadro e deixavam a parte de baixo vazia. Em Agendamentos por tipo, a mesma situação tinha cores diferentes. A engrenagem cobria o fim do rodapé.

### Conferido
- **Contas:** as regras novas da campanha, a reincidência e os números das outras áreas batem com uma conta feita à parte, em outra linguagem, a partir das planilhas originais. Com as mesmas planilhas, a v1.14.0 e a v1.15.0 só diferem no que está descrito acima. As regras de notas fiscais foram conferidas também com as planilhas de 23/12/2026.
- **No Edge, com as planilhas reais de 18/12/2026:** envio de todas de uma vez, Recalcular, exportação com senha, aviso do Exportar, fechamento da campanha com data simulada, e abertura por quem já tinha arquivos da v1.14.0 no navegador. Notebook e monitor, temas claro e escuro.
- **Simulado:** a observação das Movimentações, porque a cópia guardada tem essa coluna vazia. Com o arquivo real, a regra foi conferida em 18/12.
- **Não conferido:** celular, porque o painel é usado em monitor.

### Depois de publicar
- O `dados.json` e o `campanha.json` publicados com esta versão já usam as regras novas.
- No primeiro Recalcular em cada computador, o painel lê de novo os arquivos que já estavam no gerenciador e apaga a SLA original.

---

## v1.14.0 — 22/12/2026

**Publicado por:** Lucas Alves (LucasMaroni).
**Feito com apoio do Claude Code (IA)**; regras definidas por Lucas Alves.

### Regras (definidas em 22/12/2026)
- **Notas fiscais usam só a planilha Notas Fiscais Emitidas** (aba MARONI + TKS). **Recebidas pelo Fiscal = STATUS NF "LANÇADO"**: na planilha, LANÇADO quer dizer RECEBIDO PELO FISCAL. Pendentes = "NÃO LANÇADO".
- O relatório SLA sai do painel (nem base, nem subpasta no gerenciador). O 141 continua fora desta área.

### Mudou
- "Entregues ao Fiscal" virou **Recebidas pelo Fiscal** nos cartões, no gráfico por dia, na dica e no medidor.
- O gerenciador volta a aceitar só planilhas do Excel (.xls, .xlsx, .xlsm).
- Cálculo guardado antes desta versão: a área mostra os totais de emitidas e pede o Recalcular nas recebidas, em vez de mostrar números do relatório SLA com o nome novo.

### Conferido
- Novembro: 2.542 emitidas, 2.373 recebidas (169 pendentes). Dezembro (até 19/12): 1.451 emitidas, 498 recebidas (34,3%), 953 pendentes. Iguais à contagem da coluna STATUS NF da planilha.

### Pendente
- Recalcular, exportar e publicar o `dados.json` para o painel publicado mostrar as recebidas pela planilha.
- Um relatório SLA guardado no gerenciador passa a aparecer em "Outros" como não reconhecido: apagar (ele traz nomes e e-mails de pessoas).

---

## v1.13.6 — 22/12/2026

**Publicado por:** Lucas Alves (LucasMaroni).
**Feito com apoio do Claude Code (IA)**.

### Corrigido
- O nome da gestora de Notas fiscais saiu do código: vem só do campo `config` do `dados.json` criptografado, como o das outras áreas (regra do README). Publicado junto com o `dados.json` de 22/12, que já leva o nome na configuração.

---

## v1.13.5 — 22/12/2026

**Publicado por:** Lucas Alves (LucasMaroni).
**Feito com apoio do Claude Code (IA)**; layout definido por Lucas Alves.

### Mudou
- Na dica do gráfico de notas por dia, **Entregues ao Fiscal** e **Notas pendentes** mostram também o percentual sobre as notas emitidas no dia.

---

## v1.13.4 — 22/12/2026

**Publicado por:** Lucas Alves (LucasMaroni).
**Feito com apoio do Claude Code (IA)**; layout definido por Lucas Alves.

### Mudou
- Saiu a nota de rodapé do medidor de entregues ao Fiscal.

---

## v1.13.3 — 22/12/2026

**Publicado por:** Lucas Alves (LucasMaroni).
**Feito com apoio do Claude Code (IA)**; layout definido por Lucas Alves.

### Mudou
- Saíram os quadros **Notas fora da regra de prazo por mês** e **Emitentes com mais notas fora da regra**. O cartão **Fora da regra de prazo** continua. A área fica com uma linha: o gráfico de notas por dia e o medidor de entregues ao Fiscal.

---

## v1.13.2 — 22/12/2026

**Publicado por:** Lucas Alves (LucasMaroni).
**Feito com apoio do Claude Code (IA)**; layout definido por Lucas Alves.

### Mudou
- A rosca **Notas emitidas × entregues ao Fiscal** virou o mesmo medidor da aderência ao prazo do Portal de Disponibilidade: anel verde com degradê e brilho, ponta luminosa com pulso, miolo com profundidade, número que sobe em contagem e o reflexo branco que dá a volta no anel (uma volta e uma pausa curta). Ao lado, as duas situações (entregues ao Fiscal / ainda não entregues) com ícone, %, barra e quantidade.

---

## v1.13.1 — 22/12/2026

**Publicado por:** Lucas Alves (LucasMaroni).
**Feito com apoio do Claude Code (IA)**; layout definido por Lucas Alves.

### Mudou
- O gráfico de notas por dia volta a ocupar 2/3 da largura. Ao lado, novo gráfico de rosca **Notas emitidas × entregues ao Fiscal**, com o percentual entregue no centro e um brilho que dá uma volta na rosca a cada 1 segundo (desligado quando o sistema pede menos animação).
- Os quadros da regra de prazo seguem na segunda linha.

---

## v1.13.0 — 22/12/2026

**Publicado por:** Lucas Alves (LucasMaroni).
**Feito com apoio do Claude Code (IA)**; regras definidas por Lucas Alves.

### Regras (definidas em 22/12/2026)
- **Regra de prazo de pagamento** (comunicado de datas de pagamento): nota emitida de 01 a 12 é paga no dia 12 do mês seguinte, de 13 a 25 no dia 28 do mês seguinte, e de 26 a 31 é recusada. Vale o dia da emissão. **Fora da regra de prazo = nota emitida de 26 a 31.**

### Novo
- Cartão **Fora da regra de prazo**: notas emitidas de 26 a 31 no período, a % das emitidas e quantas seguiram ao Fiscal mesmo assim (estão no relatório SLA). Em período que ainda não tem emissões de 26 a 31, o cartão fica sem número em vez de mostrar um zero enganoso.
- Quadro **Notas fora da regra de prazo por mês** (até 6 meses, até o mês do painel). O mês que ainda não chegou ao dia 26 aparece como "—".
- Quadro **Emitentes com mais notas fora da regra** (os 10 maiores nesses meses; filiais do mesmo fornecedor somam juntas).

### Mudou
- Saiu o quadro com a lista de notas pendentes. O gráfico de notas por dia ocupa agora a largura toda.

---

## v1.12.1 — 22/12/2026

**Publicado por:** Lucas Alves (LucasMaroni).
**Feito com apoio do Claude Code (IA)**; regras definidas por Lucas Alves.

### Regras (definidas em 22/12/2026)
- **A TKS volta para as notas fiscais.** As entregas ao Fiscal das notas da TKS também estão no relatório SLA, então emitidas e entregues contam Transmaroni e TKS (toda a aba MARONI + TKS).
- **O mês das notas vai até a última emissão da planilha**, mesmo quando o 706 do gerenciador para antes. Assim o total de emitidas do mês bate com a planilha. O cartão mostra o período das notas, e a comparação é com o mesmo trecho do mês anterior, sem passar do fim dele.

### Conferido
- Total de emitidas igual à planilha: dezembro (até 19/12) e novembro. Na planilha, a coluna DATA EMISSÃO mistura datas e texto: as duas formas foram conferidas contra o mês da chave de acesso (todas batem).

---

## v1.12.0 — 22/12/2026

**Publicado por:** Lucas Alves (LucasMaroni).
**Feito com apoio do Claude Code (IA)**; regras definidas por Lucas Alves.

### Novo
- **Relatório SLA (entregas ao Fiscal)**, o CSV exportado do sistema de entregas (`sla-AAAA-MM-DD.csv`), enviado no gerenciador em *Notas Fiscais › Entregas ao Fiscal*. O gerenciador passa a aceitar `.csv`. Pode haver vários arquivos: o sistema exporta no máximo 2.000 linhas por vez, e o painel junta todos (a mesma nota em dois arquivos conta uma vez).

### Regras (definidas em 22/12/2026)
- **O indicador de notas fiscais passa a ser emitidas × entregues ao Fiscal.** A equipe não lança mais as notas, então o 141 sai desta área. Ele continua valendo para o custo das O.S.
- **Entregue** é a nota emitida (QIVE) que está no relatório SLA com o mesmo nº e o mesmo CNPJ do emitente, em qualquer etapa: tudo o que está no relatório já foi entregue ao Fiscal. No teste, nº + CNPJ e a chave de acesso casaram as mesmas notas. A chave não é usada porque falta nas notas sem chave (serviços).
- Continua só Transmaroni (todas as filiais), pela data de emissão.

### Alterado
- **Notas fiscais:** os cartões passam a ser Notas emitidas, Entregues ao Fiscal e Pendentes. O gráfico por dia vira "Notas emitidas e entregues ao Fiscal por dia", com o verde para as entregues. A dica mostra emitidas, entregues e pendentes, e a lista vira "Notas pendentes". Sem o relatório SLA, a área mostra só as emitidas e pede o arquivo.
- **Cálculo:** saíram os indicadores de notas lançadas no 141 (produtos, serviços, sem OS). Saiu também o aviso que barrava o Recalcular com um 141 antigo.
- Do relatório SLA o painel guarda só nº, CNPJ e etapa. Gestor e Responsável não são lidos.

### Conferido
- Ponta a ponta com a planilha da QIVE e o relatório SLA reais, lidos como no Recalcular. O mesmo relatório enviado duas vezes não muda os números. Com o leitor padrão, o CSV trocava dia e mês, por isso ele é lido como texto.
- Desenho no Edge com e sem o relatório SLA.

### Pendente
- O relatório exportado tem exatamente 2.000 linhas, o que parece ser o limite do sistema. As notas de novembro quase não aparecem nele, então "pendentes" pode estar inflado até chegar a exportação completa.

---

## v1.11.1 — 22/12/2026

**Publicado por:** Lucas Alves (LucasMaroni).
**Feito com apoio do Claude Code (IA)**; layout definido por Lucas Alves.

### Regras (definidas em 22/12/2026)
- **Notas fiscais só da Transmaroni.** As notas emitidas para a TKS saem da análise: elas são lançadas no SAP Business One, não no 141. Esse relatório pode entrar depois. 
- **Todas as filiais da Transmaroni entram na conta**, mesmo as que não aparecem no 141 enviado (substitui a regra da v1.11.0 de comparar só os destinatários presentes no 141). Assim o total de emitidas bate com a planilha. Enquanto o 141 trouxer só parte das filiais, as notas das outras aparecem como não lançadas. O 141 de todas as filiais pode vir num arquivo só ou num arquivo por filial: o gerenciador junta os 141.

### Alterado
- **Notas fiscais:** saiu a nota embaixo do gráfico por dia, que explicava as colunas e listava as notas fora da comparação.
- **Notas fiscais:** os quadros "Notas emitidas por dia" e "Notas lançadas por dia" viraram um só, "Notas emitidas e lançadas por dia", com uma coluna por dia de emissão: a altura é o total de notas emitidas (QIVE, número em cima) e a parte verde, no verde da Caixinha, são as que já estão no 141 (número dentro); o azul é o que falta lançar. As lançadas passam a contar só as notas da QIVE, na mesma base dos cartões; o total do 141 por dia, de todos os tipos, saiu da área. O quadro ocupa duas das três colunas, e a lista de não lançadas fica ao lado.
- **Colunas:** uma parte da coluna pode mostrar o próprio número dentro, quando cabe.
- **Notas fiscais:** a dica de cada dia do gráfico ficou maior e mais objetiva, no mesmo container: a data e três linhas, Notas emitidas, Notas lançadas e Notas pendentes, cada uma com a cor e o número alinhado à direita.

### Conferido
- Desenho no Edge com o CSS e as funções do painel e os dados reais de novembro, em 1900 px e 800 px de largura (no estreito, um quadro embaixo do outro).

---

## v1.11.0 — 21/12/2026

**Publicado por:** Lucas Alves (LucasMaroni).
**Feito com apoio do Claude Code (IA)**; regras definidas por Lucas Alves.

### Novo
- **Notas fiscais emitidas × lançadas:** as emitidas vêm da planilha **Notas Fiscais Emitidas** (QIVE, aba MARONI + TKS), enviada no gerenciador em *Notas Fiscais › Emissão de Notas Fiscais*; as lançadas, do 141. A área mostra emitidas, lançadas no 141 e não lançadas, as emitidas por dia e a lista das não lançadas.

### Regras (definidas em 21/12/2026)
- **Lançada** é a nota que está no 141 com o mesmo nº e o mesmo CNPJ do emitente. O STATUS NF da planilha não entra. O nº sozinho repete entre fornecedores e o nome muda de grafia: no teste, nº + nome ou dia de emissão deu 3 pares falsos, e nº + CNPJ nenhum.
- **Só entram os destinatários que aparecem no 141.** O 141 sai por filial, e a aba traz também a TKS e as outras filiais da Transmaroni. Essas notas aparecem contadas na nota do gráfico e não entram como não lançadas.

### Alterado
- **Notas fiscais:** saíram o cartão "Sem OS" e o quadro "Notas de manutenção sem OS", e a gestora aparece com o nome completo.
- **O 141 passa a ler também a coluna CNPJ FORNECEDOR.** Não é preciso reenviar: o gerenciador guarda a planilha inteira e lê de novo a cada Recalcular.

### Corrigido
- Na primeira publicação desta versão, a área ficava vazia por três motivos: o `?v=` do `painel-calculo.js` não mudou e o navegador continuou com o cálculo antigo; a tela procurava as notas emitidas um nível abaixo de onde o cálculo as grava; e o cruzamento usava o FORNECEDOR com o código na frente, que nunca casava. O console agora mostra a versão carregada (`[PCM] HTML v… · calculo v…`).
- Um Recalcular feito com a versão intermediária dessa publicação ficava guardado no navegador e travava a área de Notas fiscais. Agora a área abre e pede um novo Recalcular.

### Conferido
- **Cálculo, fora do navegador,** com o mesmo leitor e arquivos reais (706 de outubro e novembro, 141 com os lançamentos de 01 a 14/11 e a planilha da QIVE): a área sai preenchida, e nenhuma nota da TKS ou das outras filiais está no 141.
- **Não testado:** a tela no endereço do GitHub Pages, com a senha real.

Os dados publicados não mudaram: a área aparece para todos depois do Recalcular com a planilha da QIVE e da publicação do `dados.json` exportado.

### Pendente
- **Nome no código:** o nome completo da gestora de Notas fiscais está no `index.html` (`usaConfig`), contra a regra da configuração protegida. O próximo **Exportar** leva o nome para o `config`; depois dele, tirar a linha do código.
- **TKS e outras filiais:** entram na comparação quando houver uma base com o lançamento delas.
- **Ainda sem fonte:** notas de serviço (NFS-e), prazo de pagamento (dias 12 e 28), estratificação dos atrasos e quadro de colaboradores.

---

## v1.10.0 — 18/12/2026

**Publicado por:** Paulo Araujo (pnepomuceno20).
**Feito com apoio do Claude Code (IA)**; regras e visual definidos por Paulo Araujo.
A v1.9.0 está reservada para os projetos salvos pelo n8n, em preparação.

### Novo
- **Aba Campanha:** as metas da Campanha de Manutenção de dezembro de 2026, com a mesma senha do painel. São 29 indicadores em 7 departamentos e o % do gestor, no mesmo padrão do quadro da planilha.
- **Cada número abre:** a conta, a regra em palavras e a lista de O.S, chamados, veículos ou notas por trás dele, com filtro, busca e o que fazer em cada caso.
- **Atualizar planilhas:** a aba reconhece as cinco planilhas pelos nomes das colunas, calcula no navegador e exporta o `campanha.json` com a senha do painel. Avisa quando uma planilha não cobre o período ou parece cortada, e marca com ⚠ os números parciais.

### Regras diferentes da planilha (definidas em 18/12/2026)
- **Retorno de serviços:** o ponto 0 é a primeira O.S do veículo no setor, dentro do mês. Conta cada O.S seguinte, de qualquer setor de manutenção, aberta de 24 horas a 30 dias depois do encerramento dela. O.S abertas a menos de 24 horas uma da outra são a mesma visita e contam uma vez. Carretas conta só carretas; Oficina conta cavalos e carretas. Na planilha, as duas colunas tinham a mesma fórmula.
- **Carreta ou cavalo pela marca,** porque o tipo de veículo do 706 vem errado.
- **Fora da conta:** a placa de uso interno e as O.S do setor Sinistro.
- **Notas fiscais:** só a aba MARONI + TKS da planilha do financeiro.

### Alterado
- **Exportar com senha nova:** o `campanha.json` publicado sai junto com os meses.
- **Trava de publicação:** bloqueia também o `campanha.json` sem senha, e os arquivos da aba entram na lista.
- **Cabeçalho:** botões Indicadores e Campanha. Em janela estreita ele ocupa mais uma linha; no celular, o filtro de mês deixa de ficar cortado.

Os dados publicados e as outras áreas do painel não mudaram.

### Conferido
- **Contas, com as planilhas de 18/12/2026:** os 28 valores em que a regra não mudou são iguais aos da planilha, no corte de 15/12. Retorno, O.S abertas e TMM, que mudaram, são iguais a uma conta feita à parte nos cortes de 15/12 e 17/12, inclusive a lista de O.S do retorno.
- **Painel atual:** 9 áreas em 7 tamanhos de tela, comparadas com a v1.8.2, com dados de teste. Textos e números iguais em todas; a partir de 1280 px de largura, as telas são idênticas.
- **Na aba, no Edge:** planilha errada, colunas fora de ordem, SLA em partes, troca da data de corte, números no limite da meta, teclado, tema escuro e celular.
- **Senha:** outra pessoa abre a campanha só com a senha; com a senha trocada, o `campanha.json` exportado junto abre com os mesmos números.
- **Trava:** `campanha.json` sem senha, vazio ou com campo aberto, planilha e cópia do código, todos bloqueados.
- Sem o `campanha.json` ou sem os arquivos da aba, o painel abre normalmente.
- **Não testado:** a aba no endereço do GitHub Pages, com a senha real.

### Pendente
- **Saúde de frota (rastreadores):** falta o relatório do sistema de rastreamento. Fica em "Aguardando" e não entra no % do gestor.

---

## v1.8.2 — 16/12/2026

**Publicado por:** Paulo Araujo (pnepomuceno20).
**Feito com apoio do Claude Code (IA)**; mudanças pedidas e aprovadas por Paulo Araujo antes da publicação.

### Corrigido
- **Thermo King zerado em Revisões:** a aba THERMO KING passou a trazer a placa na coluna CARRETA, e o painel só aceitava PLACA. Agora aceita as duas.
- Aba da planilha de revisões preenchida e sem a coluna da placa: o Recalcular avisa, em vez de mostrar zero.

### Alterado
- **Tempos sem arredondar a hora,** no padrão do portal: "16h 58min" no lugar de "17,0 h", e "2d 18h 58min" no lugar de "2,8 dias". Vale para o MTTR, a mediana, o tempo por semana e o tempo de aceite. O cálculo não mudou, só a forma de mostrar.

---

## v1.8.1 — 15/12/2026

**Publicado por:** Paulo Araujo (pnepomuceno20).
**Feito com apoio do Claude Code (IA)**; correção aprovada por Paulo Araujo antes da publicação.

### Corrigido
- **Revisões em janela baixa:** os quadros de pendências e de agendamentos caíam por cima de "Projetos do PCM". Agora a parte de cima cresce até caber tudo. O erro já existia na v1.7.0 e não afetava os números.
- **Oficina interna em janela baixa:** o gráfico de atendimentos passava um pouco da borda do quadro.

Os dados publicados não mudaram.

### Conferido
- Sem sobreposição em nenhuma área, com os dados de dezembro, em seis tamanhos de tela (do celular ao monitor grande).
- Comparação das telas antes e depois em quatro tamanhos: só Revisões mudou, em 1366 x 768 (6 pontos mais alta).

---

## v1.8.0 — 15/12/2026

**Publicado por:** Paulo Araujo (pnepomuceno20).
**Feito com apoio do Claude Code (IA)**; mudanças revisadas e aprovadas por Paulo Araujo antes da publicação.

### Novo
- **Projetos do PCM no gerenciador:** botão **Projetos** para mudar status, prazo e texto, adicionar e excluir, sem mexer no código. Vale para todos depois de exportar e publicar.
- **Reaberturas por usuário com o nome** de quem solicitou, no lugar de "Usuário 1, 2, 3...". O nome completo aparece ao passar o mouse. Decisão de Paulo Araujo em 15/12/2026: os dados são publicados só com senha, e o login com a conta Microsoft fica como plano B.

### Alterado
- **Código sem nomes, placas nem projetos.** Os nomes dos gestores, os aprovadores da Caixinha, a marca das placas fora da 706 e os projetos do PCM saíram do `index.html` e do `painel-calculo.js` e passaram para o campo `config` do `dados.json`, que é criptografado. Para quem tem a senha, os nomes continuam nas telas.
- **Endereço das áreas** pelo assunto (`#custos`, `#oficina`, `#sos`...). Os links salvos continuam abrindo.
- O painel busca os dados sempre na versão publicada, sem usar cópia guardada pelo navegador. Com dados de uma versão anterior, avisa em vez de abrir a tela quebrada.
- Nos textos do gerenciador e nas mensagens de erro, a área aparece no lugar do nome.
- O gerenciador de arquivos abre direto: os dados já são protegidos pela senha do painel.
- **Leitor de planilhas** atualizado do SheetJS 0.18.5 para o 0.20.3 (arquivo oficial) e carregado só no Recalcular.

### Corrigido
- **Periféricos, meses fechados de janeiro a setembro:** os meses seguintes ao escolhido apareciam como de 2025. Agora o gráfico vai de janeiro a outubro de 2026, e janeiro não é mais comparado com outubro.
- **Revisões, meses fechados:** mostravam as pendências de 04/12 em todos os meses. Agora elas aparecem só no mês corrente.
- **Câmeras, meses fechados:** mostravam em todos os meses uma relação sem o mês no nome do arquivo. Agora novembro mostra a relação de novembro, e os meses anteriores avisam que não há relação.
- **OS em aberto da Frota, meses fechados:** mostrava em todos os meses a lista do Power BI de 04/12. Agora aparece só no mês corrente.
- **Setas do teclado** depois de Recalcular: pulavam duas áreas de uma vez.
- **Aviso no topo da tela** em janeiro a junho de 2026 e no filtro Ano, nas áreas em que o custo ou o tempo de reparo não serve para comparar.
- README: com a senha em branco, o Exportar também gera os meses anteriores que o 706 enviado tiver.

### Segurança
- A página só carrega arquivos e só se comunica com o próprio site.
- Texto de planilha e nome de arquivo nunca são lidos como código.
- **Trava de publicação** contra dado sem senha, planilha, PDF, `.env` e qualquer arquivo fora da lista: no computador (antes do commit), no GitHub (a cada envio) e no painel (ver README).

### Dados
- Nos arquivos dos meses fechados mudam só quatro campos: o ano dos meses de Periféricos, a relação de câmeras, as pendências de revisão e as O.S em aberto do Power BI. **Os outros indicadores não foram recalculados.** A versão anterior continua no histórico do git.
- Os 12 arquivos foram exportados de novo junto com o código: os dados da v1.7.0 não têm o campo `config`.

### Conferido
- Telas da v1.7.0 e desta versão comparadas nos 12 meses (205 e 184; as 21 a menos são os botões de alternar quadros que saíram de Revisões e Periféricos em meses fechados). Só mudou o que está em "Corrigido". Os filtros Ano e Personalizável têm os mesmos números. A comparação foi feita antes dos projetos, dos nomes e do ajuste em "OS em aberto", testados à parte.
- Cálculo de setembro a dezembro idêntico ao da v1.7.0, com o leitor antigo e com o novo, usando o 706, a lista de reabertura e o log do portal.
- Periféricos, câmeras e Revisões em mês fechado conferidos com planilhas fictícias.
- Trava: 10 tentativas de publicar dado sem senha ou arquivo fora da lista, todas bloqueadas.
- Tela de projetos: salvar, recarregar, exportar com senha e abrir como outra pessoa, no Edge, no computador e no celular.
- Nomes na reabertura: mesmos números da v1.7.0, com 34 usuários.
- Exportar com senha, abrir, Recalcular e exportar de novo, no Edge.
- **Não testado:** atualização semanal com todas as bases; a ação do GitHub, que só roda depois de publicada.

---

## v1.7.0 — 15/12/2026

**Publicado por:** Paulo Araujo (pnepomuceno20).
**Feito com apoio do Claude Code (IA)**; mudanças revisadas e aprovadas por Paulo Araujo antes da publicação.

### Novo
- **Reabertura de O.S, no fim da tela do Tiago.** Acumulado desde 02/09/2026, igual em qualquer mês ou período do filtro: % de reabertura, reaberturas, O.S distintas, O.S abertas, e os quadros por mês, motivo, setor, setor x motivo e usuário.
  - **Número oficial: a lista de solicitações de reabertura.** O 706 entra só com as O.S abertas e o %.
  - Solicitação reprovada fica fora; a mesma O.S reaberta 3 vezes conta 3; o mês é o da solicitação; % = O.S distintas reabertas ÷ O.S abertas.
  - **Sem nomes:** aparece "Usuário 1, 2, 3...", por ordem de quantidade (o número de uma pessoa pode mudar entre atualizações). Os usuários não são cruzados com o setor, porque alguns só aparecem em um.
  - **Setembro a novembro de 2026:** as O.S abertas entraram uma única vez (706 de 15/12/2026) e nenhum 706 novo as altera. O conteúdo dos meses fechados não mudou (os arquivos só passaram a ser criptografados). As reaberturas vêm sempre da lista inteira: correção na lista muda o mês corrigido.
  - Sem a lista no Recalcular, o quadro publicado continua como estava.
- **Dados protegidos por senha.** O Exportar gera os arquivos criptografados (AES-256-GCM, chave por PBKDF2-SHA256 com 600 mil voltas) e o painel pede a senha ao abrir; ela vale até fechar a aba. Arquivos antigos, sem senha, continuam abrindo.
  - Nas telas de entrar e de exportar: opção **Mostrar senha**, espaços no começo e no fim ignorados e campo que o navegador não preenche nem troca por uma senha sugerida.
  - Primeira exportação ou troca de senha: saem todos os meses, para publicar juntos. Depois, só o mês corrente.
  - **Solução provisória, até o login com a conta Microsoft.** A senha é a mesma para todos, não há registro de quem entrou, e as cópias antigas continuam abrindo com a senha antiga.

### Alterado
- **Gerenciador:** o arquivo novo de reabertura substitui o anterior, nas duas telas de envio, e a mensagem de envio passa a aparecer.
- **Exportar:** na virada do mês, o mês que estava no ar sai junto como `dados-AAAA-MM.json`. Com um mês fechado aberto na tela, o Exportar avisa e não gera o arquivo.

### Correção de informação
- O texto da v1.6.0 diz que o navegador guarda só as colunas da conta da planilha de movimentações. Não é assim: o **arquivo enviado fica inteiro no navegador de quem atualiza**, até ser apagado no gerenciador; o corte de colunas acontece na hora do cálculo. Vale também para a lista de reabertura, que tem nomes. Nada disso vai para o `dados.json`.

---

## v1.6.0 — 11/12/2026

**Publicado por:** Paulo Araujo (pnepomuceno20).
**Feito com apoio do Claude Code (IA)**; mudanças revisadas e aprovadas por Paulo Araujo antes da publicação.

### Novo
- **MTTR pelo portal igual ao do portal** (Ruberval ⇄, José Marcos ⇄, Flávio e Mirella). Ele passa a sair do **log de movimentações do portal**, a lista "[Work - Ativos] Movimentacoes" do SharePoint (site MaroniDigital).
  - **Como baixar:** a planilha `Movimentacoes-Portal.xlsx` tem uma consulta do Power Query que lê a lista inteira, página por página. A cada atualização: abrir a planilha, Dados → Atualizar Tudo, salvar e enviar no gerenciador (pasta "Portal de Disponibilidade", base "Movimentações do Portal").
  - **A conta é a do quadro de Indicadores do portal** (WORK_CDF v2.17.0, `src/regras.js`):
    - os casos são montados a partir do log;
    - ficam de fora manobra, sinistro positivo, cancelados e excluídos;
    - só cavalos, pelo tipo de veículo do Excel do Histórico;
    - o relógio para na **entrega** à Operação (vale a última entrega) e os entregues ainda não validados entram;
    - por departamento, conta o tempo em que o time esteve com o caso; no José Marcos (geral), da abertura do caso até a entrega.
  - **Conferido com o portal:** com o log de 11/12/2026, Periféricos nos últimos 15 dias deu 5h37, mediana 1h23, 91 casos. O quadro do portal mostrava 5h37, 1h24, 91 casos. Em 30 dias: 10h20, 2h54, 194 casos (portal: 10h21, 2h55, 194). A diferença de 1 minuto vem do arredondamento dos segundos na planilha.
  - **O número do cartão não é o mesmo do quadro do portal:** o painel mostra a semana e o mês do filtro, e o portal mostra os últimos 15 e 30 dias. A regra é a mesma; muda só o período, que conta pela data da entrega.
  - **Os cartões dizem "casos entregues · até a entrega".** Sem a planilha de movimentações, o painel volta sozinho para o Excel do Histórico, e aí o cartão diz "casos encerrados · até a validação da Operação".
  - **Proteção de dados:** da planilha, o painel guarda no navegador só as colunas da conta. Da Observacao, que é texto livre e pode ter nomes ou telefones, fica só a marca de "exclusão no histórico". Autor e os outros campos com nome de pessoa nem entram na consulta. No `dados.json` publicado só entram os totais.
- **Data por área:** cada grupo é atualizado no dia da sua reunião, então o mesmo `dados.json` pode ter áreas com datas diferentes. O arquivo passa a ter `ate_area` (data de cada área) e o painel usa a data da área aberta:
  - no rodapé ("Dados de …");
  - nos textos do Caixinha do Tiago ("pago até", que entra na projeção do mês);
  - no Personalizável (só deixa escolher até o último dia com dado da área);
  - no "mês em andamento, até …" da sinistralidade do Wesley.
  Sem `ate_area` (arquivos antigos e meses fechados), vale a data geral do arquivo, como antes.

### Alterado
- **Tiago passa a ser do grupo de quarta** (antes "terça" na lista de áreas; a reunião mudou de dia). O campo ainda não aparece na tela.
- **MTTR pelo Excel do Histórico (usado quando falta a planilha de movimentações) mais perto do portal:**
  - só cavalos (antes também entravam os semirreboques);
  - José Marcos (geral) da abertura do caso, com todos os casos, inclusive os sem departamento;
  - o texto do cartão diz "até a validação da Operação", que é onde esse relógio para. Antes dizia "entrega".
  - Se o Excel do Histórico passar a trazer a coluna `EntregueEm`, esse cálculo também passa a parar na entrega (testado com uma coluna simulada).
  - Tempo negativo (dado inválido) fica de fora; tempo zero continua contando.

### Dados publicados
- `dados.json` montado por área:
  - **sexta, atualizado até 10/12/2026** (cálculo de 11/12/2026 09:57): José Marcos, Dilton, Flávio, Wesley e Mirella, com a parte do portal de cada um (aceite, MTTR, reincidência, "deveriam estar fechadas", sinistralidade). O Wesley passa a ter o km rodado (entrou o Relatório de Abastecimentos).
  - **quarta e Amanda, sem mudança, até 08/12/2026** (cálculo de 09/12/2026 13:54): Tiago, Carlão, Ruberval, Carlos e Amanda. O cálculo de 11/12 foi feito sem o 141 e sem o Caixinha, e por isso não foi usado nessas áreas.
  - Cada área foi conferida contra a sua fonte: idêntica, campo a campo.
  - **Exceção: o MTTR pelo portal das 4 áreas foi recalculado com o log** (planilha de movimentações de 11/12/2026, com o Excel do Histórico de 11/12/2026 12:38 para saber quem é cavalo). Cada área foi cortada na data dela: Ruberval até 08/12, as outras até 10/12.

    | Área | Regra anterior (até a validação) | v1.6.0 (até a entrega) | vs mesmo período de novembro |
    |---|---|---|---|
    | Mirella (01 a 10/12) | 27,8 h · mediana 17,0 h · 69 casos | 4,7 h · mediana 1,5 h · 53 casos | −61,1% |
    | Ruberval (01 a 08/12) | 32,5 h · mediana 23,0 h · 44 casos | 14,7 h · mediana 10,3 h · 38 casos | −48,7% |
    | Flávio (01 a 10/12) | 165,8 h · mediana 96,0 h · 58 casos | 118,7 h · mediana 51,3 h · 70 casos | −4,6% |
    | José Marcos geral (01 a 10/12) | 72,6 h · mediana 24,0 h · 657 casos | 39,7 h · mediana 5,6 h · 530 casos | +11,5% |

- Janeiro a novembro (`dados-2026-01` a `11`) não mudaram e continuam com o MTTR pela regra antiga. Quem abrir um desses meses vê o número da regra antiga. A comparação "vs mesmo período de novembro" do cartão de dezembro já sai do log, com a regra nova.
- A tela da Amanda continua como está; o indicador passa a valer em 23/12/2026.

### Testado antes de publicar
- No Edge (Playwright), as 10 áreas abrem sem erro de JavaScript:
  - rodapé com 08/12 nas áreas de quarta e na Amanda, e 10/12 nas de sexta;
  - Caixinha do Tiago "pago até 08/12";
  - Personalizável do Tiago até 08/12;
  - a versão nova também abre o `dados.json` antigo (sem `ate_area`) como a v1.5.1.
- Os cartões de MTTR pelo portal mostram os números da tabela acima, com "casos entregues" e "até a entrega". No José Marcos: "abertura do caso → entrega".
- O cálculo do painel, rodado fora do navegador com as duas planilhas, reproduz o quadro do portal (5h37 · 91 casos em 15 dias). Sem a planilha de movimentações, volta ao Excel do Histórico (Mirella 28,0 h, "até a validação"). Da Observacao não fica nenhum texto guardado.
- **Não testado no navegador:** o envio da planilha de movimentações pelo gerenciador, seguido de Recalcular, porque o teste não tem as 706. Conferir na próxima atualização.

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

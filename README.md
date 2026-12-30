# Painel de PCM — Indicadores dos líderes

Painel publicado no GitHub Pages: https://lucasmaroni.github.io/painel-pcm/

Os indicadores são calculados no portal (CDF) a partir das planilhas da pasta
"Controle de Disponibilidade/Painel PCM/Arquivos Painel" do SharePoint. Este repositório só publica o resultado.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | O painel (telas, filtros e gráficos). |
| `painel-calculo.js` | As regras de cálculo (as mesmas do portal). Usado no modo desenvolvedor. |
| `arquivos.js` | O que é cada planilha, a conferência antes do **Recalcular** e a comparação do **Exportar**. |
| `xlsx-bundle.js` | Leitor de planilhas, carregado só no envio dos arquivos. |
| `.githooks/pre-commit` | Trava que impede publicar dado sem senha ou arquivo fora da lista. |
| `dados.json` | Dados do **mês corrente**. É o que o painel abre por padrão. |
| `dados-AAAA-MM.json` | Dados de um **mês fechado** (ex.: `dados-2026-11.json` = novembro de 2026). |
| `campanha.js` e `campanha-calculo.js` | A aba **Campanha**: a tela e as regras de cálculo. |
| `campanha.json` | Resultado da campanha, criptografado com a mesma senha. |
| `logo-grupo-maroni.jpg` | Logo do quadro da aba Campanha. |

> **Não apague o `dados.json`.** Sem ele o painel não tem o que mostrar e abre pedindo as planilhas.

## Senha dos dados (desde a v1.7.0)

O **Exportar** pede uma senha e gera os arquivos criptografados; quem abre o painel digita a mesma senha.

- **Primeira vez ou senha nova:** saem todos os meses e o `campanha.json`. Publicar todos juntos, senão os arquivos ficam com senhas diferentes.
- **Atualização normal:** deixar a senha em branco mantém a atual. Saem o `dados.json` e o `campanha.json` e, se o 706 enviado tiver meses anteriores, também os `dados-AAAA-MM.json` recalculados. **Para não mudar um mês fechado, publicar só o `dados.json` e o `campanha.json`.**
- **A senha não fica no repositório.** Guardar em lugar seguro e nunca escrever em commit, issue ou arquivo do projeto. Sem ela, os arquivos não abrem.
- **Há nomes de pessoas nos dados** (gestores, solicitantes e mecânicos). A senha é a mesma para todos: passar só a quem precisa ver o painel e trocar quando alguém com a senha sair. O login com a conta Microsoft é o plano B.

## Configuração protegida (desde a v1.8.0)

O código é público, então **não escrever nele nomes de pessoas, placas, projetos nem fatos internos**. Os nomes dos gestores, os aprovadores da Caixinha, a marca das placas fora da 706, os projetos do PCM e os avisos de período ficam no campo `config` do `dados.json`, criptografado junto com os dados. O **Exportar** leva esse campo sozinho para o arquivo novo.

**Projetos do PCM:** no gerenciador, botão **Projetos**: mudar status, prazo ou texto, adicionar ou excluir, e **Salvar**. A mudança fica só neste navegador até **Exportar** e publicar o `dados.json`.

As áreas são identificadas pelo assunto (`#custos`, `#oficina`, `#sos`...). Os links antigos continuam abrindo, porque a equivalência também está no `config`.

## Trava de publicação (desde a v1.8.0)

O que entra neste repositório fica público e continua no histórico mesmo depois de apagado. São três barreiras:

- **No computador, antes do commit:** `.githooks/pre-commit` bloqueia `dados*.json` e `campanha.json` sem senha e qualquer arquivo fora da lista (planilha, PDF, `.env`...). Ligar uma vez em cada clone: `git config core.hooksPath .githooks`. Arquivo novo que deva ser público: acrescentar o nome à lista desse arquivo.
- **No GitHub, a cada envio:** a ação *Conferir publicação* faz a mesma conferência, inclusive nos uploads pelo site, e falha se algo passar. O aviso vem depois do envio: ela não impede a publicação.
- **No painel:** dado publicado sem senha não abre e mostra um aviso.

Se um dado sem senha for publicado, trocar o arquivo não basta, porque ele continua no histórico: avisar os responsáveis na hora.

## Filtro de período

- **Meses:** o mês corrente (com `*` enquanto está em andamento) e os meses fechados que tiverem arquivo `dados-AAAA-MM.json`, do mais recente para o mais antigo.
- **Personalizável:** escolhe datas dentro do mês selecionado. Por enquanto só a tela de Custos da manutenção calcula por dia; nas demais áreas a tela avisa que ainda não está disponível.

O painel encontra os meses fechados sozinho: a partir do mês do `dados.json`, procura o arquivo do mês anterior, depois o anterior a ele, e para no primeiro que não existir (no máximo 12 meses). **Se faltar o arquivo de um mês no meio, os meses mais antigos que ele deixam de aparecer.**

Para abrir direto um mês fechado: `https://lucasmaroni.github.io/painel-pcm/?mes=2026-11`.

**O que muda num mês fechado:**

- As pendências de revisão, as O.S em aberto (Power BI) e o cenário atual são uma foto do dia do cálculo. Um mês recalculado depois fica sem elas.
- A relação de câmeras aparece a partir do mês escrito no nome do arquivo (ex.: `CAMERAS COM PROBLEMAS NOVEMBRO.xlsx`). **Sem o mês no nome, vale a data do arquivo, e a relação pode cair no mês errado.**
- Nos períodos que não servem para comparar, aparece um aviso no topo da tela (campo `avisos` do `config`).
- Em Notas fiscais, os meses fechados antes da v1.14.0 mostram os números da planilha de notas que está no mês corrente. Nota repetida na planilha (mesmo número, CNPJ e emissão) conta uma vez, e a tela diz quantas ficaram fora.

## Atualização do dia (mesmo mês)

Desde a v1.15.0, um envio só: as mesmas planilhas alimentam as abas Indicadores e Campanha.

1. Na engrenagem do painel, ou no **Atualizar planilhas** da aba Campanha, clicar em **Enviar arquivos** e escolher todas de uma vez (também dá para arrastar). O painel reconhece cada planilha pelas colunas, e não pelo nome do arquivo. A nova tira a antiga que ela cobre.
2. Ver a **conferência**, com o período de cada planilha: ✓ certa, ! atrasada ou incompleta, ✕ falta enviar.
3. **Recalcular**. As duas abas saem com a mesma data: o último dia do 706.
4. **Exportar**. Baixa o `dados.json` e o `campanha.json`, com a senha. Se o arquivo novo tiver menos informação que o que está no ar, um aviso mostra o que ficaria pior, antes de baixar.
5. Publicar os dois juntos (commit + push, ou upload pelo GitHub) e conferir no site o rodapé "Dados de … · gerado …" depois que o deploy terminar (aba **Actions**).

| Planilha | Serve para | O que extrair |
|---|---|---|
| 706 · Histórico de Manutenções | Indicadores e Campanha | Data de entrada desde 01/10/2026 até ontem, com uma linha por O.S |
| Portal · Ocorrências | Indicadores e Campanha | Todos os chamados, desde 01/10/2026 |
| Portal · Movimentações | Indicadores e Campanha | A lista inteira, exportada no mesmo dia do Portal, com a coluna Observacao |
| Revisões e tacógrafos | Indicadores e Campanha | A planilha de revisões pendentes do dia |
| Notas fiscais emitidas | Indicadores e Campanha | A planilha com a aba MARONI + TKS. A coluna da data pode vir como *DATA EMISSÃO* ou *DATA EMISSÃO 2* |
| SLA das notas | Campanha, só o tempo médio das notas | Dezembro em diante. Se vier com 2.000 linhas, exportar em partes, por período, e enviar todas juntas |
| 141 · Notas de entrada | Indicadores | Os lançamentos do mês, com todas as filiais |
| Caixinha | Indicadores | A lista inteira |
| Abastecimentos | Indicadores | Desde setembro de 2026 |
| Reabertura de O.S | Indicadores | A lista inteira |
| Custo de periféricos e câmeras com problemas | Indicadores | Só quando houver mês novo. Nas câmeras, com o mês no nome do arquivo |

- **As planilhas ficam só no navegador de quem enviou.** Quem exporta publica apenas o que tem ali. Se duas pessoas atualizam, combinar quem exporta: é a causa mais comum de um número voltar para trás.
- **A SLA traz nomes e e-mails.** O painel guarda só o que a conta usa, e não o arquivo.
- O `dados.json` gerado direto no portal sai sem senha: não publicar.

## Aba Campanha (desde a v1.10.0)

As metas da Campanha de Manutenção de dezembro de 2026, por departamento, com a mesma senha do painel. Clicar em um indicador abre a conta, a regra e a lista por trás do número. O sinal ⚠ marca número parcial. Link direto: `https://lucasmaroni.github.io/painel-pcm/#campanha`.

A atualização é a do dia, no mesmo envio dos Indicadores. Os outros veem o resultado depois que o `campanha.json` é publicado.

**O que conta (desde a v1.15.0):**

- **Só dezembro:** O.S e chamados que entraram a partir de 01/12/2026. A O.S de um chamado mais antigo sai junto com ele.
- **Entrega sem O.S por indisponibilidade pelo operacional:** o caso sai da conta. Vale a frase fixa que o Portal grava na entrega. Chamado com nº de O.S conta normalmente.
- **Concessionárias:** casos na etapa *Buscando fornecedor* (motor) ficam fora, aqui e na aba Indicadores.
- **Tempo de recepção (desde a v1.15.1):** os mesmos aceites da aba Indicadores, com a regra do Portal, separados em carregados e vazios. O tempo é corrido, da última entrada em *Aguardando aceite* até o aceite; o caso conta para o departamento que aceitou; só entram cavalos, menos em Semirreboques, que conta também as carretas. Ficam fora manobra, casos da Frota, excluídos, devolvidos e não reenviados, e cancelados antes do aceite. A entrega sem O.S. conta. O caso sem a informação de carga conta nos Indicadores e fica fora só daqui, porque não dá para dizer se é carregado ou vazio (a tela diz quantos são; desde a v1.15.2). A conta fica em `painel-calculo.js` (`aceitesDoLog`); sem as Movimentações, vale o tempo do Excel do Portal, pelo departamento em que o caso está.
- **Retorno de serviços:** só o mesmo problema, que é o Conjunto do 706. Desistência não conta.
- **Retirada de peça:** é saída de material, como no almoxarifado. Fica fora da campanha e da área da Oficina, em qualquer setor.
- **Nota entregue ao fiscal:** só a que tem *STATUS NF* LANÇADO na planilha do financeiro, como na aba Indicadores. Nota repetida na planilha conta uma vez, também nas duas abas. O tempo médio usa o dia em que a nota chegou ao fiscal, que só a SLA traz.

Cada indicador tem a lista **Fora da conta**, com o motivo de cada caso. O botão **Baixar Excel** (desde a v1.16.0), ao lado da busca, baixa a lista que está na tela, com o filtro e a busca aplicados, e uma aba *Sobre* com o indicador, o filtro e a data dos dados. As listas de OS trazem o **Funcionário** da OS no 706 (coluna *Funcionario* do Rodopar ou *Funcionário Cadastro* do Power BI); ele aparece depois de enviar o 706 de novo.

**Fechamento:**

1. Enviar as planilhas com dados até 31/12/2026 e recalcular. A de revisões é uma foto do dia: usar a de 31/12.
2. Na engrenagem, clicar em **Fechar campanha** (só libera com os dados até 31/12). Exportar e publicar.
3. Até 08/01/2027, seguir com a atualização do dia. Fechada, a campanha não muda com as planilhas de janeiro: só os dois indicadores de notas seguem. A planilha de notas não traz a data do lançamento, então o número final é o da planilha de 08/01.

**Reabrir** desfaz o fechamento, no mesmo lugar.

**Para mudar uma regra:** metas, mapas de setor e contas ficam em `campanha-calculo.js`; o que é cada planilha, em `arquivos.js`. Somar 1 em `VERSAO`, trocar o `?v=` dos arquivos no `index.html`, recalcular e exportar de novo. O que já está publicado não muda sozinho.

## Virada do mês (passo obrigatório)

Desde a v1.7.0, o **Exportar** já gera o arquivo do mês que fechou junto com o do mês novo: conferir o passo 2 e publicar os dois, com o `campanha.json`. Se ele não sair, fazer à mão, antes de publicar o primeiro `dados.json` do mês novo:

1. **Copiar o `dados.json` atual** (o do mês que fechou) para `dados-AAAA-MM.json` com o ano e o mês dele.
   Exemplo: na virada de novembro para dezembro de 2026, `dados.json` → `dados-2026-11.json`.
2. Conferir que esse arquivo tem o mês inteiro: no rodapé do painel, "Dados de" deve mostrar o último dia do mês.
3. Só então substituir o `dados.json` pelo do mês novo.
4. Publicar os dois arquivos juntos.

Se o passo 1 for esquecido, o mês que fechou some do filtro. Ele ainda pode ser recuperado no histórico do git (commit anterior à troca do `dados.json`).

## Leitor de planilhas

O `xlsx-bundle.js` é o arquivo oficial do SheetJS 0.20.3 (`xlsx.full.min.js`), sem alteração, com um cabeçalho e uma última linha do painel. Para atualizar: baixar a versão nova em https://cdn.sheetjs.com, manter o cabeçalho e a última linha, trocar o número da versão em `carregarLeitor` (no `index.html`) e conferir o **Recalcular** com as planilhas reais.

## Versões

O histórico está no [CHANGELOG.md](CHANGELOG.md). A cada publicação que muda o painel (não a troca do `dados.json`):

1. Atualizar `VERSAO_PAINEL` no `index.html` (aparece no rodapé).
2. Escrever a entrada da versão no `CHANGELOG.md`: data, quem publicou, o que mudou, dados publicados, ocorrências e pendências.
3. Commit, criar a tag (`git tag -a v1.2.0 -m "..."`) e publicar com `git push` e `git push origin v1.2.0`.

## Publicação

O site é publicado pelo GitHub Pages a partir da branch `main` (pasta raiz). Cada push dispara um deploy em **Actions → pages build and deployment**. Se o deploy falhar ou ficar parado, o site continua com a versão anterior; verifique também https://www.githubstatus.com.

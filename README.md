# Painel de PCM — Indicadores dos líderes

Painel publicado no GitHub Pages: https://lucasmaroni.github.io/painel-pcm/

Os indicadores são calculados no portal (CDF) a partir das planilhas da pasta
"Controle de Disponibilidade/Painel PCM/Arquivos Painel" do SharePoint. Este repositório só publica o resultado.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | O painel (telas, filtros e gráficos). |
| `painel-calculo.js` | As regras de cálculo (as mesmas do portal). Usado no modo desenvolvedor. |
| `xlsx-bundle.js` | Leitor de planilhas, carregado só no **Recalcular**. |
| `.githooks/pre-commit` | Trava que impede publicar dado sem senha ou arquivo fora da lista. |
| `dados.json` | Dados do **mês corrente**. É o que o painel abre por padrão. |
| `dados-AAAA-MM.json` | Dados de um **mês fechado** (ex.: `dados-2026-11.json` = novembro de 2026). |
| `campanha.js` e `campanha-calculo.js` | A aba **Campanha**: a tela e as regras de cálculo. |
| `campanha.json` | Resultado da campanha, criptografado com a mesma senha. |
| `logo-grupo-maroni.jpg` | Logo do quadro da aba Campanha. |

> **Não apague o `dados.json`.** Sem ele o painel não tem o que mostrar e abre pedindo as planilhas.

## Senha dos dados (desde a v1.7.0)

O **Exportar dados.json** pede uma senha e gera os arquivos criptografados; quem abre o painel digita a mesma senha.

- **Primeira vez ou senha nova:** saem todos os meses e o `campanha.json`. Publicar todos juntos, senão os arquivos ficam com senhas diferentes.
- **Atualização normal:** deixar a senha em branco mantém a atual. Sai o `dados.json` e, se o 706 enviado tiver meses anteriores, saem também os `dados-AAAA-MM.json` recalculados. **Para não mudar um mês fechado, publicar só o `dados.json`.**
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

## Atualização do dia (mesmo mês)

1. No gerenciador do painel: enviar as planilhas, **Recalcular** e **Exportar dados.json** (com a senha). O `dados.json` gerado direto no portal sai sem senha: não publicar.
2. Substituir o `dados.json` do repositório e publicar (commit + push, ou upload pelo GitHub).
3. Conferir no site o rodapé "Dados de … · gerado …" depois que o deploy terminar (aba **Actions**).

## Aba Campanha (desde a v1.10.0)

As metas da Campanha de Manutenção de dezembro de 2026, por departamento, com a mesma senha do painel. Clicar em um indicador abre a conta, a regra e a lista por trás do número. Link direto: `https://lucasmaroni.github.io/painel-pcm/#campanha`.

**Para atualizar:**

1. Na aba, botão **Atualizar planilhas**: a janela diz o que extrair de cada sistema. Enviar todas de uma vez.
2. Conferir a **data de corte** (o dia anterior ao da extração) e os avisos. O sinal ⚠ marca número parcial.
3. **Exportar campanha.json**: sai com a senha do painel.
4. Publicar só o `campanha.json` e conferir no site o rodapé "Campanha: dados até …".

As planilhas e a prévia ficam só no navegador de quem enviou. Os outros veem o resultado depois que o `campanha.json` é publicado.

**Fechamento:** em 31/12/2026, à noite, 706, Portal e revisões, com corte em 31/12. Em 08/01/2027, só as notas e a SLA, **no mesmo navegador**, que ainda tem as planilhas de 31/12. Guardar esses arquivos: em outro navegador, é preciso enviar todos de novo.

**Para mudar uma regra:** metas, mapas de setor e contas ficam em `campanha-calculo.js`. Somar 1 em `VERSAO`, trocar o `?v=` dos dois arquivos no `index.html` e exportar o `campanha.json` de novo. O que já está publicado não muda sozinho.

## Virada do mês (passo obrigatório)

Desde a v1.7.0, o **Exportar** já gera o arquivo do mês que fechou junto com o do mês novo: conferir o passo 2 e publicar os dois. Se ele não sair, fazer à mão, antes de publicar o primeiro `dados.json` do mês novo:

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

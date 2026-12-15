# Painel de PCM — Indicadores dos líderes

Painel publicado no GitHub Pages: https://lucasmaroni.github.io/painel-pcm/

Os indicadores são calculados no portal (CDF) a partir das planilhas da pasta
"Controle de Disponibilidade/Painel PCM/Arquivos Painel" do SharePoint. Este repositório só publica o resultado.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | O painel (telas, filtros e gráficos). |
| `painel-calculo.js` | As regras de cálculo (as mesmas do portal). Usado no modo desenvolvedor. |
| `xlsx-bundle.js` | Leitor de planilhas usado no modo desenvolvedor. |
| `dados.json` | Dados do **mês corrente**. É o que o painel abre por padrão. |
| `dados-AAAA-MM.json` | Dados de um **mês fechado** (ex.: `dados-2026-11.json` = novembro de 2026). |

> **Não apague o `dados.json`.** Sem ele o painel não tem o que mostrar e abre pedindo as planilhas.

## Senha dos dados (desde a v1.7.0)

O **Exportar dados.json** pede uma senha e gera os arquivos criptografados; quem abre o painel digita a mesma senha.

- **Primeira vez ou senha nova:** saem todos os meses. Publicar todos juntos, senão os meses ficam com senhas diferentes.
- **Atualização normal:** deixar a senha em branco mantém a atual, e sai só o mês corrente.
- **A senha não fica no repositório.** Guardar em lugar seguro e nunca escrever em commit, issue ou arquivo do projeto. Sem ela, os arquivos não abrem.
- É provisório, até o login com a conta Microsoft.

## Filtro de período

- **Meses:** o mês corrente (com `*` enquanto está em andamento) e os meses fechados que tiverem arquivo `dados-AAAA-MM.json`, do mais recente para o mais antigo.
- **Personalizável:** escolhe datas dentro do mês selecionado. Por enquanto só a tela do Tiago calcula por dia; nas demais áreas a tela avisa que ainda não está disponível.

O painel encontra os meses fechados sozinho: a partir do mês do `dados.json`, procura o arquivo do mês anterior, depois o anterior a ele, e para no primeiro que não existir (no máximo 12 meses). **Se faltar o arquivo de um mês no meio, os meses mais antigos que ele deixam de aparecer.**

Para abrir direto um mês fechado: `https://lucasmaroni.github.io/painel-pcm/?mes=2026-11`.

## Atualização do dia (mesmo mês)

1. No gerenciador do painel: enviar as planilhas, **Recalcular** e **Exportar dados.json** (com a senha). O `dados.json` gerado direto no portal sai sem senha: não publicar.
2. Substituir o `dados.json` do repositório e publicar (commit + push, ou upload pelo GitHub).
3. Conferir no site o rodapé "Dados de … · gerado …" depois que o deploy terminar (aba **Actions**).

## Virada do mês (passo obrigatório)

Desde a v1.7.0, o **Exportar** já gera o arquivo do mês que fechou junto com o do mês novo: conferir o passo 2 e publicar os dois. Se ele não sair, fazer à mão, antes de publicar o primeiro `dados.json` do mês novo:

1. **Copiar o `dados.json` atual** (o do mês que fechou) para `dados-AAAA-MM.json` com o ano e o mês dele.
   Exemplo: na virada de novembro para dezembro de 2026, `dados.json` → `dados-2026-11.json`.
2. Conferir que esse arquivo tem o mês inteiro: no rodapé do painel, "Dados de" deve mostrar o último dia do mês.
3. Só então substituir o `dados.json` pelo do mês novo.
4. Publicar os dois arquivos juntos.

Se o passo 1 for esquecido, o mês que fechou some do filtro. Ele ainda pode ser recuperado no histórico do git (commit anterior à troca do `dados.json`).

## Versões

O histórico está no [CHANGELOG.md](CHANGELOG.md). A cada publicação que muda o painel (não a troca do `dados.json`):

1. Atualizar `VERSAO_PAINEL` no `index.html` (aparece no rodapé).
2. Escrever a entrada da versão no `CHANGELOG.md`: data, quem publicou, o que mudou, dados publicados, ocorrências e pendências.
3. Commit, criar a tag (`git tag -a v1.2.0 -m "..."`) e publicar com `git push` e `git push origin v1.2.0`.

## Publicação

O site é publicado pelo GitHub Pages a partir da branch `main` (pasta raiz). Cada push dispara um deploy em **Actions → pages build and deployment**. Se o deploy falhar ou ficar parado, o site continua com a versão anterior; verifique também https://www.githubstatus.com.

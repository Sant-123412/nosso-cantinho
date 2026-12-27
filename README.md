# Nosso Cantinho ❤️

**Versão 1.2.1**

Site mobile-first em HTML, CSS e JavaScript nativos. Não usa framework, dependências npm nem etapa de build.

## Abrir localmente

O projeto não precisa instalar dependências. No VS Code, abra a pasta com a extensão Live Server; ou, no Windows com Python instalado, execute na raiz:

```powershell
py -m http.server 8000
```

Em macOS/Linux, use `python3 -m http.server 8000`. Depois abra `http://localhost:8000`. O `index.html` apresenta a Welcome; o primeiro clique inicia o player global. Use um servidor HTTP em vez de abrir o arquivo diretamente como `file://`, pois o navegador pode bloquear módulos ES e áudio nesse modo.

## Compatibilidade mobile

A navegação inferior pode ser percorrida horizontalmente em celulares, preservando acesso a todas as seções. A Welcome considera a área segura do aparelho e permite rolagem em telas baixas, inclusive em paisagem. Os controles mantêm áreas de toque ampliadas e os campos usam tamanho de texto compatível com zoom automático do iOS. A versão 1.2.1 ajusta o seletor de fotos das lembranças para não criar largura excedente e melhora a quebra de texto e a legibilidade dos cards apenas em telas estreitas.

## Produção

Não existe etapa de build nem comando `npm install`: o projeto usa HTML, CSS e JavaScript nativos. A versão de produção é o próprio conteúdo estático da raiz (`index.html`, `css/`, `js/` e `assets/`). Não há comando de build para executar.

### GitHub Pages

Depois de criar e enviar um repositório, escolha a publicação da branch principal pela pasta `/ (root)` nas configurações de Pages. O site não precisa de workflow de build porque já é estático. Mantenha os caminhos relativos atuais. O arquivo `.nojekyll` evita que o GitHub Pages filtre arquivos estáticos. O backup local é ignorado pelo Git e não deve ser enviado.

## Publicação na Vercel

O projeto pode ser importado do GitHub como um site estático:

1. Defina o diretório raiz como a pasta deste projeto.
2. Escolha **Other** como Framework Preset.
3. Deixe Build Command e Install Command vazios; não há `package.json` ou build a executar.
4. Use `.` como Output Directory (a raiz, onde está `index.html`).
5. Não configure variáveis de ambiente para a versão atual.

Não foi adicionado `vercel.json`, porque a configuração padrão da Vercel para o preset Other já serve a raiz deste projeto. O `.vercelignore` exclui os rascunhos antigos de autenticação/Supabase e arquivos de documentação do deployment sem apagá-los localmente.

## Estrutura ativa

- `index.html`: Welcome e seções do casal.
- `css/style.css`: identidade visual e layout responsivo.
- `js/main.js`: inicialização da navegação, contadores, player e módulos locais; não carrega autenticação.
- `js/modules/`: player global, Welcome, contadores, cartas, listas, espaço local, preferências musicais, Her Little World e Um pouquinho de mim.
- `assets/audio/New West - Those Eyes (Tradução_ Legendado).mp3`: faixa local da abertura (aprox. 8,8 MB).
- `supabase/`, `js/modules/auth.js`, `js/modules/supabase-client.js`, `js/modules/workspace/`: rascunhos antigos, mantidos na pasta local e ignorados pelo Git/Vercel porque não fazem parte do site atual.

## Armazenamento e privacidade

O site não exige conta, login, e-mail ou senha. Cartas, listas, lembranças, álbuns, mensagens, capa, compromissos e bibliotecas ficam no `localStorage`/IndexedDB do navegador e aparelho em que foram adicionados; não sincronizam entre Ingrid e Murilo nem entre dispositivos. Fotos e vídeos da galeria e da linha do tempo são prévias temporárias.

**A publicação deixa público o conteúdo incluído no HTML e nos módulos JavaScript**, como nomes, datas, lembranças iniciais e preferências. A carta escrita e os arquivos de fotos enviados pelo navegador não estão neste repositório: ficam no armazenamento local daquele navegador. Eles não são transferidos automaticamente para outro computador, navegador ou domínio do GitHub Pages. A carta original precisa ser exportada do navegador onde foi escrita e importada ou colada no site publicado antes de considerar a migração concluída. Uma URL pública deixa os dados incluídos nos arquivos acessíveis a qualquer pessoa com o link; um repositório privado não torna privado o site publicado.

O `.gitignore` exclui `js/config.js`, arquivos `.env*`, os rascunhos antigos de autenticação/Supabase, dependências, saídas de build e arquivos locais do sistema. O `config.js` atual contém valores vazios, não credenciais. Não foi encontrado segredo ou token real nos arquivos examinados.

## Preparar a publicação no GitHub Pages

Inclua no repositório os arquivos atualizados da raiz, `index.html`, `css/`, `js/`, `assets/`, `.nojekyll` e `VERSION`. Nas configurações do GitHub Pages, selecione a branch publicada e a pasta `/ (root)`. Não há build a executar. Confira no site publicado o carregamento do player e das imagens remotas. A carta e fotos guardadas no armazenamento local do navegador precisam de migração manual antes de trocar de aparelho ou domínio.

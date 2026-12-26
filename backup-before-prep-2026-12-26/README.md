# Nosso Cantinho ❤️

Site mobile-first em HTML, CSS e JavaScript nativos. Não usa framework, dependências npm nem etapa de build.

## Abrir localmente

Abra a pasta no VS Code com Live Server, ou use outro servidor HTTP estático e abra a raiz do projeto. O `index.html` apresenta a Welcome; o primeiro clique inicia o player global. Para áudio e módulos ES, use um servidor local em vez de abrir o arquivo diretamente como `file://`.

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

**A publicação deixa público todo conteúdo já incluído no HTML e nos módulos JavaScript**, incluindo a carta, nomes, datas e listas iniciais. Uma URL da Vercel sem autenticação é acessível a quem obtiver o link e não protege esses dados. Não publique a versão atual se quiser manter esse conteúdo privado. Tornar o repositório GitHub privado protege o código no GitHub, mas não torna privado o site publicado nem os dados embutidos nele.

O `.gitignore` exclui `js/config.js`, arquivos `.env*`, os rascunhos antigos de autenticação/Supabase, dependências, saídas de build e arquivos locais do sistema. O `config.js` atual contém valores vazios, não credenciais. Não foi encontrado segredo ou token real nos arquivos examinados.

## Próximos passos

Instale Git e inicialize/versione o projeto localmente; confira o status antes do primeiro commit; crie um repositório GitHub (privado se quiser proteger o código); envie o commit; importe esse repositório na Vercel com as configurações acima. Antes de publicar, decida se está confortável em tornar a carta e as informações iniciais visíveis pela URL pública.

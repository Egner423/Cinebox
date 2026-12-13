# CINEBOX

Plataforma de filmes e séries (preto e dourado). Next.js 16 + TypeScript + Tailwind 4 + Supabase + TMDB (só metadados/imagens). App Android via Capacitor.

> Vídeos: apenas conteúdo que você tem autorização para distribuir. O TMDB nunca fornece vídeo.

## O que existe

- **Público:** início, filmes, séries, busca, detalhes, cadastro/login.
- **Usuário:** Minha Lista, Continuar Assistindo, perfil, Premium (planos, pagamento manual, histórico).
- **Player próprio** (MP4/HLS) com progresso salvo e próximo episódio.
- **Free x Premium:** Free vê anúncio antes do conteúdo; Premium não. Planos: 7 dias R$ 9,00 · 30 dias R$ 25,00 · 365 dias R$ 220,00. Ao vencer, volta a Free sozinho.
- **Pagamento manual:** usuário paga, envia comprovante, fica *Pendente*; só o admin aprova e ativa o Premium.
- **Admin (`/admin`):** painel/estatísticas, títulos, categorias, episódios, upload de capa/banner, TMDB, usuários, pagamentos, anúncios, configurações, troca de senha.
- **Segurança no banco:** RLS em todas as tabelas; anúncios validados no servidor (`start_ad` / `complete_ad`, liberação temporária por título/episódio); um único administrador garantido por índice único.

## Rodar localmente

```bash
npm install
cp .env.example .env.local   # preencha com os valores do SEU projeto Supabase
npm run dev
```

Variáveis (nunca commitar `.env.local`):
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (chave pública, protegida pela RLS)
- `TMDB_ACCESS_TOKEN` (opcional, só servidor)

Banco: migrações em `supabase/migrations`. Conta admin: ver `docs/ADMIN_SETUP.md` (a senha nunca fica no repositório).

## Antes de usar de verdade

1. Supabase > Authentication > URL Configuration: defina *Site URL* e *Redirect URLs* com o endereço do site.
2. Decida se o cadastro exige confirmação de e-mail.
3. Login do admin: **troque a senha inicial** em Admin > Segurança.
4. Preencha Admin > Configurações > instruções de pagamento (Pix etc.).
5. Publicar o app depende de aprovação do dono do projeto.

## Limites e custos (valores consultados em 12/12/2026 nos sites oficiais; confirme antes de decidir)

**Supabase** ([preços](https://supabase.com/pricing)):

| | Free | Pro (a partir de US$ 25/mês) |
|---|---|---|
| Banco | 500 MB | 8 GB, depois US$ 0,125/GB |
| Arquivos | 1 GB | 100 GB, depois US$ 0,0213/GB |
| Tráfego de saída | 5 GB | 250 GB, depois US$ 0,09/GB |
| Usuários ativos/mês | 50.000 | 100.000, depois US$ 0,00325 cada |
| Upload máximo | 50 MB | até 500 GB |
| Pausa por inatividade | pausa após 1 semana | nunca |

Computação maior (Pro): Micro US$ 10 (já coberto por crédito), Small US$ 15, Medium US$ 60, Large US$ 110/mês.

**Vercel** ([Hobby](https://vercel.com/docs/plans/hobby)): Hobby grátis (100 GB de transferência, 1 mi de requisições, 5.000 transformações de imagem/mês); Pro com assento de desenvolvedor a US$ 20/mês. Confira nos termos da Vercel se o seu uso comercial exige o plano Pro (não verificado aqui).

**Como cresce (estimativa de ordem de grandeza, não garantia):**
- **Até algumas centenas de usuários:** Free funciona para testar, mas o projeto Supabase Free pausa sem uso. Para produção, use Pro (~US$ 25/mês).
- **Milhares de usuários:** Pro; o banco (texto e metadados) é pequeno. O que pesa é **tráfego de imagens** (anúncios em vídeo até 50 MB e capas) e **vídeos**.
- **Dezenas de milhares:** o tráfego de saída passa de 250 GB rápido se anúncios em vídeo forem servidos pelo Storage; use anúncios curtos/imagens, ou CDN. Pode ser preciso subir a computação.
- **Vídeo dos filmes:** não hospede no Supabase. Use um serviço de vídeo (Cloudflare Stream, Mux, Bunny etc.), cobrado por minutos armazenados/assistidos. Consulte os preços de cada um.

O app já reduz custo: páginas públicas em cache (5 min), paginação (24 por página), capas reduzidas no envio e imagens do TMDB servidas pelo próprio TMDB.

## Android (APK)

Casca Capacitor (`android/`) que abre o site publicado. **Precisa do site no ar** (publicação depende da sua aprovação).

APK: GitHub > Actions > "Gerar APK Android" > Run workflow > informe a URL https do site > baixe `cinebox-apk` (app-debug.apk). No celular, permita "instalar apps desconhecidos" e abra o arquivo.
Para publicar na Play Store é preciso um APK/AAB assinado com sua chave (não incluída).

## Estado dos testes

Testado: TypeScript, ESLint, build de produção; rotas públicas e redirecionamentos de rotas protegidas; regras de segurança do banco (RLS, anúncios, pagamentos, admin único) via SQL.
**Não testado:** login real (inclusive admin) e uso do app contra o Supabase real; envio de arquivos pelo navegador; reprodução de vídeo/anúncio em navegador real; instalação do APK (não foi gerado).

# Univali Services

Aplicação web de gestão de restaurantes e pedidos. Quem administra cadastra restaurantes e monta o cardápio (categorias e produtos); quem pede escolhe se vai comer no local ou levar, monta o carrinho, paga com cartão pelo Stripe e acompanha os pedidos pelo CPF.

O projeto é um trabalho em grupo de uma disciplina de Engenharia de Software da Univali e ainda está em desenvolvimento. Este README descreve o que existe hoje no código.

## Demonstração

https://restaurant-service-eng2.vercel.app/

Só as telas de login e cadastro são públicas. Para navegar pelo restante é preciso criar uma conta.

## Funcionalidades

Acesso

- Cadastro e login com Clerk, com telas em português (`/register` e `/login`).
- Todas as outras rotas exigem sessão. A exceção é o webhook do Stripe, validado pela assinatura da requisição.

Gestão de restaurantes

- Painel em `/restaurantes-cadastrados` com lista paginada (12 por página) e a contagem de produtos, categorias e pedidos de cada restaurante.
- Cadastro de restaurante com nome, URL personalizada (slug), descrição e URLs da logo e da capa. Sem slug informado, ele é gerado a partir do nome; sem imagens, entram imagens de exemplo. O slug é único.
- Edição e exclusão de restaurante. A exclusão remove também categorias, produtos e pedidos do restaurante.
- Gestão do cardápio na própria página do menu: criar, renomear e excluir categorias; criar, editar e excluir produtos com nome, descrição, preço, URL da imagem e ingredientes.

Pedidos

- Em `/{slug}`, escolha entre comer no local e levar.
- Cardápio por categoria, página do produto com descrição e ingredientes, e carrinho com ajuste de quantidade e remoção de itens.
- Finalização com nome e CPF (validado). O pedido é gravado como pendente e o usuário segue para o Stripe Checkout, com pagamento por cartão em reais.
- O webhook do Stripe marca o pedido como pagamento confirmado (`checkout.session.completed`) ou pagamento falhou (`charge.failed`).
- E-mail de confirmação do pedido enviado pelo Resend para o e-mail da conta logada, na criação do pedido e na confirmação do pagamento.
- Em `/{slug}/orders`, consulta dos pedidos por CPF, com status, itens e total.

Ainda não há perfis de acesso: qualquer usuário autenticado pode gerenciar restaurantes e cardápios.

## Stack

| Parte | Tecnologias |
|---|---|
| Aplicação | Next.js 15 (App Router e Server Actions), React 19, TypeScript |
| Interface | Tailwind CSS 3, shadcn/ui (Radix UI), Lucide, Vaul, Sonner |
| Formulários e validação | React Hook Form, Zod |
| Banco de dados | PostgreSQL com Prisma 6 |
| Autenticação | Clerk |
| Pagamento | Stripe Checkout com webhook |
| E-mail | Resend |
| Testes | Cypress 15 |

## Rodando localmente

Requisitos: Node.js, npm e um banco PostgreSQL.

```bash
npm install
npm run dev
```

O `npm install` já roda o `prisma generate` (script `postinstall`). A aplicação abre em `http://localhost:3000`.

Antes de subir, crie um arquivo `.env` na raiz com as variáveis da próxima seção e prepare o banco. O repositório não traz um `.env.example`.

Outros scripts:

| Script | O que faz |
|---|---|
| `npm run build` | Gera o build de produção |
| `npm run start` | Sobe o build de produção |
| `npm run lint` | Roda o ESLint |
| `npm run cy:open` | Abre o Cypress em modo interativo |
| `npm run cy:run` | Roda os testes do Cypress no terminal |

## Variáveis de ambiente

| Variável | Para que serve | Padrão |
|---|---|---|
| `DATABASE_URL` | String de conexão do PostgreSQL usada pelo Prisma | obrigatória |
| `STRIPE_SECRET_KEY` | Chave secreta do Stripe. Cria a sessão de checkout e valida o webhook | obrigatória para pagamento |
| `NEXT_PUBLIC_STRIPE_PUBLIC_KEY` | Chave pública do Stripe, usada no navegador para redirecionar ao checkout | obrigatória para pagamento |
| `STRIPE_WEBHOOK_SECRET_KEY` | Segredo de assinatura do webhook do Stripe | obrigatória para o webhook |
| `RESEND_API_KEY` | Chave da API do Resend. Sem ela, o e-mail não é enviado e só aparece no log do servidor | vazia |
| `RESEND_FROM_EMAIL` | Remetente dos e-mails | `onboarding@resend.dev` |
| `NEXT_PUBLIC_APP_URL` | Endereço público da aplicação, usado no link do e-mail de confirmação (`/<slug>/orders?cpf=...`). Sem ela, o e-mail é enviado sem o botão de acompanhar o pedido | vazia |
| `NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL` | Rota para onde `/` leva o usuário logado | `/restaurantes-cadastrados` |

O SDK do Clerk também precisa das chaves do projeto, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` e `CLERK_SECRET_KEY`. Elas são lidas pela própria biblioteca, não pelo código deste repositório.

Para o pagamento atualizar o status do pedido, cadastre no Stripe um webhook apontando para `/api/webhooks/stripe` com os eventos `checkout.session.completed` e `charge.failed`.

## Banco de dados

O schema fica em `prisma/schema.prisma` e as migrations em `prisma/migrations`. Com o `DATABASE_URL` configurado:

```bash
npx prisma migrate dev
npx prisma db seed
```

O primeiro comando aplica as migrations. O segundo roda `prisma/seed.ts`, que cria o restaurante de exemplo MEC Donalds (slug `mec-donalds`) com cinco categorias de produtos.

Atenção: o seed apaga todos os restaurantes existentes antes de criar o de exemplo, e com eles as categorias, os produtos e os pedidos.

Depois do seed e com uma conta logada, o cardápio de exemplo fica em `http://localhost:3000/mec-donalds`.

## Testes

Os testes end-to-end usam Cypress e ficam em `cypress/e2e`.

```bash
npm run dev
npm run cy:run
```

O Cypress aponta para `http://localhost:3000` e não sobe a aplicação sozinho, então ela precisa estar rodando em outro terminal, com as chaves do Clerk configuradas. Use `npm run cy:open` para o modo interativo.

A suíte atual (`public-pages.cy.ts`) cobre as páginas públicas: verifica a identidade visual das telas de login e cadastro e confirma que `/restaurantes-cadastrados` e `/cadastrar-restaurante` respondem 404 a uma requisição sem autenticação.

## Estrutura

```
prisma/                          schema, migrations e seed
cypress/e2e/                     testes end-to-end
public/                          logo e imagens das opções de consumo
src/
  middleware.ts                  proteção das rotas com Clerk
  app/
    login/, register/            telas de login e cadastro
    restaurantes-cadastrados/    painel, edição e exclusão de restaurantes
    cadastrar-restaurante/       formulário de novo restaurante
    [slug]/                      escolha entre comer no local e levar
    [slug]/menu/                 cardápio, carrinho, checkout e gestão do cardápio
    [slug]/orders/               consulta de pedidos por CPF
    api/webhooks/stripe/         webhook de pagamento
  components/ui/                 componentes de interface (shadcn/ui)
  lib/                           cliente Prisma, envio de e-mail e validadores
```

## Equipe

Projeto desenvolvido em grupo por:

- Andrey
- Inácio
- Nilson Hoffmann Neto

# Minha Rotina

O filho abre o celular, lê as tarefas do dia e marca **Feito**. O admin (pai ou mãe) monta a
semana e acompanha dia, semana e mês. O superadmin faz o mesmo que o admin, para qualquer
usuário, e ainda cuida do sistema.

O nome na tela, no ícone e no título do navegador é **Minha Rotina**. O plano completo está em
[`plano.md`](plano.md).

## Papéis

| Papel | O que faz |
| --- | --- |
| **Superadmin** | Convida admin ou usuário (escolhe o tipo ao gerar o link). Cria tarefas e acompanha qualquer usuário. Bloqueia e desbloqueia admins, vê erros e contas na tela **Sistema**. Exclui qualquer conta, menos a própria. |
| **Admin** | Convida usuário (filho) ou outro admin. Cria tarefas e acompanha os filhos da sua família. Exclui os usuários que convidou. |
| **Usuário** (filho) | Vê só o dia de hoje e marca **Feito** ou **Desfazer**. |

**Família:** um admin convidado por outro admin entra na mesma família (por exemplo, pai e mãe) e
os dois veem e cuidam dos mesmos filhos, inclusive os que o outro convidou. Admins de famílias
diferentes não veem os filhos um do outro. Um admin convidado pelo superadmin começa uma família nova.

## Como configurar um filho

O filho existe **antes** de ter conta, então dá para montar a rotina e só depois mandar o link:

1. Em **Tarefas**, crie o filho (só o nome) em **Novo filho**.
2. Monte as tarefas dele: nome, descrição e os dias.
3. Tem outro filho com a mesma rotina? Em **Duplicar para outro filho**, informe o nome novo: ele
   nasce com uma cópia de todas as tarefas (as cópias são independentes).
4. Em **Perfil**, escolha **Usuário (filho)**, selecione **para qual filho é o link** e gere o link.
   Quem abrir o link informa e-mail e senha e já entra com as tarefas prontas.

Filho sem conta não aparece em **Hoje** (não há o que acompanhar) e aparece em **Perfil** como
"Aguardando cadastro". Ele pode ser excluído como qualquer outro.

O convite de **Admin** também sai de **Perfil**, escolhendo a opção **Admin**.

Só existe conta por convite: link de uso único, que vale 24 horas. A primeira conta
(superadmin) nasce pelo comando `npm run create-superadmin`.

**Excluir uma conta apaga também as contas que ela convidou**, com tarefas, marcações e fotos.
Não dá para desfazer. Um co-admin não é levado junto quando o admin que o convidou é excluído, nem os
filhos que ele mesmo convidou.

## Tecnologia

Next.js (App Router), TypeScript, React, Tailwind (tema escuro), Better Auth (e-mail e senha),
Neon Postgres com Drizzle, Zod, Vitest e Playwright. Nenhuma biblioteca além dessas.

```
app/          rotas e telas finas
components/   interface
lib/          regras puras (sem banco e sem tela), com teste Vitest ao lado (*.test.ts)
server/       único lugar que acessa o banco; toda ação checa a sessão
db/           schema Drizzle e migrations
scripts/      create-superadmin e gerador de ícones
tests/e2e/    Playwright (viewport de celular, Pixel 7)
```

## Como rodar

Requisitos: Node 22 ou mais novo e um banco Postgres no [Neon](https://neon.tech). Use um banco
**só deste app**.

1. Instale as dependências:

   ```bash
   npm install
   ```

2. Crie o arquivo `.env.local` na raiz (ele não vai para o git):

   ```bash
   # Connection string do Neon (a "pooled", com sslmode=require)
   DATABASE_URL=postgresql://usuario:senha@host/banco?sslmode=require

   # Segredo do login: gere um valor longo e aleatório
   # (por exemplo: node -e "console.log(require('crypto').randomBytes(32).toString('base64'))")
   BETTER_AUTH_SECRET=...

   # Endereço do app (em produção, a URL pública)
   BETTER_AUTH_URL=http://localhost:3000
   ```

3. Crie as tabelas e a primeira conta:

   ```bash
   npm run db:migrate
   npm run create-superadmin   # pede nome, e-mail e senha (mínimo 8 caracteres)
   ```

4. Rode:

   ```bash
   npm run dev
   ```

   Abra `http://localhost:3000` e entre com o superadmin. Em **Perfil**, gere o convite de um
   usuário ou de um admin.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` / `npm start` | Build e servidor de produção |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript sem gerar arquivos |
| `npm test` | Vitest (regras puras em `lib/`) |
| `npm run test:e2e` | Playwright no Pixel 7 |
| `npm run db:generate` | Gera uma migration a partir do `db/schema.ts` |
| `npm run db:migrate` | Aplica as migrations no banco |
| `npm run create-superadmin` | Cria uma conta de superadmin |

Antes de fechar uma mudança: `npm run lint`, `npm run typecheck`, `npm test` e, se mexeu em
tela, `npm run test:e2e`. Na primeira vez, o Playwright precisa baixar o navegador:
`npx playwright install chromium`.

### Testes de tela e o banco

Os testes de tela não usam um banco separado: rodam no banco do `.env.local`. Para não sujar
nada, eles criam contas `e2e-…@minharotina.test` e, no fim, apagam essas contas (com tarefas,
marcações e fotos) e as linhas do log de erros criadas durante a rodada. Contas e erros que já
existiam não são tocados. O contador de tentativas de login (`rate_limit`) é zerado a cada
entrada de teste.

## Regras que valem saber

- **Semana** de segunda a domingo, no fuso `America/Sao_Paulo`. À meia-noite o dia vira.
- **O filho só marca o dia de hoje.** Tarefa de ontem que ficou aberta conta como não feita.
- **Editar uma tarefa** altera o dia de hoje; o que já está feito continua feito e os dias
  anteriores ficam como foram marcados. Dia sem registro (ninguém abriu o app) conta pelos dias
  atuais da tarefa.
- **Dia, Semana e Mês** mostram feitas sobre o total, só até hoje.
- **Erros** de servidor e de tela vão para `error_log`, sem senha, token, cookie, connection
  string, e-mail nem texto de tarefa. Para a pessoa, a tela diz só "Algo deu errado. Tente de
  novo." Erros com mais de 90 dias são apagados.
- **Foto de perfil:** reduzida no celular (lado maior 512 px) e guardada no Postgres, uma por
  pessoa. Ninguém lê a foto de outro.

## App no celular (PWA)

O app tem manifest e ícones, então dá para adicioná-lo à tela inicial com o nome **Minha
Rotina**: no Android, pelo menu do Chrome em **Instalar app**; no iPhone, pelo Safari em
**Compartilhar → Adicionar à Tela de Início**. Não há modo offline: o app precisa de internet.

Os ícones vêm de `public/app-icon.png` (o logo com o nome, `public/logo.png`, fica só na tela de login). Para gerá-los de novo, rode `node scripts/make-icons.mjs`.

## Publicação

Configure no serviço de hospedagem as mesmas três variáveis do `.env.local`, com
`BETTER_AUTH_URL` igual ao endereço público (com `https://`), e rode `npm run db:migrate` contra
o banco de produção. O app precisa de HTTPS para ser instalado como app.

## Fora desta versão

Pagamento, notificação, digital, pontuação, limpeza de histórico antigo e biblioteca de confete.

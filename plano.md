# Minha Rotina

App novo, em pasta e banco próprios. Nome na tela, no ícone e no título do navegador: **Minha Rotina**.

O filho abre o celular, lê as tarefas do dia e marca **Feito**. O admin (pai ou mãe) monta a semana e acompanha dia, semana e mês. O superadmin faz o mesmo que o admin, para qualquer usuário, e ainda cuida do sistema.

```mermaid
flowchart LR
  superadmin[Superadmin] -->|convite 24h| admin[Admin]
  admin -->|convite 24h| usuario[Usuario]
  admin -->|cria tarefas| tarefas[Tarefas do filho]
  superadmin -->|cria tarefas| tarefas
  usuario -->|marca Feito| tarefas
```

## Stack

Sem biblioteca além desta lista:

- Next.js (App Router) + TypeScript + React
- Tailwind, tema escuro, botões de no mínimo 48 px, texto grande
- Better Auth (e-mail e senha), cadastro só por convite
- Neon Postgres + Drizzle
- Zod em todo dado que entra no servidor
- Vitest nas regras puras
- Playwright no viewport de celular (Pixel 7)
- PWA na última etapa (ícone na tela inicial, nome Minha Rotina)
- Textos da interface em português

A primeira conta nasce por `npm run create-superadmin`. Segredos só em `.env.local`. Nunca gravar senha, token ou connection string no código.

Organização:

- `app/`: rotas e telas finas
- `components/`: interface
- `lib/`: regras puras, sem banco e sem tela, com teste Vitest ao lado (`*.test.ts`)
- `server/`: único lugar que acessa o banco; toda ação checa a sessão
- `db/`: schema Drizzle e migrations
- `tests/e2e/`: Playwright

Arquivo com mais de cerca de 200 linhas deve ser dividido. Tela não acessa o banco. Regra de cálculo não fica dentro de componente.

## Papéis e convite

- Superadmin convida admin. Admin convida usuário.
- Link de uso único, expira em 24 horas. Dá para copiar ou enviar no WhatsApp.
- O token (256 bits, base64url) aparece só no link. No banco fica o hash SHA-256.
- Quem abre o link informa nome, e-mail e senha (mínimo 8 caracteres).
- Link expirado, já usado, cancelado ou inexistente mostra: "Convite inválido ou expirado. Peça um novo."
- Cadastro aberto da biblioteca de login fica desligado. Sem o link, não existe conta.
- A tarefa pertence ao filho. O superadmin cria e edita para qualquer usuário. O admin só para quem ele convidou.
- Bloquear um admin impede o login dele e encerra a sessão aberta. O filho continua marcando.
- Excluir um usuário pede confirmação e apaga a conta e as marcações. O admin só exclui os seus. Ninguém exclui a si mesmo.
- Papel e bloqueio são checados no servidor em toda leitura e escrita. Filho não acessa Tarefas nem Sistema. Admin não vê filho de outro admin. Conta bloqueada não entra.

## Telas

Barra de perfil no topo, para todo mundo: foto e nome. Sem foto, a inicial do nome. O toque abre trocar nome, trocar foto e sair. A foto é reduzida no celular (lado maior 512 px) e guardada no Postgres, uma por pessoa. Um usuário não lê a foto de outro.

- **Login.** E-mail e senha. Título: Minha Rotina. Conta bloqueada não entra.
- **Usuário.** Sem barra de baixo. A tela é o dia de hoje. Card grande com o nome da tarefa. **Ver** abre a descrição num popup e fecha. **Feito** passa o card de amarelo para verde. No card verde, **Desfazer** volta para amarelo. No toque que completa a última tarefa do dia, caem confetes feitos no próprio app, sem biblioteca. Desfazer e completar de novo toca outra vez. No dia seguinte, a lista é a daquele dia da semana. Dia sem tarefa: "Nada para hoje."
- **Admin.** Barra de baixo: **Hoje · Tarefas · Perfil**. Em Hoje, seletor Dia, Semana e Mês. Com um filho, a tela já abre nele. Com mais de um, escolhe no topo. Em Tarefas: nome, descrição e os dias Seg, Ter, Qua, Qui, Sex, Sáb, Dom em botões grandes. Salvar já vale. O filho vê a mudança na próxima abertura de Hoje. Em Perfil: convidar e excluir os usuários que ele convidou.
- **Superadmin.** Barra de baixo: **Hoje · Tarefas · Sistema · Perfil**. Hoje e Tarefas enxergam todo mundo. Sistema lista erros (abertos e resolvidos), contas ativas, erros abertos, última gravação bem-sucedida, e Bloquear / Desbloquear admin.

## Regras de domínio

Ficam em `lib/`, sem banco, com Vitest ao lado.

- Semana de segunda a domingo. Fuso `America/Sao_Paulo`. À meia-noite o dia vira.
- A rotina repete nos dias marcados. Cada dia tem a própria marcação. Não há teto de tarefas.
- O filho só marca o dia de hoje. Tarefa de ontem que ficou aberta conta como não feita.
- Mudar nome, descrição ou dias altera o dia de hoje. O que já está feito hoje continua feito. Dias anteriores ficam como foram marcados.
- Dia, semana e mês mostram feitas sobre o total. Nada é gerado à parte no fim do dia.
- O histórico fica guardado. Apagar marcações antigas fica fora desta versão.
- Erro de servidor e de tela vai para `error_log`. Antes de gravar, remover senha, token, cookie, connection string, e-mail e texto de tarefa. Para a pessoa, a tela diz só: "Algo deu errado. Tente de novo." Erro igual (mesma mensagem e mesma rota) soma na mesma linha. Erro com mais de 90 dias é apagado.

## Dados

Toda tabela pessoal tem o id do filho e índice nele. Consulta filtra no servidor: filho pelo próprio id, admin pelos convidados, superadmin pelo conjunto.

- `user`: papel `superadmin | admin | user`, status `active | blocked`, nome, e-mail
- `session`, `account`, `verification`, `rate_limit`: login
- `invite`: papel concedido (`admin` ou `user`), `created_by`, `expires_at`, `used_at`, `used_by`, `revoked_at`, hash do token (único)
- `task`: id do filho, nome, descrição, sete dias, ordem, ativa
- `task_check`: id da tarefa, data, pendente ou feito, `done_at`. Único por tarefa + data
- `profile_photo`: uma por usuário (tipo e bytes)
- `error_log`: data, última vez, contagem, nível, origem, rota, mensagem limpa, stack cortado em 4 KB, resolvido ou aberto. Índice em resolvido + última vez

Datas gravadas em UTC e exibidas em `America/Sao_Paulo`.

## Etapas

Cada etapa termina com lint, typecheck, testes da etapa e os das anteriores verdes. Tela nova é exercitada no viewport de celular.

1. **Base.** Next.js, Tailwind, Neon, Drizzle, Better Auth, comando do superadmin, convite de admin e de usuário, bloquear, tela Sistema. Testes: convite expirado, usado e cancelado é recusado; cadastro sem convite é recusado; bloqueado não entra; filho não abre Sistema; admin não abre Sistema.
2. **Perfil.** Barra com nome e foto, trocar nome, sair. Teste: cada papel vê a própria foto; um usuário não lê a foto do outro.
3. **Tarefas.** Formulário do admin e do superadmin. Testes de regra: o dia da semana certo entra na lista; editar muda o hoje e preserva o passado; admin não grava tarefa em filho de outro admin.
4. **Dia do filho.** Cards, Ver, Feito, Desfazer, confetes e virada do dia. Teste de tela: marcar, desfazer e concluir o dia.
5. **Andamento e exclusão.** Dia, Semana e Mês; excluir o usuário convidado. Testes de feitas/total e de isolamento depois da exclusão.
6. **PWA e fechamento.** Manifest, ícone com o nome Minha Rotina, README. Suíte e2e inteira no Pixel 7.

Fora desta versão: pagamento, notificação, digital, pontuação, limpeza de histórico antigo e biblioteca de confete.

## Ordem de trabalho

- Implementar uma etapa por vez, com os testes da etapa.
- Ao fim de cada etapa: lint, typecheck, Vitest e, quando houver tela, Playwright no celular.
- Banco Neon separado. Não reutilizar banco de outro app.
// Cria a primeira conta (superadmin). Uso: npm run create-superadmin
// Pede nome, e-mail e senha no terminal. Nada fica gravado em arquivo.
import { neon } from "@neondatabase/serverless";
import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { createInterface } from "node:readline/promises";
import * as schema from "../db/schema.ts";
import { signupSchema } from "../lib/schemas.ts";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL não encontrada. Preencha o .env.local.");
  process.exit(1);
}

function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (char: string) => {
      for (const c of char) {
        if (c === "\u0003") process.exit(1);
        if (c === "\r" || c === "\n") {
          stdin.setRawMode?.(false);
          stdin.pause();
          stdin.removeListener("data", onData);
          process.stdout.write("\n");
          resolve(value);
          return;
        }
        if (c === "\u007f" || c === "\b") value = value.slice(0, -1);
        else value += c;
      }
    };
    stdin.on("data", onData);
  });
}

async function main() {
  let { SUPERADMIN_NAME: name, SUPERADMIN_EMAIL: email, SUPERADMIN_PASSWORD: password } = process.env;
  if (!name || !email || !password) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    name = await rl.question("Nome: ");
    email = await rl.question("E-mail: ");
    rl.close();
    password = await askHidden("Senha (mínimo 8 caracteres): ");
  }

  const parsed = signupSchema.safeParse({ name, email, password });
  if (!parsed.success) {
    console.error(parsed.error.issues[0]?.message ?? "Dados inválidos.");
    process.exit(1);
  }

  const db = drizzle(neon(url!), { schema });
  const data = parsed.data;
  const [existing] = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(schema.user.email, data.email))
    .limit(1);
  if (existing) {
    console.error("Já existe uma conta com esse e-mail.");
    process.exit(1);
  }

  const id = crypto.randomUUID();
  await db.batch([
    db.insert(schema.user).values({
      id,
      name: data.name,
      email: data.email,
      role: "superadmin",
      status: "active",
    }),
    db.insert(schema.account).values({
      id: crypto.randomUUID(),
      accountId: id,
      providerId: "credential",
      userId: id,
      password: await hashPassword(data.password),
    }),
  ]);
  console.log(`Superadmin criado: ${data.email}`);
}

main().catch((error) => {
  console.error("Falha ao criar o superadmin:", error instanceof Error ? error.message : error);
  process.exit(1);
});

import { z } from "zod";

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Informe seu nome.").max(80, "Nome muito longo."),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email("E-mail inválido.")),
  password: z
    .string()
    .min(8, "A senha precisa de pelo menos 8 caracteres.")
    .max(128, "Senha muito longa."),
});

export type SignupInput = z.infer<typeof signupSchema>;

export const idSchema = z.string().min(1).max(128);

export const clientErrorSchema = z.object({
  message: z.string().max(2000),
  stack: z.string().max(20000).optional(),
  route: z.string().max(300),
});

export const nameSchema = z.string().trim().min(1, "Informe seu nome.").max(80, "Nome muito longo.");

export const taskSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome da tarefa.").max(80, "Nome muito longo."),
  description: z.string().trim().max(1000, "Descrição muito longa."),
  days: z
    .array(z.coerce.number().int().min(0).max(6))
    .min(1, "Marque ao menos um dia.")
    .transform((days) => [...new Set(days)]),
});

export type TaskInput = z.infer<typeof taskSchema>;

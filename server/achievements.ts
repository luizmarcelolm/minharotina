import { and, asc, between, count, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import {
  evaluateMonth,
  evaluateWeek,
  monthDates,
  monthKey,
  todayEarnsStar,
  weekDates,
  weekKey,
  type AchievementInput,
  type AwardKind,
} from "../lib/achievements";
import type { Actor } from "../lib/permissions";
import type { CheckStatus } from "../lib/tasks";
import { dateInSaoPaulo } from "../lib/week";
import { db, schema } from "./db";
import { toProgressTask } from "./progress";
import { canManageChild, listTasks } from "./tasks";

const { achievement, dayExcuse, profilePhoto, taskCheck, user } = schema;

export type Awards = Record<AwardKind, boolean>;
const NONE: Awards = { star: false, medal: false, trophy: false };

/** Tudo que as regras precisam para o intervalo [from, to], lido numa ida só ao banco. */
async function loadInput(childId: string, today: string, from: string, to: string): Promise<AchievementInput> {
  const [taskRows, checkRows, starRows, excuseRows] = await Promise.all([
    listTasks(childId),
    db
      .select({ taskId: taskCheck.taskId, date: taskCheck.date, status: taskCheck.status })
      .from(taskCheck)
      .where(and(eq(taskCheck.userId, childId), between(taskCheck.date, from, to))),
    db
      .select({ key: achievement.periodKey })
      .from(achievement)
      .where(and(eq(achievement.userId, childId), eq(achievement.kind, "star"), between(achievement.periodKey, from, to))),
    db
      .select({ date: dayExcuse.date })
      .from(dayExcuse)
      .where(and(eq(dayExcuse.userId, childId), between(dayExcuse.date, from, to))),
  ]);
  return {
    today,
    tasks: taskRows.map(toProgressTask),
    checks: checkRows.map((c) => ({ ...c, status: c.status as CheckStatus })),
    stars: new Set(starRows.map((r) => r.key)),
    excused: new Set(excuseRows.map((r) => r.date)),
  };
}

const unique = <T,>(values: T[]) => [...new Set(values)];

/**
 * Põe as conquistas em dia para o filho: a estrela de hoje (some se ele desfez uma tarefa antes
 * da meia-noite) e as medalhas e taças das semanas e meses de hoje e de `extraDates`
 * (por exemplo, um dia abonado depois). Devolve o que foi ganho agora e se o dia está completo.
 */
export async function reconcile(
  childId: string,
  today = dateInSaoPaulo(new Date()),
  extraDates: string[] = [],
): Promise<{ complete: boolean; awards: Awards }> {
  const dates = [today, ...extraDates];
  const weeks = unique(dates.map(weekKey));
  const months = unique(dates.map(monthKey));
  const from = [...weeks, ...months.map((m) => `${m}-01`)].sort()[0];
  const to = [...weeks.map((w) => weekDates(w)[6]), ...months.map((m) => monthDates(m).at(-1)!)].sort().at(-1)!;

  const input = await loadInput(childId, today, from, to);
  const awards: Awards = { ...NONE };
  const stars = new Set(input.stars);

  // Estrela de hoje.
  const complete = todayEarnsStar(today, input.tasks, input.checks);
  if (complete && !stars.has(today)) {
    const [row] = await db
      .insert(achievement)
      .values({ userId: childId, kind: "star", periodKey: today })
      .onConflictDoNothing()
      .returning({ id: achievement.id });
    if (row) awards.star = true;
    stars.add(today);
  } else if (!complete && stars.has(today)) {
    await db
      .delete(achievement)
      .where(and(eq(achievement.userId, childId), eq(achievement.kind, "star"), eq(achievement.periodKey, today)));
    stars.delete(today);
  }

  // Medalhas (semanas) e taças (meses), com a estrela de hoje já contada.
  const evaluated: AchievementInput = { ...input, stars };
  const [medalRows, trophyRows] = await Promise.all([
    db
      .select({ key: achievement.periodKey })
      .from(achievement)
      .where(and(eq(achievement.userId, childId), eq(achievement.kind, "medal"), inArray(achievement.periodKey, weeks))),
    db
      .select({ key: achievement.periodKey })
      .from(achievement)
      .where(and(eq(achievement.userId, childId), eq(achievement.kind, "trophy"), inArray(achievement.periodKey, months))),
  ]);

  const sync = async (kind: "medal" | "trophy", key: string, earned: boolean, has: boolean) => {
    if (earned && !has) {
      const [row] = await db
        .insert(achievement)
        .values({ userId: childId, kind, periodKey: key })
        .onConflictDoNothing()
        .returning({ id: achievement.id });
      if (row) awards[kind] = true;
    } else if (!earned && has) {
      await db
        .delete(achievement)
        .where(and(eq(achievement.userId, childId), eq(achievement.kind, kind), eq(achievement.periodKey, key)));
    }
  };
  await Promise.all([
    ...weeks.map((key) =>
      sync("medal", key, evaluateWeek(key, evaluated).earned, medalRows.some((r) => r.key === key)),
    ),
    ...months.map((key) =>
      sync("trophy", key, evaluateMonth(key, evaluated).earned, trophyRows.some((r) => r.key === key)),
    ),
  ]);
  return { complete, awards };
}

export type AchievementsView = {
  today: string;
  counts: Record<AwardKind, number>;
  /** Segundas-feiras das semanas com medalha, e meses (AAAA-MM) com taça, do mais novo ao mais antigo. */
  medals: string[];
  trophies: string[];
  /** Dias deste mês com estrela e dias abonados. */
  monthStars: string[];
  monthExcused: string[];
};

export async function loadAchievements(childId: string, today = dateInSaoPaulo(new Date())): Promise<AchievementsView> {
  const monthDays = monthDates(monthKey(today));
  const [input, rows, [starCount]] = await Promise.all([
    loadInput(childId, today, monthDays[0], monthDays[monthDays.length - 1]),
    db
      .select({ kind: achievement.kind, key: achievement.periodKey })
      .from(achievement)
      .where(and(eq(achievement.userId, childId), inArray(achievement.kind, ["medal", "trophy"])))
      .orderBy(desc(achievement.periodKey)),
    db
      .select({ n: count() })
      .from(achievement)
      .where(and(eq(achievement.userId, childId), eq(achievement.kind, "star"))),
  ]);

  const medals = rows.filter((r) => r.kind === "medal").map((r) => r.key);
  const trophies = rows.filter((r) => r.kind === "trophy").map((r) => r.key);
  const inMonth = new Set(monthDays);
  return {
    today,
    counts: { star: starCount?.n ?? 0, medal: medals.length, trophy: trophies.length },
    medals,
    trophies,
    monthStars: [...input.stars].filter((d) => inMonth.has(d)).sort(),
    monthExcused: [...input.excused].filter((d) => inMonth.has(d)).sort(),
  };
}

/* ---------- Lista de conquistas da plataforma ---------- */

export type RankingRow = {
  id: string;
  /** Só o primeiro nome. */
  name: string;
  /** Versão da foto (para o navegador recarregar ao trocar); null se não tem foto. */
  photoVersion: number | null;
  /** Aparece na lista de conquistas (o admin liga e desliga). */
  visible: boolean;
  stars: number;
  medals: number;
  trophies: number;
};
/** `enabled`: este filho aparece (e vê) a lista. Desligado, a lista fica vazia para ele. */
export type Ranking = { enabled: boolean; rows: RankingRow[] };

const MAX_ROWS = 50;

/** Totais de cada filho que bate com `where`, do maior para o menor: estrelas, medalhas, taças, nome. */
async function statsRows(where: SQL | undefined, limit: number): Promise<RankingRow[]> {
  const total = (kind: AwardKind) => sql<number>`count(*) filter (where ${achievement.kind} = ${kind})`.mapWith(Number);
  const [stars, medals, trophies] = [total("star"), total("medal"), total("trophy")];
  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      visible: user.rankingVisible,
      photoAt: profilePhoto.updatedAt,
      stars,
      medals,
      trophies,
    })
    .from(user)
    .leftJoin(achievement, eq(achievement.userId, user.id))
    .leftJoin(profilePhoto, eq(profilePhoto.userId, user.id))
    .where(where)
    .groupBy(user.id, user.name, user.rankingVisible, profilePhoto.updatedAt)
    .orderBy(desc(stars), desc(medals), desc(trophies), asc(user.name))
    .limit(limit);
  return rows.map(({ photoAt, name, ...row }) => ({
    ...row,
    name: name.trim().split(/\s+/)[0] ?? name,
    photoVersion: photoAt ? photoAt.getTime() : null,
  }));
}

/**
 * Lista de quem o filho vê: os que participam, do maior para o menor. Sem posição: a lista
 * só ordena, não classifica. Quem foi tirado da lista não aparece nem a vê.
 */
export async function loadRanking(childId: string): Promise<Ranking> {
  const [self] = await db.select({ enabled: user.rankingVisible }).from(user).where(eq(user.id, childId)).limit(1);
  const enabled = self?.enabled ?? true;
  if (!enabled) return { enabled, rows: [] };
  const rows = await statsRows(
    and(eq(user.role, "user"), eq(user.pending, false), eq(user.status, "active"), eq(user.rankingVisible, true)),
    MAX_ROWS,
  );
  return { enabled, rows };
}

/** Lista do admin: os filhos dele, todos, com o estado de cada um (na lista ou fora). */
export async function loadChildrenBoard(childIds: string[]): Promise<RankingRow[]> {
  if (childIds.length === 0) return [];
  return statsRows(inArray(user.id, childIds), MAX_ROWS);
}

/** O admin coloca o filho na lista de conquistas ou o tira dela. */
export async function setRanking(actor: Actor, childId: string, enabled: boolean): Promise<boolean> {
  if (!(await canManageChild(actor, childId))) return false;
  await db.update(user).set({ rankingVisible: enabled }).where(eq(user.id, childId));
  return true;
}

/* ---------- Abono ---------- */

/** Dias abonados no intervalo, com o motivo. */
export async function excusesInRange(childId: string, from: string, to: string): Promise<Record<string, string>> {
  const rows = await db
    .select({ date: dayExcuse.date, reason: dayExcuse.reason })
    .from(dayExcuse)
    .where(and(eq(dayExcuse.userId, childId), between(dayExcuse.date, from, to)));
  return Object.fromEntries(rows.map((r) => [r.date, r.reason]));
}

export async function getExcuse(childId: string, date: string): Promise<{ reason: string } | null> {
  const [row] = await db
    .select({ reason: dayExcuse.reason })
    .from(dayExcuse)
    .where(and(eq(dayExcuse.userId, childId), eq(dayExcuse.date, date)))
    .limit(1);
  return row ?? null;
}

/** O admin abona o dia do filho (imprevisto). Refaz as medalhas e taças que dependem dele. */
export async function excuseDay(actor: Actor, childId: string, date: string, reason: string): Promise<boolean> {
  if (!(await canManageChild(actor, childId))) return false;
  await db
    .insert(dayExcuse)
    .values({ userId: childId, date, reason, createdBy: actor.id })
    .onConflictDoUpdate({ target: [dayExcuse.userId, dayExcuse.date], set: { reason, createdBy: actor.id } });
  await reconcile(childId, dateInSaoPaulo(new Date()), [date]);
  return true;
}

export async function removeExcuse(actor: Actor, childId: string, date: string): Promise<boolean> {
  if (!(await canManageChild(actor, childId))) return false;
  await db.delete(dayExcuse).where(and(eq(dayExcuse.userId, childId), eq(dayExcuse.date, date)));
  await reconcile(childId, dateInSaoPaulo(new Date()), [date]);
  return true;
}



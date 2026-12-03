import type { AchievementsView as View, Ranking } from "@/server/achievements";
import { DAY_LABELS, weekdayOf } from "@/lib/week";
import { monthDates } from "@/lib/achievements";
import { AwardIcon } from "./AwardIcons";
import { RankingToggle } from "./RankingToggle";

const monthName = (key: string) =>
  new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${key}-01T00:00:00Z`));
const shortDate = (date: string) => `${date.slice(8)}/${date.slice(5, 7)}`;

function Bar({ value, total }: { value: number; total: number }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-slate-800" aria-hidden="true">
      <div className="h-full rounded-full bg-green-500" style={{ width: `${total > 0 ? (value / total) * 100 : 0}%` }} />
    </div>
  );
}

type Goal = { kind: "star" | "medal" | "trophy"; title: string; text: string; value: number; total: number; earned: boolean };

function GoalRow({ goal }: { goal: Goal }) {
  return (
    <li className="flex items-center gap-3">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-slate-800">
        <AwardIcon kind={goal.kind} className="size-8" locked={!goal.earned} />
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-semibold">{goal.title}</p>
        <p className={`text-sm ${goal.earned ? "text-green-400" : "text-slate-400"}`}>{goal.text}</p>
        {!goal.earned && goal.total > 0 && <Bar value={goal.value} total={goal.total} />}
      </div>
    </li>
  );
}

function periodGoal(kind: "medal" | "trophy", p: View["week"], done: string, noun: string, minStars: number): Goal {
  const total = p.stars + p.failed + p.remaining;
  let text: string;
  if (p.earned) text = done;
  else if (p.failed > 0) text = `Teve falha ${noun}: sem ${kind === "medal" ? "medalha" : "taça"} desta vez.`;
  else if (p.stars + p.remaining < minStars) text = `Precisa de pelo menos ${minStars} dias com estrela.`;
  else text = `${p.stars} de ${total} dias com estrela`;
  return { kind, title: kind === "medal" ? "Medalha da semana" : "Taça do mês", text, value: p.stars, total, earned: p.earned };
}

function MonthStars({ view }: { view: View }) {
  const dates = monthDates(view.today.slice(0, 7));
  const stars = new Set(view.monthStars);
  const excused = new Set(view.monthExcused);
  return (
    <div>
      <div className="mb-1 grid grid-cols-7 gap-1 text-center text-xs text-slate-400">
        {DAY_LABELS.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <ul className="grid grid-cols-7 gap-1">
        {Array.from({ length: weekdayOf(dates[0]) }, (_, i) => (
          <li key={`b${i}`} aria-hidden="true" />
        ))}
        {dates.map((date) => {
          const star = stars.has(date);
          const label = star ? "estrela" : excused.has(date) ? "abonado" : date > view.today ? "ainda não chegou" : "sem estrela";
          return (
            <li
              key={date}
              aria-label={`Dia ${Number(date.slice(8))}: ${label}`}
              className={`flex aspect-square flex-col items-center justify-center rounded-lg text-xs ${
                date === view.today ? "ring-2 ring-white" : ""
              } ${excused.has(date) && !star ? "bg-sky-950 text-sky-200" : "bg-slate-900 text-slate-500"}`}
            >
              {star ? <AwardIcon kind="star" className="size-6" /> : <span className="text-sm font-semibold">{Number(date.slice(8))}</span>}
              <span className="text-[10px] leading-none">{star ? Number(date.slice(8)) : excused.has(date) ? "abon." : ""}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Shelf({ title, kind, keys, empty, label }: { title: string; kind: "medal" | "trophy"; keys: string[]; empty: string; label: (key: string) => string }) {
  return (
    <section className="card space-y-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {keys.length === 0 ? (
        <div className="flex items-center gap-3 text-slate-400">
          <AwardIcon kind={kind} className="size-10" locked />
          <p>{empty}</p>
        </div>
      ) : (
        <ul className="grid grid-cols-3 gap-3">
          {keys.map((key) => (
            <li key={key} className="flex flex-col items-center gap-1 rounded-xl bg-slate-900 p-3 text-center">
              <AwardIcon kind={kind} className="size-12" />
              <span className="text-xs text-slate-300">{label(key)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const MEDAL_TONE = ["text-yellow-300", "text-slate-300", "text-orange-300"];

function RankingCard({ ranking, highlightId }: { ranking: Ranking; highlightId: string }) {
  // Empate divide a mesma posição.
  const positions = ranking.rows.map((row) => ranking.rows.findIndex((other) => other.stars === row.stars) + 1);
  return (
    <ol className="space-y-2">
      {ranking.rows.map((row, index) => {
        const position = positions[index];
        const me = row.id === highlightId;
        return (
          <li
            key={row.id}
            data-ranking-row={row.id}
            className={`flex items-center gap-3 rounded-xl p-3 ${me ? "border-2 border-blue-500 bg-slate-900" : "bg-slate-900"}`}
          >
            <span className={`w-8 text-center text-xl font-bold ${MEDAL_TONE[position - 1] ?? "text-slate-500"}`}>{position}º</span>
            <span className="min-w-0 flex-1 truncate font-semibold">{row.name}</span>
            <span className="flex items-center gap-1 font-bold">
              <AwardIcon kind="star" className="size-5" />
              {row.stars}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function AchievementsView({
  view,
  ranking,
  childId,
  isAdmin,
}: {
  view: View;
  ranking: Ranking | null;
  childId: string;
  isAdmin: boolean;
}) {
  const left = view.todayTotal - view.todayDone;
  const goals: Goal[] = [
    {
      kind: "star",
      title: "Estrela de hoje",
      text:
        view.todayTotal === 0
          ? "Sem tarefas hoje."
          : left === 0
            ? "Conquistada!"
            : `Faltam ${left} ${left === 1 ? "tarefa" : "tarefas"}`,
      value: view.todayDone,
      total: view.todayTotal,
      earned: view.todayTotal > 0 && left === 0,
    },
    periodGoal("medal", view.week, "Conquistada!", "nesta semana", 3),
    periodGoal("trophy", view.month, "Conquistada!", "neste mês", 8),
  ];

  return (
    <div className="space-y-4">
      <section className="card">
        <ul className="grid grid-cols-3 gap-2 text-center">
          {([
            ["star", "Estrelas", view.counts.star],
            ["medal", "Medalhas", view.counts.medal],
            ["trophy", "Taças", view.counts.trophy],
          ] as const).map(([kind, label, n]) => (
            <li key={kind} className="flex flex-col items-center gap-1">
              <AwardIcon kind={kind} className="size-12" locked={n === 0} />
              <span data-testid={`count-${kind}`} className="text-3xl font-bold">
                {n}
              </span>
              <span className="text-sm text-slate-400">{label}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card space-y-4">
        <h2 className="text-xl font-semibold">Metas</h2>
        <ul className="space-y-4">
          {goals.map((goal) => (
            <GoalRow key={goal.kind} goal={goal} />
          ))}
        </ul>
      </section>

      <section className="card space-y-3">
        <h2 className="text-xl font-semibold capitalize">{monthName(view.today.slice(0, 7))}</h2>
        <MonthStars view={view} />
      </section>

      <Shelf title="Medalhas" kind="medal" keys={view.medals} empty="Complete uma semana sem nenhuma falha." label={(key) => `Semana de ${shortDate(key)}`} />
      <Shelf title="Taças" kind="trophy" keys={view.trophies} empty="Complete um mês sem nenhuma falha." label={(key) => monthName(key)} />

      {ranking && (isAdmin || ranking.enabled) && (
        <section className="card space-y-3">
          <h2 className="text-xl font-semibold">Ranking do mês</h2>
          {ranking.enabled ? (
            ranking.rows.length > 0 ? (
              <RankingCard ranking={ranking} highlightId={childId} />
            ) : (
              <p className="text-slate-400">Ninguém tem estrelas ainda.</p>
            )
          ) : (
            <p className="text-slate-400">O ranking está desligado: os filhos não o veem.</p>
          )}
          {isAdmin && <RankingToggle childId={childId} enabled={ranking.enabled} />}
        </section>
      )}
    </div>
  );
}

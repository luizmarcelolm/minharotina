import { initialOf } from "@/lib/photo";
import type { AchievementsView as View, Ranking, RankingRow } from "@/server/achievements";
import { DAY_LABELS, weekdayOf } from "@/lib/week";
import { monthDates } from "@/lib/achievements";
import { AwardIcon } from "./AwardIcons";

const monthName = (key: string) =>
  new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${key}-01T00:00:00Z`));
const shortDate = (date: string) => `${date.slice(8)}/${date.slice(5, 7)}`;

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

function ParticipantPhoto({ row }: { row: RankingRow }) {
  if (row.photoVersion !== null) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/api/foto/participante/${row.id}?v=${row.photoVersion}`}
        alt=""
        className="size-14 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xl font-bold text-white">
      {initialOf(row.name)}
    </span>
  );
}

/**
 * Um cartão por filho, um embaixo do outro: foto, nome ao lado e, embaixo do nome, estrelas,
 * medalhas e taças. Ordena, mas não numera. Para o admin, quem está fora da lista aparece apagado.
 */
function ParticipantList({ rows, highlightId, isAdmin }: { rows: RankingRow[]; highlightId: string; isAdmin: boolean }) {
  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li
          key={row.id}
          data-ranking-row={row.id}
          className={`flex items-center gap-3 rounded-2xl bg-slate-900 p-2.5 ${
            row.id === highlightId && !isAdmin ? "border-2 border-blue-500" : "border-2 border-transparent"
          }`}
        >
          <div className={`flex min-w-0 flex-1 items-center gap-3 ${isAdmin && !row.visible ? "opacity-50" : ""}`}>
            <ParticipantPhoto row={row} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{row.name}</p>
              <div className="mt-1 flex gap-4">
                {([
                  ["star", row.stars, "estrelas"],
                  ["medal", row.medals, "medalhas"],
                  ["trophy", row.trophies, "taças"],
                ] as const).map(([kind, n, label]) => (
                  <span key={kind} aria-label={`${n} ${label}`} className="flex items-center gap-1 text-sm font-bold">
                    <AwardIcon kind={kind} className="size-5" locked={n === 0} />
                    {n}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function AchievementsView({
  view,
  ranking,
  board,
  childId,
  isAdmin,
}: {
  view: View;
  /** O que o filho vê (só usado fora do admin). */
  ranking: Ranking;
  /** Os filhos do admin, todos, com a chave de entrar na lista. */
  board: RankingRow[];
  childId: string;
  isAdmin: boolean;
}) {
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

      <section className="card space-y-3">
        <h2 className="text-xl font-semibold capitalize">{monthName(view.today.slice(0, 7))}</h2>
        <MonthStars view={view} />
      </section>

      <Shelf title="Medalhas" kind="medal" keys={view.medals} empty="Complete uma semana sem nenhuma falha." label={(key) => `Semana de ${shortDate(key)}`} />
      <Shelf title="Taças" kind="trophy" keys={view.trophies} empty="Complete um mês sem nenhuma falha." label={(key) => monthName(key)} />

      {(isAdmin || ranking.enabled) && (
        <section className="card space-y-3">
          <h2 className="text-xl font-semibold">Participantes</h2>
          {isAdmin && <p className="text-sm text-slate-400">Seus filhos. Quem está fora da lista aparece apagado.</p>}
          {(isAdmin ? board : ranking.rows).length > 0 ? (
            <ParticipantList rows={isAdmin ? board : ranking.rows} highlightId={childId} isAdmin={isAdmin} />
          ) : (
            <p className="text-slate-400">Ainda não há participantes.</p>
          )}
        </section>
      )}
    </div>
  );
}

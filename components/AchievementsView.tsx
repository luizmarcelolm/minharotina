import { initialOf } from "@/lib/photo";
import type { AchievementsView as View, Ranking, RankingRow } from "@/server/achievements";
import { DAY_LABELS, weekdayOf } from "@/lib/week";
import { monthDates } from "@/lib/achievements";
import { AwardIcon } from "./AwardIcons";
import { RankingToggle } from "./RankingToggle";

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
        className="size-16 rounded-full object-cover"
      />
    );
  }
  return (
    <span aria-hidden="true" className="flex size-16 items-center justify-center rounded-full bg-blue-600 text-2xl font-bold text-white">
      {initialOf(row.name)}
    </span>
  );
}

/** Um cartão por filho: foto, nome e, embaixo, estrelas, medalhas e taças. Ordena, mas não numera. */
function ParticipantList({ ranking, highlightId }: { ranking: Ranking; highlightId: string }) {
  return (
    <ul className="grid grid-cols-2 gap-3">
      {ranking.rows.map((row) => (
        <li
          key={row.id}
          data-ranking-row={row.id}
          className={`flex flex-col items-center gap-2 rounded-2xl bg-slate-900 p-3 ${
            row.id === highlightId ? "border-2 border-blue-500" : "border-2 border-transparent"
          }`}
        >
          <ParticipantPhoto row={row} />
          <span className="max-w-full truncate font-semibold">{row.name}</span>
          <div className="flex w-full justify-around">
            {([
              ["star", row.stars, "estrelas"],
              ["medal", row.medals, "medalhas"],
              ["trophy", row.trophies, "taças"],
            ] as const).map(([kind, n, label]) => (
              <span key={kind} aria-label={`${n} ${label}`} className="flex flex-col items-center gap-0.5">
                <AwardIcon kind={kind} className="size-6" locked={n === 0} />
                <span className="text-sm font-bold">{n}</span>
              </span>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function AchievementsView({
  view,
  ranking,
  childId,
  childName,
  isAdmin,
}: {
  view: View;
  ranking: Ranking;
  childId: string;
  childName: string;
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
          {ranking.enabled ? (
            ranking.rows.length > 0 ? (
              <ParticipantList ranking={ranking} highlightId={childId} />
            ) : (
              <p className="text-slate-400">Ainda não há participantes.</p>
            )
          ) : (
            <p className="text-slate-400">Este filho não aparece na lista e também não a vê.</p>
          )}
          {isAdmin && <RankingToggle childId={childId} childName={childName} enabled={ranking.enabled} />}
        </section>
      )}
    </div>
  );
}

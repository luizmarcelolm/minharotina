import { DayList } from "@/components/DayList";
import { dateInSaoPaulo } from "@/lib/week";
import { getDay } from "@/server/day";
import { requirePageUser } from "@/server/session";

export default async function HojePage() {
  const user = await requirePageUser();

  if (user.role !== "user") {
    return (
      <>
        <h1 className="text-3xl font-bold">Hoje</h1>
        <p className="card">O acompanhamento chega nas próximas etapas.</p>
      </>
    );
  }

  const items = await getDay(user.id, dateInSaoPaulo(new Date()));
  return (
    <>
      <h1 className="text-3xl font-bold">Hoje</h1>
      <DayList items={items} />
    </>
  );
}

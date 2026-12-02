import Link from "next/link";
import type { Period } from "@/lib/progress";

const OPTIONS: { value: Period; label: string }[] = [
  { value: "dia", label: "Dia" },
  { value: "semana", label: "Semana" },
  { value: "mes", label: "Mês" },
];

export function PeriodTabs({ period, childId }: { period: Period; childId: string }) {
  return (
    <nav aria-label="Período" className="grid grid-cols-3 gap-2">
      {OPTIONS.map((option) => (
        <Link
          key={option.value}
          href={`/hoje?${new URLSearchParams({ filho: childId, periodo: option.value })}`}
          aria-current={option.value === period ? "page" : undefined}
          className={`flex min-h-12 items-center justify-center rounded-xl font-semibold ${
            option.value === period ? "bg-amber-500 text-slate-950" : "bg-slate-800 text-slate-300"
          }`}
        >
          {option.label}
        </Link>
      ))}
    </nav>
  );
}

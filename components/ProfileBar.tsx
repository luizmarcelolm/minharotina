import { initialOf } from "@/lib/photo";

type Props = { name: string; photoVersion: number | null };

export function Avatar({ name, photoVersion }: Props) {
  if (photoVersion !== null) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={`/api/foto?v=${photoVersion}`} alt="" className="size-10 rounded-full object-cover" />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex size-10 items-center justify-center rounded-full bg-amber-500 text-lg font-bold text-slate-950"
    >
      {initialOf(name)}
    </span>
  );
}

export function ProfileBar({ name, photoVersion }: Props) {
  return (
    <header className="flex min-h-12 items-center gap-3 px-4 py-2">
      <Avatar name={name} photoVersion={photoVersion} />
      <span className="text-lg font-semibold">{name}</span>
    </header>
  );
}

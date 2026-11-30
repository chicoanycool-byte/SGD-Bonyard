import Link from "next/link";
import { ChevronRight, LucideIcon } from "lucide-react";

type SummaryCardProps = {
  icon: LucideIcon;
  iconBg: string; // clase de fondo de color de la tarjeta, ej. "bg-brand-teal"
  label: string;
  value: number | string;
  href: string;
  linkLabel: string;
};

export default function SummaryCard({
  icon: Icon,
  iconBg,
  label,
  value,
  href,
  linkLabel,
}: SummaryCardProps) {
  return (
    <div className={`relative overflow-hidden rounded-xl p-5 flex flex-col gap-4 text-white shadow-sm ${iconBg}`}>
      <div className="absolute inset-0 bg-gradient-to-br from-white/15 to-black/10 pointer-events-none" />
      <div className="relative flex items-center gap-3">
        <div className="h-10 w-10 rounded-full bg-white/25 flex items-center justify-center text-white">
          <Icon size={18} strokeWidth={2} />
        </div>
        <p className="text-sm text-white/90 leading-snug">{label}</p>
      </div>
      <p className="relative text-3xl font-semibold text-white">{value}</p>
      <Link
        href={href}
        className="relative inline-flex items-center gap-1 text-xs font-medium text-white/90 hover:underline"
      >
        {linkLabel}
        <ChevronRight size={14} />
      </Link>
    </div>
  );
}

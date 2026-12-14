import Link from "next/link";
import type { ReactNode } from "react";
import { PrintButton } from "@/components/promotion/print-button";
import { buttonClass } from "@/components/ui/button-class";
import { pageTitleClass } from "@/components/ui/form-styles";
import { DEMO_LABEL } from "@/lib/schemas/panel-demo";

const linkClass = buttonClass({ variant: "outline", size: "md" });

export function DemoSheet({ title, returnHref, children }: {
  title: string;
  returnHref: string;
  children: ReactNode;
}) {
  return (
    <article data-testid="demo-sheet" className="owner-summary space-y-5 print:space-y-3">
      <header className="space-y-2">
        <p className="w-fit rounded-lg bg-primary-soft px-3 py-2 text-sm font-bold text-primary-strong print:border">
          Data simulasi
        </p>
        <h1 className={pageTitleClass}>{title}</h1>
        <p className="text-sm text-ink-2">{DEMO_LABEL}</p>
      </header>
      {children ?? (
        <p role="alert" className="text-sm font-semibold text-error-ink">
          Contoh belum bisa ditampilkan. Kembali ke panel dan buka demo dari tautan yang tersedia.
        </p>
      )}
      <nav aria-label="Pilihan demo" className="flex flex-wrap gap-3 print:hidden">
        <Link href={returnHref} prefetch={false} className={linkClass}>Kembali ke data usaha</Link>
        {children && <PrintButton label="Cetak / simpan PDF" />}
      </nav>
    </article>
  );
}

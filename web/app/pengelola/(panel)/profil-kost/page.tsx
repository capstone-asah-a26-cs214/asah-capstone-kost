import Link from "next/link";
import { DocumentSuspense as Suspense } from "@/components/ui/document-suspense";
import { AdminGate } from "@/components/panel/admin-gate";
import { KostProfileForm } from "@/components/panel/kost-profile-form";
import { LoadFailed } from "@/components/rooms/load-failed";
import { pageTitleClass } from "@/components/ui/form-styles";
import { KOST_PROFILE_PAGE_TITLE, KOST_PROFILE_ROUTE, todayWib, type StoredKostProfile } from "@/lib/schemas/kost-profile";
import { AppError } from "@/lib/server/errors";
import { getKostProfile } from "@/lib/server/kost-profile";

// /pengelola/profil-kost (price-prediction Tahap 2, keputusan pemilik repo
// 2 Desember 2026). Manager-only page checked via AdminGate inside Suspense.
// Never exposed publicly and never calls kost-ml.

export default function KostProfilePage() {
  return (
    <Suspense fallback={<KostProfileLoading />}>
      <AdminGate>{() => <KostProfileSection />}</AdminGate>
    </Suspense>
  );
}

function KostProfileLoading() {
  return (
    <p role="status" className="text-sm text-ink-2">
      Memuat profil kost…
    </p>
  );
}

async function KostProfileSection() {
  let profile: StoredKostProfile | null;
  try {
    profile = await getKostProfile();
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return (
        <LoadFailed
          title="Profil kost belum bisa dimuat"
          message={error.message}
          retryHref={KOST_PROFILE_ROUTE}
        />
      );
    }
    throw error;
  }

  return (
    <div className="space-y-5">
      <Link
        href="/pengelola"
        className="inline-flex min-h-11 items-center text-base font-semibold text-primary underline underline-offset-4 hover:text-primary-strong"
      >
        Kembali ke ringkasan
      </Link>

      <header className="space-y-1.5">
        <h1 className={pageTitleClass}>{KOST_PROFILE_PAGE_TITLE}</h1>
        <p className="text-sm text-ink-2">
          Isian umum kost untuk membantu menghitung perkiraan harga pasar kamar di halaman edit kamar. Data di sini hanya
          tampil di panel pengelola dan tidak mengubah katalog publik.
        </p>
      </header>

      <KostProfileForm initial={profile} today={todayWib()} />
    </div>
  );
}

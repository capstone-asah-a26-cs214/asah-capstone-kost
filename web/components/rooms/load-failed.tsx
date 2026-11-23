// The failure view of a manager's page whose room data could not be read
// (room-management R1.6, design "Error Handling"). It says what happened and
// offers a retry, and shows no room data.

type Props = { title: string; message: string; retryHref: string };

export function LoadFailed({ title, message, retryHref }: Props) {
  return (
    <section role="alert" className="rounded-2xl border border-card-line bg-surface p-4 text-error-ink">
      <h1 className="text-lg font-bold">{title}</h1>
      <p className="mt-2 text-sm text-ink">{message}</p>
      {/* A plain link, so the retry is a full new request. */}
      <a
        href={retryHref}
        className="mt-3 inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-base font-semibold text-ink"
      >
        Muat ulang
      </a>
    </section>
  );
}

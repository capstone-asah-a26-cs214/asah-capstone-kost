// The failure view of a manager's page whose room data could not be read
// (room-management R1.6, design "Error Handling"). It says what happened and
// offers a retry, and shows no room data.

type Props = { title: string; message: string; retryHref: string };

export function LoadFailed({ title, message, retryHref }: Props) {
  return (
    <section role="alert" className="rounded border border-red-300 bg-red-50 p-4">
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-neutral-800">{message}</p>
      {/* A plain link, so the retry is a full new request. */}
      <a
        href={retryHref}
        className="mt-3 inline-flex min-h-11 items-center rounded border border-neutral-500 px-4 text-base font-medium"
      >
        Muat ulang
      </a>
    </section>
  );
}

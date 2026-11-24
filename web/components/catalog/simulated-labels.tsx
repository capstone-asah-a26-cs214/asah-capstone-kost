import { SIMULATED_DATA_LABEL, SIMULATED_STATUS_LABEL } from "@/lib/room-format";

// The simulation labels of a public room on the card and the room page
// (public-catalog R6.1; project-foundation 7.5), in simulated-bg and
// simulated-ink, with the wording of lib/room-format.ts. Simulated data and a
// simulated status are labelled separately; a room with neither gets nothing.

type Props = { isDataSimulated: boolean; isStatusSimulated: boolean };

export function SimulatedLabels({ isDataSimulated, isStatusSimulated }: Props) {
  if (!isDataSimulated && !isStatusSimulated) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {isDataSimulated && <SimulatedLabel text={SIMULATED_DATA_LABEL} />}
      {isStatusSimulated && <SimulatedLabel text={SIMULATED_STATUS_LABEL} />}
    </div>
  );
}

function SimulatedLabel({ text }: { text: string }) {
  return (
    <span
      data-testid="simulated-label"
      className="inline-flex rounded-lg bg-simulated-bg px-2.5 py-1 text-[12px] leading-tight font-semibold text-simulated-ink"
    >
      {text}
    </span>
  );
}

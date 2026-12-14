"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { simulateRoomPriceAction } from "@/app/pengelola/(panel)/actions";
import { outlineToneClass } from "@/components/ui/form-styles";
import { callAction } from "@/lib/action-client";
import {
  formatPriceDelta,
  formatPriceRange,
  formatSubdistrictComparison,
  PRICE_ESTIMATE_DISCLAIMER,
  PRICE_ESTIMATE_INCOMPLETE_TITLE,
  PRICE_ESTIMATE_INTERNAL_LABEL,
  PRICE_ESTIMATE_TITLE,
  PRICE_ESTIMATE_UNAVAILABLE_TEXT,
  PRICE_POSITION_LABELS,
  PRICE_SIMULATION_NOTE,
  PRICE_SIMULATION_RESET_LABEL,
  PRICE_SIMULATION_SUBTITLE,
  PRICE_SIMULATION_TITLE,
  roundPriceToNearest5000,
  SIMULATION_TOGGLE_OPTIONS,
  type MlPricePrediction,
  type PricePosition,
  type RoomPriceEstimateResult,
  type SimulationToggleKey,
  type SimulationToggleState,
} from "@/lib/price-estimate";
import {
  formatMonthlyPrice,
  formatRupiah,
  PRICE_NOT_FILLED_LABEL,
  SIMULATED_SHORT_LABEL,
} from "@/lib/room-format";
import { Notice } from "./notice";

// Manager-only market price estimate card + what-if simulation on
// /pengelola/kamar/[code] (price-prediction Tahap 2). Never rendered on public
// pages and never writes to Firestore.

type Props = {
  code: string;
  monthlyPrice: number | null;
  isSimulated: boolean;
  initial: RoomPriceEstimateResult;
  children?: ReactNode;
};

function sameToggles(a: SimulationToggleState, b: SimulationToggleState): boolean {
  return (
    a.hasAc === b.hasAc &&
    a.private_bathroom === b.private_bathroom &&
    a.hot_water === b.hot_water &&
    a.tv === b.tv &&
    a.car_parking === b.car_parking
  );
}

function positionBadgeClass(position: PricePosition): string {
  switch (position) {
    case "within":
      return "bg-status-available-bg text-status-available-ink border-status-available-line";
    case "below":
    case "above":
      return "bg-status-unconfirmed-bg text-status-unconfirmed-ink border-status-unconfirmed-line";
    case "no_official_price":
      return "bg-page text-ink-2 border-card-line";
  }
}

export function PriceEstimateCard({ code, monthlyPrice, isSimulated, initial, children }: Props) {
  return (
    // panel-figma-v4 R13.1 ([turunan PF25]; Figma 28:438): a white card of
    // the edit page, labelled "Internal": the estimate is never a price for
    // the catalogue.
    <section
      aria-labelledby="room-price-estimate-heading"
      data-testid="price-estimate-card"
      data-edit-section="price"
      className="space-y-3 rounded-2xl border border-card-line bg-surface p-4 lg:p-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="room-price-estimate-heading" className="text-[16px] leading-6 font-semibold text-ink">
          {PRICE_ESTIMATE_TITLE}
        </h2>
        <span
          data-testid="price-estimate-internal"
          className="inline-flex items-center rounded-full bg-primary-soft px-2.5 py-0.5 text-[12px] leading-4 font-semibold text-primary-strong"
        >
          {PRICE_ESTIMATE_INTERNAL_LABEL}
        </span>
        {isSimulated && (
          <span
            data-testid="price-estimate-simulated-badge"
            className="inline-flex items-center rounded-full border border-status-unconfirmed-line bg-status-unconfirmed-bg px-2.5 py-0.5 text-xs font-semibold text-status-unconfirmed-ink"
          >
            {SIMULATED_SHORT_LABEL}
          </span>
        )}
      </div>

      {initial.status === "incomplete" && (
        <div
          data-testid="price-estimate-incomplete"
          className="space-y-3 rounded-xl border border-card-line bg-page p-3"
        >
          <p className="text-base font-semibold text-ink">{PRICE_ESTIMATE_INCOMPLETE_TITLE}</p>
          <p className="text-sm text-ink-2">Lengkapi isian berikut terlebih dahulu:</p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-ink">
            {initial.missing.map((item) => (
              <li key={item.field}>
                {item.href === null ? (
                  <span>{item.label}</span>
                ) : item.href.startsWith("#") ? (
                  <a
                    href={item.href}
                    className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4 hover:text-primary-strong"
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link
                    href={item.href}
                    className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4 hover:text-primary-strong"
                  >
                    {item.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {initial.status === "unavailable" && (
        <div
          data-testid="price-estimate-unavailable"
          className="space-y-2 rounded-xl border border-card-line bg-page p-3"
        >
          <p className="text-base font-semibold text-ink">{PRICE_ESTIMATE_UNAVAILABLE_TEXT}</p>
          <p className="text-sm text-ink-2">
            Pengelolaan status, data kamar, dan foto tetap bisa dipakai seperti biasa.
          </p>
        </div>
      )}

      {initial.status === "ready" && (
        <ReadyPriceEstimate
          code={code}
          monthlyPrice={monthlyPrice}
          basePrediction={initial.prediction}
          basePosition={initial.position}
          initialToggles={initial.initialToggles}
        />
      )}
      {children}
    </section>
  );
}

type ReadyProps = {
  code: string;
  monthlyPrice: number | null;
  basePrediction: MlPricePrediction;
  basePosition: PricePosition;
  initialToggles: SimulationToggleState;
};

function ReadyPriceEstimate({
  code,
  monthlyPrice,
  basePrediction,
  basePosition,
  initialToggles,
}: ReadyProps) {
  const [toggles, setToggles] = useState<SimulationToggleState>(initialToggles);
  const [simPrediction, setSimPrediction] = useState<MlPricePrediction | null>(null);
  const [simPosition, setSimPosition] = useState<PricePosition | null>(null);
  const [simStatus, setSimStatus] = useState<"idle" | "loading" | "error">("idle");
  const [simError, setSimError] = useState("");
  const requestSeq = useRef(0);

  const isModified = !sameToggles(toggles, initialToggles);
  const activePrediction = isModified && simPrediction ? simPrediction : basePrediction;
  const activePosition = isModified && simPosition ? simPosition : basePosition;

  async function applyToggles(next: SimulationToggleState) {
    setToggles(next);
    const seq = ++requestSeq.current;
    if (sameToggles(next, initialToggles)) {
      setSimPrediction(null);
      setSimPosition(null);
      setSimStatus("idle");
      setSimError("");
      return;
    }
    setSimStatus("loading");
    setSimError("");
    const result = await callAction(simulateRoomPriceAction, { code, overrides: next });
    if (seq !== requestSeq.current) return;
    if (!result.ok) {
      setSimStatus("error");
      setSimError(result.error.message);
      return;
    }
    if (result.data.status !== "ready") {
      setSimStatus("error");
      setSimError(PRICE_ESTIMATE_UNAVAILABLE_TEXT);
      return;
    }
    setSimPrediction(result.data.prediction);
    setSimPosition(result.data.position);
    setSimStatus("idle");
  }

  function handleToggle(key: SimulationToggleKey) {
    void applyToggles({ ...toggles, [key]: !toggles[key] });
  }

  return (
    <div
      data-testid="price-estimate-ready"
      data-model-version={activePrediction.modelVersion}
      className="space-y-4 rounded-xl border border-card-line bg-page p-3"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <p className="text-xs font-semibold tracking-wide text-ink-3 uppercase">
            {isModified && simPrediction ? "Kisaran hasil simulasi" : "Kisaran harga pasar"}
          </p>
          <p data-testid="price-estimate-range" className="text-lg font-bold text-ink">
            {formatPriceRange(activePrediction.lowerBound, activePrediction.upperBound)}
          </p>
          <p data-testid="price-estimate-midpoint" className="text-xs text-ink-2">
            Perkiraan tengah: {formatRupiah(roundPriceToNearest5000(activePrediction.predictedPrice))} per bulan ·{" "}
            {formatSubdistrictComparison(activePrediction.resolvedSubdistrict)}
          </p>
        </div>

        <div className="space-y-1.5 sm:border-l sm:border-card-line sm:pl-3">
          <p className="text-xs font-semibold tracking-wide text-ink-3 uppercase">Harga resmi kamar</p>
          <p data-testid="price-estimate-official" className="text-base font-bold text-ink">
            {monthlyPrice === null ? PRICE_NOT_FILLED_LABEL : formatMonthlyPrice(monthlyPrice)}
          </p>
          <span
            data-testid="price-estimate-position"
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${positionBadgeClass(activePosition)}`}
          >
            {PRICE_POSITION_LABELS[activePosition]}
          </span>
        </div>
      </div>

      {isModified && simPrediction && (
        <div
          data-testid="price-simulation-delta"
          className="rounded-xl border border-card-line bg-page px-3 py-2.5 text-sm"
        >
          <p className="font-semibold text-ink">
            Perubahan perkiraan:{" "}
            <span>{formatPriceDelta(basePrediction.predictedPrice, simPrediction.predictedPrice)}</span>
          </p>
          <p className="text-xs text-ink-2">
            Dari kisaran kondisi kamar saat ini:{" "}
            {formatPriceRange(basePrediction.lowerBound, basePrediction.upperBound)}
          </p>
        </div>
      )}

      <div className="space-y-1">
        <p data-testid="price-estimate-disclaimer" className="text-xs text-ink-2">
          {PRICE_ESTIMATE_DISCLAIMER}
        </p>
        <p data-testid="price-estimate-model-version" className="text-xs text-ink-3">
          versi model {activePrediction.modelVersion}
        </p>
      </div>

      <div className="space-y-3 border-t border-card-line pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-ink">{PRICE_SIMULATION_TITLE}</h3>
          {isModified && (
            <button
              type="button"
              onClick={() => void applyToggles(initialToggles)}
              className={`inline-flex min-h-11 items-center rounded-xl px-3 text-xs font-semibold ${outlineToneClass}`}
            >
              {PRICE_SIMULATION_RESET_LABEL}
            </button>
          )}
        </div>
        <p className="text-xs text-ink-2">{PRICE_SIMULATION_SUBTITLE}</p>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {SIMULATION_TOGGLE_OPTIONS.map((option) => (
            <label
              key={option.key}
              className="flex min-h-11 items-center gap-3 rounded-xl border border-control-line bg-page px-3 text-sm font-medium text-ink accent-primary has-[:checked]:border-primary has-[:checked]:bg-surface has-[:checked]:ring-1 has-[:checked]:ring-primary"
            >
              <input
                type="checkbox"
                name={`sim_${option.key}`}
                checked={toggles[option.key]}
                onChange={() => handleToggle(option.key)}
                className="size-5 shrink-0"
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>

        {simStatus === "loading" && (
          <p role="status" className="text-xs text-ink-2">
            Menghitung simulasi…
          </p>
        )}

        {simStatus === "error" && simError && <Notice tone="error">{simError}</Notice>}

        <p data-testid="price-simulation-note" className="text-xs text-ink-2">
          {PRICE_SIMULATION_NOTE}
        </p>
      </div>
    </div>
  );
}

import { memo, useState } from "react";

import type { BeginCheckoutReviewMessageData } from "@tikkle/api-types";
import { LockKeyhole } from "lucide-react";

import type { PerformanceResponse } from "@entities/performance";
import type { VenueDetailResponse } from "@entities/venue";

import { VenueMap } from "@features/venue-map";

import PerformanceGroupPanel from "./PerformanceGroupPanel";
import PerformanceSeatHoldPanel from "./PerformanceSeatHoldPanel";

import { usePerformanceSeatMap } from "../model/use-performance-seat-map";

interface PerformanceSeatMapProps {
  performance: PerformanceResponse;
  venueDetail: VenueDetailResponse;
  onCheckout?: (review: BeginCheckoutReviewMessageData) => void;
}

const PerformanceSeatMap = ({ performance, venueDetail, onCheckout }: PerformanceSeatMapProps) => {
  const {
    selectedSeatIds,
    setSelectedSeatIds,
    seatOperationState,
    setSeatOperationState,
    serverTimeOffset,
    setServerTimeOffset,
    venueSeatStates,
    setVenueSeatStates,
    toggleSeat,
    toggleHeldSeats,
    selectSeats,
  } = usePerformanceSeatMap();

  const [groupPaymentInProgress, setGroupPaymentInProgress] = useState(false);
  const [seatScopeVersion, setSeatScopeVersion] = useState(0);
  const handleGroupChange = () => {
    setSelectedSeatIds(new Set());
    setVenueSeatStates(new Map());
    setSeatOperationState({ status: "idle" });
    setSeatScopeVersion((version) => version + 1);
  };

  const isAvailable = performance.status === "AVAILABLE";

  return (
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-7">
      <div className="relative min-w-0">
        <div className="isolate" inert={groupPaymentInProgress}>
          <VenueMap
            venue={venueDetail.venue}
            venueSeats={venueDetail.venueSeats}
            className="mt-0 w-full"
            onSeatToggle={isAvailable && !groupPaymentInProgress ? toggleSeat : undefined}
            onSeatSelectionChange={isAvailable && !groupPaymentInProgress ? selectSeats : undefined}
            venueSeatStates={isAvailable ? venueSeatStates : undefined}
            serverTimeOffset={isAvailable ? serverTimeOffset : undefined}
            selectedSeatIds={isAvailable ? selectedSeatIds : undefined}
          />
        </div>
        {groupPaymentInProgress && (
          <div className="absolute inset-0 z-10 grid place-items-center rounded-2xl bg-slate-950/50 px-5 text-center">
            <div role="status" className="max-w-sm rounded-2xl bg-white px-6 py-5 text-slate-900 shadow-lg">
              <LockKeyhole aria-hidden="true" className="mx-auto mb-2 size-5 text-violet-700" />
              <p className="text-sm font-bold">그룹원이 결제 중이에요</p>
              <p className="mt-1 text-xs text-slate-600">결제가 끝나면 좌석 선택을 다시 시작할 수 있어요.</p>
            </div>
          </div>
        )}
      </div>

      <div className="min-w-0 space-y-4 lg:sticky lg:top-6">
        <PerformanceGroupPanel performanceId={performance.id} onGroupChange={handleGroupChange} />
        {isAvailable && (
          <PerformanceSeatHoldPanel
            key={seatScopeVersion}
            performanceId={performance.id}
            groupPaymentInProgress={groupPaymentInProgress}
            setGroupPaymentInProgress={setGroupPaymentInProgress}
            venueSeats={venueDetail.venueSeats}
            venueSeatStates={venueSeatStates}
            selectedSeatIds={selectedSeatIds}
            seatOperationState={seatOperationState}
            setVenueSeatStates={setVenueSeatStates}
            setSelectedSeatIds={setSelectedSeatIds}
            onHoldSeatToggle={toggleHeldSeats}
            setServerTimeOffset={setServerTimeOffset}
            setSeatOperationState={setSeatOperationState}
            onCheckout={onCheckout}
          />
        )}
      </div>
    </div>
  );
};

export default memo(PerformanceSeatMap);

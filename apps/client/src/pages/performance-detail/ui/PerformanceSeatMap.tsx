import { memo, useState } from "react";

import type { BeginCheckoutReviewMessageData } from "@tikkle/api-types";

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
      <VenueMap
        venue={venueDetail.venue}
        venueSeats={venueDetail.venueSeats}
        className="mt-0 w-full"
        onSeatToggle={isAvailable ? toggleSeat : undefined}
        onSeatSelectionChange={isAvailable ? selectSeats : undefined}
        venueSeatStates={isAvailable ? venueSeatStates : undefined}
        serverTimeOffset={isAvailable ? serverTimeOffset : undefined}
        selectedSeatIds={isAvailable ? selectedSeatIds : undefined}
      />

      <div className="min-w-0 space-y-4 lg:sticky lg:top-6">
        <PerformanceGroupPanel performanceId={performance.id} onGroupChange={handleGroupChange} />
        {isAvailable && (
          <PerformanceSeatHoldPanel
            key={seatScopeVersion}
            performanceId={performance.id}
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

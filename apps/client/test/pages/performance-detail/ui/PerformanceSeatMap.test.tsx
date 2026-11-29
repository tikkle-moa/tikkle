import { fireEvent, render, screen } from "@testing-library/react";

import type { PerformanceResponse } from "@entities/performance";
import type { VenueDetailResponse, VenueSeatResponse } from "@entities/venue";

import PerformanceSeatMap from "@pages/performance-detail/ui/PerformanceSeatMap";

vi.mock("@pages/performance-detail/ui/PerformanceGroupPanel", () => ({
  default: ({ onGroupChange }: { onGroupChange: () => void }) => (
    <section aria-label="그룹 예매">
      <button onClick={onGroupChange}>그룹 바꾸기</button>
    </section>
  ),
}));

vi.mock("@pages/performance-detail/ui/PerformanceSeatHoldPanel", () => ({
  default: ({
    setGroupPaymentInProgress,
    selectedSeatIds,
    setSelectedSeatIds,
  }: {
    setGroupPaymentInProgress: (value: boolean) => void;
    selectedSeatIds: Set<number>;
    setSelectedSeatIds: (value: Set<number>) => void;
  }) => (
    <aside aria-label="좌석 선택 및 Hold">
      <button onClick={() => setGroupPaymentInProgress(true)}>결제 시작</button>
      <button onClick={() => setGroupPaymentInProgress(false)}>결제 종료</button>
      <button onClick={() => setSelectedSeatIds(new Set([1]))}>좌석 선택</button>
      <output aria-label="선택 좌석 수">{selectedSeatIds.size}</output>
    </aside>
  ),
}));

const performance = {
  id: 1,
  concertId: 1,
  name: "Tikkle Live",
  startsAt: "2026-09-01T19:00:00",
  bookingOpensAt: "2026-08-28T14:00:00",
  createdAt: "2026-08-25T12:00:00",
  status: "UPCOMING",
} as PerformanceResponse;

const seats = [
  {
    id: 1,
    venueId: 1,
    sectionName: "A구역",
    seatNumber: 1,
    seatLabel: "A구역 1번",
    price: 15000,
    positionX: 5,
    positionY: 3,
    createdAt: "2026-08-25T12:00:00",
  },
  {
    id: 2,
    venueId: 1,
    sectionName: "A구역",
    seatNumber: 2,
    seatLabel: "A구역 2번",
    price: 15000,
    positionX: 10,
    positionY: 8,
    createdAt: "2026-08-25T12:00:00",
  },
] as VenueSeatResponse[];

const venueDetail = {
  venue: {
    id: 1,
    name: "올림픽공원 KSPO DOME",
    address: "서울특별시 송파구 올림픽로 424",
    description: "가상 공연장 좌석 배치도입니다.",
    width: 100,
    height: 100,
    stagePositionX: 50,
    stagePositionY: 10,
    stageWidth: 72,
    stageHeight: 13,
    createdAt: "2026-08-25T12:00:00",
  },
  venueSeats: seats,
} as VenueDetailResponse;

describe("PerformanceSeatMap", () => {
  it("좌석 배치도 구현을 위한 기본 화면을 표시한다", () => {
    render(<PerformanceSeatMap performance={performance} venueDetail={venueDetail} />);

    expect(screen.getByRole("heading", { name: "좌석 배치 정보" })).toBeInTheDocument();
    expect(screen.getByText("올림픽공원 KSPO DOME")).toBeInTheDocument();
    expect(screen.getByText("전체 2석")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "그룹 예매" })).toBeInTheDocument();
    expect(screen.getByText("STAGE")).toBeInTheDocument();
    expect(screen.queryByLabelText("좌석 상태 안내")).not.toBeInTheDocument();
  });

  it("예매 가능 회차에서는 좌석 Hold 패널을 표시한다", () => {
    render(<PerformanceSeatMap performance={{ ...performance, status: "AVAILABLE" }} venueDetail={venueDetail} />);

    expect(screen.getByRole("complementary", { name: "좌석 선택 및 Hold" })).toBeInTheDocument();
  });

  it("그룹 결제 중에는 지도만 잠그고 종료하면 지도 조작을 다시 연다", () => {
    render(<PerformanceSeatMap performance={{ ...performance, status: "AVAILABLE" }} venueDetail={venueDetail} />);

    const mapTitle = screen.getByRole("heading", { name: "좌석 배치 정보" });
    fireEvent.click(screen.getByRole("button", { name: "결제 시작" }));
    expect(screen.getByText("그룹원이 결제 중이에요").closest("[role=status]")).not.toBeNull();
    expect(mapTitle.closest("[inert]")).not.toBeNull();
    expect(screen.getByRole("region", { name: "그룹 예매" }).closest("[inert]")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "결제 종료" }));
    expect(screen.queryByText("그룹원이 결제 중이에요")).not.toBeInTheDocument();
    expect(mapTitle.closest("[inert]")).toBeNull();
  });

  it("그룹이 바뀌면 기존 좌석 선택을 초기화한다", () => {
    render(<PerformanceSeatMap performance={{ ...performance, status: "AVAILABLE" }} venueDetail={venueDetail} />);
    fireEvent.click(screen.getByRole("button", { name: "좌석 선택" }));
    expect(screen.getByLabelText("선택 좌석 수")).toHaveTextContent("1");

    fireEvent.click(screen.getByRole("button", { name: "그룹 바꾸기" }));
    expect(screen.getByLabelText("선택 좌석 수")).toHaveTextContent("0");
  });

  it("예매할 수 없는 회차에서는 좌석 Hold callback을 연결하지 않는다", () => {
    render(<PerformanceSeatMap performance={{ ...performance, status: "ENDED" }} venueDetail={venueDetail} />);

    expect(screen.queryByRole("complementary", { name: "좌석 선택 및 Hold" })).not.toBeInTheDocument();
  });
});

import { act, renderHook } from "@testing-library/react";
import type { BeginCheckoutReviewMessageData } from "@tikkle/api-types";

import { usePerformanceSeatHoldPanel } from "@pages/performance-detail/model/use-performance-seat-hold-panel";

const { mockAvailability, mockActions, mockSubscriptions, mockCheckoutReview, handleHoldSeats, beginReview } = vi.hoisted(() => ({
  mockAvailability: vi.fn(),
  mockActions: vi.fn(),
  mockSubscriptions: vi.fn(),
  mockCheckoutReview: vi.fn(),
  handleHoldSeats: vi.fn(),
  beginReview: vi.fn(),
}));

vi.mock("@pages/performance-detail/model/use-performance-seat-availability", () => ({
  usePerformanceSeatAvailability: mockAvailability,
}));
vi.mock("@pages/performance-detail/model/use-performance-seat-actions", () => ({
  usePerformanceSeatActions: mockActions,
}));
vi.mock("@pages/performance-detail/model/use-performance-seat-subscriptions", () => ({
  usePerformanceSeatSubscriptions: mockSubscriptions,
}));
vi.mock("@features/performance-booking", () => ({
  useCheckoutReview: mockCheckoutReview,
}));

const props = {
  performanceId: 10,
  groupPaymentInProgress: false,
  setGroupPaymentInProgress: vi.fn(),
  venueSeats: [],
  venueSeatStates: new Map(),
  selectedSeatIds: new Set<number>(),
  seatOperationState: { status: "idle" as const },
  setVenueSeatStates: vi.fn(),
  setSelectedSeatIds: vi.fn(),
  setServerTimeOffset: vi.fn(),
  setSeatOperationState: vi.fn(),
};
const review: BeginCheckoutReviewMessageData = {
  reviewToken: "review-token",
  scopeId: "group-1",
  performanceId: 10,
  venueSeatIds: [101],
  expiresAt: "2026-09-01T20:00:00.000Z",
};

const setMocks = (selectedSeatIdsToHold: number[]) => {
  mockAvailability.mockReturnValue({
    myHoldInfoByHoldId: new Map(),
    myHeldSeatInfoBySeatId: new Map(),
    selectedSeatIdsToHold,
    selectedSeatIdsToRelease: [],
    myHeldSeatTotalPrice: 0,
    venueSeatById: new Map(),
    setBookedSeatIds: vi.fn(),
    setHeldSeatExpiresAtBySeatId: vi.fn(),
    setMyHeldSeatInfoBySeatId: vi.fn(),
  });
  mockActions.mockReturnValue({
    isRefreshing: false,
    visibleSeatOperationState: { status: "idle" },
    handleHoldSeats,
    handleReleaseSeats: vi.fn(),
    handleRefresh: vi.fn(),
    handleRefreshFinish: vi.fn(),
  });
  mockSubscriptions.mockReturnValue({
    isConnected: true,
    connectionStyle: {
      label: "실시간 연결됨",
      description: "연결됨",
      className: "",
      dotClassName: "",
    },
  });
  mockCheckoutReview.mockReturnValue({ isBeginning: false, errorMessage: null, beginReview });
};

describe("usePerformanceSeatHoldPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => vi.useRealTimers());

  it("선택할 좌석이 없으면 자동 Hold를 예약하지 않는다", () => {
    setMocks([]);
    renderHook(() => usePerformanceSeatHoldPanel(props));

    expect(mockActions).toHaveBeenCalledWith(expect.objectContaining({ performanceId: 10 }));
    expect(mockSubscriptions).toHaveBeenCalledWith(expect.objectContaining({ performanceId: 10 }));
    act(() => vi.advanceTimersByTime(500));
    expect(handleHoldSeats).not.toHaveBeenCalled();
  });

  it("그룹 결제가 시작되면 대기 중인 자동 점유와 추가 결제를 막는다", () => {
    setMocks([1]);
    const onCheckout = vi.fn();
    const { result, rerender } = renderHook(
      ({ groupPaymentInProgress }) => usePerformanceSeatHoldPanel({ ...props, onCheckout, groupPaymentInProgress }),
      { initialProps: { groupPaymentInProgress: false } },
    );

    rerender({ groupPaymentInProgress: true });
    act(() => {
      vi.advanceTimersByTime(500);
      result.current.handleCheckout();
    });

    expect(handleHoldSeats).not.toHaveBeenCalled();
    expect(beginReview).not.toHaveBeenCalled();
  });

  it("결제 대기가 아닐 때만 좌석 해제를 전송한다", () => {
    setMocks([]);
    const release = vi.fn();
    mockActions.mockReturnValue({ handleReleaseSeats: release });

    const { result, rerender } = renderHook(({ groupPaymentInProgress }) => usePerformanceSeatHoldPanel({ ...props, groupPaymentInProgress }), {
      initialProps: { groupPaymentInProgress: true },
    });

    act(() => result.current.handleReleaseSeats());
    expect(release).not.toHaveBeenCalled();
    rerender({ groupPaymentInProgress: false });
    act(() => result.current.handleReleaseSeats());
    expect(release).toHaveBeenCalledOnce();
  });

  it("선택 좌석을 500ms 후 자동 Hold한다", () => {
    setMocks([1]);
    renderHook(() => usePerformanceSeatHoldPanel(props));

    act(() => vi.advanceTimersByTime(499));
    expect(handleHoldSeats).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(handleHoldSeats).toHaveBeenCalledOnce();
  });

  it("자동 Hold 전에 언마운트하면 timeout을 정리한다", () => {
    const clearTimeout = vi.spyOn(window, "clearTimeout");
    setMocks([1]);
    const { unmount } = renderHook(() => usePerformanceSeatHoldPanel(props));

    unmount();
    expect(clearTimeout).toHaveBeenCalledOnce();
    expect(handleHoldSeats).not.toHaveBeenCalled();
  });

  it("예매 정보 확인을 시작하고 성공 결과를 checkout 콜백에 전달한다", () => {
    const onCheckout = vi.fn();
    setMocks([]);
    const { result } = renderHook(() => usePerformanceSeatHoldPanel({ ...props, onCheckout }));

    act(() => result.current.handleCheckout());

    expect(beginReview).toHaveBeenCalledOnce();
    const checkoutReviewOptions = mockCheckoutReview.mock.calls[0][0];
    act(() => checkoutReviewOptions.onBeginSuccess(review));
    expect(onCheckout).toHaveBeenCalledWith(review);
    expect(result.current.isCheckoutReviewBeginning).toBe(false);
    expect(result.current.checkoutReviewErrorMessage).toBeNull();
  });

  it("checkout 콜백이 없으면 예매 정보 확인을 시작하지 않는다", () => {
    setMocks([]);
    const { result } = renderHook(() => usePerformanceSeatHoldPanel(props));

    act(() => result.current.handleCheckout());

    expect(beginReview).not.toHaveBeenCalled();
  });
});

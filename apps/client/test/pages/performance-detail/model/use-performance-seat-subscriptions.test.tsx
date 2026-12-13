import { useState } from "react";

import { act, renderHook } from "@testing-library/react";

import { useStompStore } from "@shared/realtime/stomp.store";

import type { MyHeldSeatInfo, SeatOperationState } from "@pages/performance-detail/model/seat-map.types";
import { usePerformanceSeatSubscriptions } from "@pages/performance-detail/model/use-performance-seat-subscriptions";

type MessageCallback = (message: { requestId: string; data: never }) => void;
type ErrorCallback = (message: { requestId: string; error: { message: string } }) => void;
type EventCallback = (event: { version: number; type: string; data: never }) => void;
type SubscriptionConfig = {
  path: string;
  callback: MessageCallback;
  errorCallback?: ErrorCallback;
};

const createClient = () => {
  const subscriptions: SubscriptionConfig[] = [];
  let eventCallback: EventCallback | undefined;
  const unsubscribe = vi.fn();
  const client = {
    publish: vi.fn(),
    subscribe: vi.fn((config: SubscriptionConfig) => {
      subscriptions.push(config);
      return { unsubscribe };
    }),
    subscribeEvent: vi.fn((config: { callback: EventCallback }) => {
      eventCallback = config.callback;
      return { unsubscribe };
    }),
  };
  return {
    client,
    subscriptions,
    unsubscribe,
    getEventCallback: () => {
      if (!eventCallback) throw new Error("seat event subscription was not registered");
      return eventCallback;
    },
  };
};

const findSubscription = (subscriptions: SubscriptionConfig[], suffix: string) => {
  const subscription = subscriptions.find(({ path }) => path.endsWith(suffix));
  if (!subscription) throw new Error(`${suffix} subscription was not registered`);
  return subscription;
};

const ignoreGroupPaymentStatus = vi.fn();

const requestIdRefs = () => ({
  performanceSeatRequestIdsRef: {
    current: {
      seatStatus: null as string | null,
      hold: null as string | null,
      release: null as string | null,
    },
  },
});

describe("usePerformanceSeatSubscriptions", () => {
  beforeEach(() => {
    act(() => useStompStore.setState({ stompClient: null, connectionStatus: "disconnected" }));
  });

  afterEach(() => {
    act(() => useStompStore.setState({ stompClient: null, connectionStatus: "disconnected" }));
  });

  it("연결 전에는 클라이언트 연결을 요청한다", () => {
    const getStompClient = vi.fn();
    act(() => useStompStore.setState({ getStompClient }));
    const { result } = renderHook(() =>
      usePerformanceSeatSubscriptions({
        performanceId: 10,
        setGroupId: vi.fn(),
        setGroupPaymentInProgress: ignoreGroupPaymentStatus,
        ...requestIdRefs(),
        handleRefreshFinish: vi.fn(),
        setSelectedSeatIds: vi.fn(),
        setServerTimeOffset: vi.fn(),
        setSeatOperationState: vi.fn(),
        setBookedSeatIds: vi.fn(),
        setHeldSeatExpiresAtBySeatId: vi.fn(),
        setMyHeldSeatInfoBySeatId: vi.fn(),
      }),
    );

    expect(getStompClient).toHaveBeenCalledOnce();
    expect(result.current.isConnected).toBe(false);
    expect(result.current.connectionStyle.label).toBe("연결 중");
  });

  it("같은 공연의 재렌더에서는 초기화하지 않고 공연 변경 시 한 번 초기화한다", () => {
    act(() => useStompStore.setState({ getStompClient: vi.fn() }));
    const setGroupId = vi.fn();
    const setSelectedSeatIds = vi.fn();
    const refs = requestIdRefs();
    const { rerender } = renderHook(
      ({ performanceId }) => {
        const [bookedSeatIds, setBookedSeatIds] = useState(new Set<number>());
        const [heldSeatExpiresAtBySeatId, setHeldSeatExpiresAtBySeatId] = useState(new Map<number, Date>());
        const [myHeldSeatInfoBySeatId, setMyHeldSeatInfoBySeatId] = useState(new Map<number, MyHeldSeatInfo>());
        usePerformanceSeatSubscriptions({
          performanceId,
          ...refs,
          setGroupId,
          setGroupPaymentInProgress: ignoreGroupPaymentStatus,
          setSelectedSeatIds,
          handleRefreshFinish: vi.fn(),
          setServerTimeOffset: vi.fn(),
          setSeatOperationState: vi.fn(),
          setBookedSeatIds,
          setHeldSeatExpiresAtBySeatId,
          setMyHeldSeatInfoBySeatId,
        });
        return { bookedSeatIds, heldSeatExpiresAtBySeatId, myHeldSeatInfoBySeatId };
      },
      { initialProps: { performanceId: 10 } },
    );
    expect(setGroupId).not.toHaveBeenCalled();
    rerender({ performanceId: 10 });
    expect(setGroupId).not.toHaveBeenCalled();
    rerender({ performanceId: 20 });
    expect(setGroupId).toHaveBeenCalledExactlyOnceWith(null);
    expect(setSelectedSeatIds).toHaveBeenCalledExactlyOnceWith(new Set());
    rerender({ performanceId: 20 });
    expect(setGroupId).toHaveBeenCalledTimes(1);
  });

  it("진입 시 진행 중 결제를 복원하고 종료 알림 후 좌석 재조회가 끝나면 잠금을 해제한다", () => {
    const { client, subscriptions, unsubscribe } = createClient();
    act(() => useStompStore.setState({ stompClient: client as never, connectionStatus: "connected" }));
    const setGroupPaymentInProgress = vi.fn();
    const refs = requestIdRefs();

    renderHook(() =>
      usePerformanceSeatSubscriptions({
        ...refs,
        performanceId: 10,
        setGroupId: vi.fn(),
        setGroupPaymentInProgress,
        handleRefreshFinish: vi.fn(),
        setSelectedSeatIds: vi.fn(),
        setServerTimeOffset: vi.fn(),
        setSeatOperationState: vi.fn(),
        setBookedSeatIds: vi.fn(),
        setHeldSeatExpiresAtBySeatId: vi.fn(),
        setMyHeldSeatInfoBySeatId: vi.fn(),
      }),
    );

    const seatStatus = findSubscription(subscriptions, "get-seat-status");
    const respond = (groupPaymentInProgress: boolean, groupId: number | null = 7) =>
      seatStatus.callback({
        requestId: refs.performanceSeatRequestIdsRef.current.seatStatus!,
        data: {
          groupId,
          groupPaymentInProgress,
          bookedSeatIds: [],
          version: 1,
          otherHoldSeats: [],
          myHolds: [],
          serverTime: new Date().toISOString(),
        } as never,
      });

    act(() => respond(true));
    expect(setGroupPaymentInProgress).toHaveBeenLastCalledWith(true);
    expect(client.publish).toHaveBeenCalledTimes(2);

    const paymentStatus = findSubscription(subscriptions, "payment-status").callback as unknown as (event: {
      data: { groupId: number; status: string };
    }) => void;
    act(() => paymentStatus({ data: { groupId: 8, status: "PAYMENT_PENDING" } }));
    expect(client.publish).toHaveBeenCalledTimes(2);

    act(() => paymentStatus({ data: { groupId: 7, status: "SUCCEEDED" } }));
    expect(client.publish).toHaveBeenCalledTimes(3);
    expect(setGroupPaymentInProgress).toHaveBeenLastCalledWith(true);

    act(() => respond(false));
    expect(setGroupPaymentInProgress).toHaveBeenLastCalledWith(false);
    act(() => paymentStatus({ data: { groupId: 7, status: "PAYMENT_PENDING" } }));
    expect(setGroupPaymentInProgress).toHaveBeenLastCalledWith(true);

    act(() => respond(false, null));
    expect(setGroupPaymentInProgress).toHaveBeenLastCalledWith(false);
    expect(unsubscribe).toHaveBeenCalledOnce();
    act(() => paymentStatus({ data: { groupId: 7, status: "PAYMENT_PENDING" } }));
    expect(setGroupPaymentInProgress).toHaveBeenLastCalledWith(false);
  });

  it("초기 상태와 실시간 좌석 이벤트를 반영하고 구독을 정리한다", () => {
    const { client, subscriptions, unsubscribe, getEventCallback } = createClient();
    act(() => useStompStore.setState({ stompClient: client as never, connectionStatus: "connected" }));
    const handleRefreshFinish = vi.fn();
    const setGroupId = vi.fn();
    const requestRefs = requestIdRefs();
    const { result, unmount } = renderHook(() => {
      const [selectedSeatIds, setSelectedSeatIds] = useState(new Set([1, 2]));
      const [serverTimeOffset, setServerTimeOffset] = useState(0);
      const [seatOperationState, setSeatOperationState] = useState<SeatOperationState>({ status: "idle" });
      const [bookedSeatIds, setBookedSeatIds] = useState(new Set<number>());
      const [heldSeatExpiresAtBySeatId, setHeldSeatExpiresAtBySeatId] = useState(new Map<number, Date>());
      const [myHeldSeatInfoBySeatId, setMyHeldSeatInfoBySeatId] = useState(new Map<number, MyHeldSeatInfo>());
      const subscription = usePerformanceSeatSubscriptions({
        performanceId: 10,
        setGroupId,
        setGroupPaymentInProgress: ignoreGroupPaymentStatus,
        ...requestRefs,
        handleRefreshFinish,
        setSelectedSeatIds,
        setServerTimeOffset,
        setSeatOperationState,
        setBookedSeatIds,
        setHeldSeatExpiresAtBySeatId,
        setMyHeldSeatInfoBySeatId,
      });
      return {
        ...subscription,
        selectedSeatIds,
        serverTimeOffset,
        seatOperationState,
        bookedSeatIds,
        heldSeatExpiresAtBySeatId,
        myHeldSeatInfoBySeatId,
      };
    });

    expect(result.current.isConnected).toBe(true);
    expect(result.current.connectionStyle.label).toBe("실시간 연결됨");
    expect(client.publish).toHaveBeenCalledTimes(1);

    const seatStatus = findSubscription(subscriptions, "get-seat-status");
    const seatStatusRequestId = client.publish.mock.calls[0][0].command.requestId;
    act(() =>
      seatStatus.callback({
        requestId: seatStatusRequestId,
        data: {
          serverTime: new Date(Date.now() + 1000).toISOString(),
          bookedSeatIds: [2],
          version: 1,
          otherHoldSeats: [{ id: 1, expiresAt: "2026-09-16T20:00:00" }],
          myHolds: [{ scopeId: "group-1", holdId: "hold-1", performanceId: 1, expiresAt: "2026-09-16T20:00:00", venueSeatIds: [1, 2] }],
        } as never,
      }),
    );
    expect(result.current.bookedSeatIds).toEqual(new Set([2]));
    expect(result.current.heldSeatExpiresAtBySeatId.get(1)).toEqual(new Date("2026-09-16T20:00:00"));
    expect(result.current.serverTimeOffset).toBeGreaterThan(0);
    expect(handleRefreshFinish).toHaveBeenCalledWith({ status: "success" });
    act(() =>
      seatStatus.callback({
        requestId: seatStatusRequestId,
        data: {
          serverTime: "invalid",
          bookedSeatIds: [2],
          version: 1,
          otherHoldSeats: [{ id: 1, expiresAt: "2026-09-16T20:00:00" }],
          myHolds: [{ scopeId: "group-1", holdId: "hold-1", performanceId: 1, expiresAt: "2026-09-16T20:00:00", venueSeatIds: [1, 2] }],
        } as never,
      }),
    );
    act(() => seatStatus.errorCallback?.({ requestId: "stale-request", error: { message: "오래된 좌석 상태 오류" } }));
    act(() => seatStatus.errorCallback?.({ requestId: seatStatusRequestId, error: { message: "좌석 상태 조회 실패" } }));
    expect(handleRefreshFinish).toHaveBeenCalledWith({
      status: "error",
      message: "좌석 상태 조회 실패",
    });

    act(() =>
      seatStatus.callback({
        requestId: "stale-request",
        data: { serverTime: "invalid", bookedSeatIds: [], version: 0, otherHoldSeats: [], myHolds: [] } as never,
      }),
    );

    act(() =>
      seatStatus.callback({
        requestId: seatStatusRequestId,
        data: { serverTime: "invalid", bookedSeatIds: [], version: 0, otherHoldSeats: [], myHolds: [] } as never,
      }),
    );
    expect(client.publish).toHaveBeenCalledTimes(2);
    expect(result.current.bookedSeatIds).toEqual(new Set([2]));

    expect(result.current.myHeldSeatInfoBySeatId.get(2)?.holdId).toBe("hold-1");

    const event = getEventCallback();
    act(() => event({ version: 1, type: "HELD_SEATS", data: [] as never }));
    expect(client.publish).toHaveBeenCalledTimes(2);
    act(() => event({ version: 2, type: "HELD_SEATS", data: [] as never }));
    expect(client.publish).toHaveBeenCalledTimes(3);
    const heldStatusRequestId = client.publish.mock.calls[2][0].command.requestId;
    act(() =>
      seatStatus.callback({
        requestId: heldStatusRequestId,
        data: {
          serverTime: "invalid",
          bookedSeatIds: [2],
          version: 2,
          otherHoldSeats: [{ id: 3, expiresAt: "2026-09-16T21:00:00" }],
          myHolds: [{ scopeId: "group-1", holdId: "hold-1", performanceId: 1, expiresAt: "2026-09-16T20:00:00", venueSeatIds: [1, 2] }],
        } as never,
      }),
    );
    expect(result.current.heldSeatExpiresAtBySeatId.has(3)).toBe(true);

    act(() => event({ version: 3, type: "HELD_SEATS", data: [] as never }));
    expect(client.publish).toHaveBeenCalledTimes(4);
    const secondHeldStatusRequestId = client.publish.mock.calls[3][0].command.requestId;
    act(() =>
      seatStatus.callback({
        requestId: secondHeldStatusRequestId,
        data: {
          serverTime: "invalid",
          bookedSeatIds: [2],
          version: 3,
          otherHoldSeats: [
            { id: 3, expiresAt: "2026-09-16T21:00:00" },
            { id: 4, expiresAt: "2026-09-16T21:00:00" },
          ],
          myHolds: [{ scopeId: "group-1", holdId: "hold-1", performanceId: 1, expiresAt: "2026-09-16T20:00:00", venueSeatIds: [1, 2] }],
        } as never,
      }),
    );

    act(() => event({ version: 4, type: "RELEASED_SEATS", data: [99] as never }));
    act(() => event({ version: 5, type: "RELEASED_SEATS", data: [1, 3] as never }));
    expect(result.current.heldSeatExpiresAtBySeatId.has(1)).toBe(false);
    expect(result.current.myHeldSeatInfoBySeatId.has(1)).toBe(false);
    expect(result.current.heldSeatExpiresAtBySeatId.has(4)).toBe(true);
    expect(result.current.selectedSeatIds).toEqual(new Set([2]));

    act(() => event({ version: 6, type: "RESERVATION_CONFIRMED", data: [2, 4] as never }));
    expect(result.current.bookedSeatIds).toEqual(new Set([2, 4]));
    expect(result.current.selectedSeatIds).toEqual(new Set());
    act(() => event({ version: 7, type: "RESERVATION_CONFIRMED", data: [2] as never }));
    act(() => event({ version: 9, type: "RESERVATION_CONFIRMED", data: [1] as never }));
    expect(client.publish).toHaveBeenCalledTimes(5);

    const requiredVersionRequestId = client.publish.mock.calls[4][0].command.requestId;
    act(() =>
      seatStatus.callback({
        requestId: requiredVersionRequestId,
        data: { serverTime: "invalid", bookedSeatIds: [], version: 5, otherHoldSeats: [], myHolds: [] } as never,
      }),
    );
    expect(client.publish).toHaveBeenCalledTimes(6);
    expect(result.current.bookedSeatIds).toEqual(new Set([2, 4]));

    unmount();
    expect(unsubscribe).toHaveBeenCalledTimes(4);
  });

  it("초기 좌석 상태 응답 전에 이벤트가 오면 좌석 상태를 다시 조회한다", () => {
    const { client, getEventCallback } = createClient();
    act(() => useStompStore.setState({ stompClient: client as never, connectionStatus: "connected" }));

    renderHook(() =>
      usePerformanceSeatSubscriptions({
        performanceId: 10,
        setGroupId: vi.fn(),
        setGroupPaymentInProgress: ignoreGroupPaymentStatus,
        ...requestIdRefs(),
        handleRefreshFinish: vi.fn(),
        setSelectedSeatIds: vi.fn(),
        setServerTimeOffset: vi.fn(),
        setSeatOperationState: vi.fn(),
        setBookedSeatIds: vi.fn(),
        setHeldSeatExpiresAtBySeatId: vi.fn(),
        setMyHeldSeatInfoBySeatId: vi.fn(),
      }),
    );

    act(() => getEventCallback()({ version: 3, type: "HELD_SEATS", data: [] as never }));

    expect(client.publish).toHaveBeenCalledTimes(2);
    expect(client.publish.mock.calls[1][0].path).toBe("/performances/{performanceId}/get-seat-status");
  });

  it("Hold와 Release 성공 및 실패 응답을 반영한다", () => {
    const { client, subscriptions } = createClient();
    act(() => useStompStore.setState({ stompClient: client as never, connectionStatus: "connected" }));
    const requestRefs = requestIdRefs();
    const setGroupId = vi.fn();
    const { result } = renderHook(() => {
      const [selectedSeatIds, setSelectedSeatIds] = useState(new Set([1, 2]));
      const [seatOperationState, setSeatOperationState] = useState<SeatOperationState>({ status: "idle" });
      const [heldSeatExpiresAtBySeatId, setHeldSeatExpiresAtBySeatId] = useState(
        new Map([
          [1, new Date("2026-09-16T20:00:00")],
          [2, new Date("2026-09-16T20:00:00")],
          [3, new Date("2026-09-16T20:00:00")],
        ]),
      );
      const [myHeldSeatInfoBySeatId, setMyHeldSeatInfoBySeatId] = useState(new Map<number, MyHeldSeatInfo>());
      usePerformanceSeatSubscriptions({
        performanceId: 10,
        setGroupId,
        setGroupPaymentInProgress: ignoreGroupPaymentStatus,
        ...requestRefs,
        handleRefreshFinish: vi.fn(),
        setSelectedSeatIds,
        setServerTimeOffset: vi.fn(),
        setSeatOperationState,
        setBookedSeatIds: vi.fn(),
        setHeldSeatExpiresAtBySeatId,
        setMyHeldSeatInfoBySeatId,
      });
      return { selectedSeatIds, seatOperationState, heldSeatExpiresAtBySeatId, myHeldSeatInfoBySeatId };
    });

    const hold = findSubscription(subscriptions, "hold-seats");
    requestRefs.performanceSeatRequestIdsRef.current.hold = "hold-request";
    act(() =>
      hold.callback({
        requestId: "stale-hold-request",
        data: { holdId: "stale-hold", expiresAt: "2026-09-16T20:00:00", venueSeatIds: [1] } as never,
      }),
    );
    expect(result.current.myHeldSeatInfoBySeatId).toEqual(new Map());
    act(() =>
      hold.callback({
        requestId: "hold-request",
        data: { holdId: "hold-1", expiresAt: "2026-09-16T20:00:00", venueSeatIds: [] } as never,
      }),
    );
    expect(result.current.seatOperationState.status).toBe("success");
    act(() =>
      hold.callback({
        requestId: "hold-request",
        data: { holdId: "hold-1", expiresAt: "2026-09-16T20:00:00", venueSeatIds: [1, 2] } as never,
      }),
    );
    expect(result.current.myHeldSeatInfoBySeatId.size).toBe(2);
    expect(result.current.heldSeatExpiresAtBySeatId).toEqual(new Map([[3, new Date("2026-09-16T20:00:00")]]));
    act(() => hold.errorCallback?.({ requestId: "stale-hold-request", error: { message: "오래된 Hold 오류" } }));
    act(() => hold.errorCallback?.({ requestId: "hold-request", error: { message: "Hold 실패" } }));
    expect(result.current.seatOperationState).toEqual({ status: "error", message: "Hold 실패" });

    const release = findSubscription(subscriptions, "release-seats");
    requestRefs.performanceSeatRequestIdsRef.current.release = "release-request";
    const beforeRelease = result.current.myHeldSeatInfoBySeatId;
    act(() => release.callback({ requestId: "stale-release-request", data: [1] as never }));
    expect(result.current.myHeldSeatInfoBySeatId).toBe(beforeRelease);
    act(() => release.callback({ requestId: "release-request", data: [99] as never }));
    expect(result.current.myHeldSeatInfoBySeatId).toBe(beforeRelease);
    expect(result.current.heldSeatExpiresAtBySeatId).toEqual(new Map([[3, new Date("2026-09-16T20:00:00")]]));
    act(() => release.callback({ requestId: "release-request", data: [1] as never }));
    expect(result.current.myHeldSeatInfoBySeatId.has(1)).toBe(false);
    expect(result.current.selectedSeatIds).toEqual(new Set([2]));
    act(() => release.callback({ requestId: "release-request", data: [3] as never }));
    expect(result.current.heldSeatExpiresAtBySeatId).toEqual(new Map());
    act(() => release.errorCallback?.({ requestId: "stale-release-request", error: { message: "오래된 Release 오류" } }));
    act(() => release.errorCallback?.({ requestId: "release-request", error: { message: "Release 실패" } }));
    expect(result.current.seatOperationState).toEqual({ status: "error", message: "Release 실패" });
  });
});

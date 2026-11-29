import type { PropsWithChildren } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";

import { useSessionStore } from "@entities/session";

import { useManageGroup } from "@features/manage-group/model/use-manage-group";

const { mockDelete, mockToastError, mockToastSuccess } = vi.hoisted(() => ({
  mockDelete: vi.fn(),
  mockToastError: vi.fn(),
  mockToastSuccess: vi.fn(),
}));

vi.mock("@shared/api", () => ({
  apiClient: {
    DELETE: mockDelete,
  },
}));

vi.mock("react-hot-toast", () => ({
  default: Object.assign(vi.fn(), { success: mockToastSuccess, error: mockToastError }),
}));

const membership = {
  groupId: 21,
  performanceId: 5,
  inviteCode: "abcd2345",
  expiresAt: "2026-12-01T19:00:00",
  leaderUserId: 3,
  members: [
    { userId: 3, nickname: "그룹장", profileImageUrl: null, isLeader: true },
    { userId: 8, nickname: "일행", profileImageUrl: null, isLeader: false },
  ],
};

const success = (data: unknown) => ({ data: { data }, error: undefined, response: { ok: true, status: 200 } });
const failure = (status: number, message = "요청에 실패했습니다.") => ({
  data: undefined,
  error: { error: { code: status, message } },
  response: { ok: false, status },
});

const onLeave = vi.fn();
const useGroupManagementProbe = () => useManageGroup({ group: membership, onLeave });

const createWrapper = (_path: string) => {
  const queryClient = new QueryClient();
  const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  return { wrapper, queryClient };
};

describe("useManageGroup", () => {
  const mockClipboardWriteText = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: mockClipboardWriteText } });
    useSessionStore.setState({
      user: { id: 3, email: "leader@example.com", nickname: "그룹장", profileImageUrl: null, role: "USER", oauthAccounts: ["google"] },
      status: "authenticated",
    });
    mockDelete.mockResolvedValue(success(membership));
  });

  it("그룹장이 확인한 강퇴 요청은 그룹 멤버 API를 호출하고 캐시를 갱신한다", async () => {
    const updatedMembership = { ...membership, members: [membership.members[0]] };
    mockDelete.mockResolvedValueOnce(success(updatedMembership));
    const { wrapper, queryClient } = createWrapper("/groups/21");
    const { result } = renderHook(useGroupManagementProbe, { wrapper });

    act(() => result.current.handleKickMember(8, "일행"));
    expect(result.current.confirmation).toEqual({ type: "kick", memberUserId: 8, nickname: "일행" });
    act(() => result.current.handleConfirmAction());

    await waitFor(() =>
      expect(mockDelete).toHaveBeenCalledWith("/api/groups/{groupId}/members/{memberUserId}", {
        params: { path: { groupId: 21, memberUserId: 8 } },
      }),
    );
    expect(queryClient.getQueryData(["groups", "detail", 21])).toEqual(updatedMembership);
    expect(queryClient.getQueryData(["groups", "current", 5])).toEqual(updatedMembership);
    expect(mockToastSuccess).toHaveBeenCalledWith("그룹원을 내보냈습니다.");
    expect(result.current.confirmation).toBeNull();
  });

  it("그룹장이 아닌 사용자와 본인은 강퇴 대상으로 선택할 수 없다", async () => {
    const { wrapper } = createWrapper("/groups/21");
    const { result, rerender } = renderHook(useGroupManagementProbe, { wrapper });

    act(() => result.current.handleKickMember(3, "그룹장"));
    expect(result.current.confirmation).toBeNull();
    act(() => {
      useSessionStore.setState({
        user: { id: 8, email: "member@example.com", nickname: "일행", profileImageUrl: null, role: "USER", oauthAccounts: ["google"] },
        status: "authenticated",
      });
    });
    rerender();
    act(() => result.current.handleKickMember(3, "그룹장"));
    expect(result.current.confirmation).toBeNull();
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it("강퇴 실패 응답과 네트워크 예외를 각각 안내한다", async () => {
    mockDelete.mockResolvedValueOnce(failure(409, "그룹원을 내보내지 못했습니다: 이미 예매 중입니다."));
    const first = createWrapper("/groups/21");
    const firstHook = renderHook(useGroupManagementProbe, { wrapper: first.wrapper });
    act(() => firstHook.result.current.handleKickMember(8, "일행"));
    act(() => firstHook.result.current.handleConfirmAction());
    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("그룹원을 내보내지 못했습니다: 이미 예매 중입니다."));
    firstHook.unmount();

    vi.clearAllMocks();
    mockDelete.mockRejectedValueOnce("network failure");
    const second = createWrapper("/groups/21");
    const secondHook = renderHook(useGroupManagementProbe, { wrapper: second.wrapper });
    act(() => secondHook.result.current.handleKickMember(8, "일행"));
    act(() => secondHook.result.current.handleConfirmAction());
    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("그룹원을 내보내지 못했습니다."));
  });

  it("탈퇴 확인 전에는 요청하지 않고 확인하면 그룹 캐시를 비우고 회차로 이동한다", async () => {
    const { wrapper, queryClient } = createWrapper("/groups/21");
    const { result } = renderHook(useGroupManagementProbe, { wrapper });
    queryClient.setQueryData(["groups", "current", 5], membership);

    act(() => result.current.handleConfirmAction());
    expect(mockDelete).not.toHaveBeenCalled();
    act(() => result.current.handleLeaveGroup());
    expect(result.current.confirmation).toEqual({ type: "leave" });
    expect(mockDelete).not.toHaveBeenCalled();
    act(() => result.current.handleDismissConfirmation());
    expect(result.current.confirmation).toBeNull();

    act(() => result.current.handleLeaveGroup());
    act(() => result.current.handleConfirmAction());
    await waitFor(() => expect(onLeave).toHaveBeenCalledOnce());
    expect(mockDelete).toHaveBeenCalledWith("/api/groups/{groupId}/leave", { params: { path: { groupId: 21 } } });
    expect(queryClient.getQueryData(["groups", "current", 5])).toBeNull();
    expect(queryClient.getQueryData(["groups", "detail", 21])).toBeUndefined();
    expect(mockToastSuccess).toHaveBeenCalledWith("그룹에서 나왔습니다.");
  });

  it("탈퇴 실패 응답과 네트워크 예외를 각각 안내한다", async () => {
    mockDelete.mockResolvedValueOnce(failure(409, "그룹에서 나갈 수 없습니다."));
    const first = createWrapper("/groups/21");
    const firstHook = renderHook(useGroupManagementProbe, { wrapper: first.wrapper });
    act(() => firstHook.result.current.handleLeaveGroup());
    act(() => firstHook.result.current.handleConfirmAction());
    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("그룹에서 나갈 수 없습니다."));
    firstHook.unmount();

    vi.clearAllMocks();
    mockDelete.mockRejectedValueOnce("network failure");
    const second = createWrapper("/groups/21");
    const secondHook = renderHook(useGroupManagementProbe, { wrapper: second.wrapper });
    act(() => secondHook.result.current.handleLeaveGroup());
    act(() => secondHook.result.current.handleConfirmAction());
    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("그룹에서 나가지 못했습니다."));
  });

  it("초대 링크와 코드를 클립보드에 복사하고 복사 실패를 안내한다", async () => {
    const { wrapper } = createWrapper("/groups/21");
    const { result } = renderHook(useGroupManagementProbe, { wrapper });

    await act(async () => {
      await result.current.handleCopyInviteLink();
      await result.current.handleCopyInviteCode();
    });
    expect(mockClipboardWriteText).toHaveBeenNthCalledWith(1, `${window.location.origin}/groups/invite?inviteCode=abcd2345`);
    expect(mockClipboardWriteText).toHaveBeenNthCalledWith(2, "ABCD2345");
    expect(mockToastSuccess).toHaveBeenCalledWith("초대 링크를 복사했습니다.");
    expect(mockToastSuccess).toHaveBeenCalledWith("초대 코드를 복사했습니다.");

    mockClipboardWriteText.mockRejectedValue(new Error("clipboard denied"));
    await act(async () => {
      await result.current.handleCopyInviteLink();
      await result.current.handleCopyInviteCode();
    });
    expect(mockToastError).toHaveBeenCalledWith("링크를 복사하지 못했습니다. 초대 코드를 공유해 주세요.");
    expect(mockToastError).toHaveBeenCalledWith("초대 코드를 복사하지 못했습니다.");
  });
});

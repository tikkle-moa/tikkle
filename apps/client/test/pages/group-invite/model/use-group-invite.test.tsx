import type { PropsWithChildren } from "react";
import { MemoryRouter, Route, Routes, useLocation, useSearchParams } from "react-router";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { useGroupInvite } from "@pages/group-invite/model/use-group-invite";

const { mockGet, mockPost, mockToastError, mockToastSuccess } = vi.hoisted(() => ({
  mockGet: vi.fn(),
  mockPost: vi.fn(),
  mockToastError: vi.fn(),
  mockToastSuccess: vi.fn(),
}));

vi.mock("@shared/api", () => ({
  apiClient: {
    GET: mockGet,
    POST: mockPost,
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

const CurrentLocation = () => {
  const { pathname, search } = useLocation();
  return (
    <output data-testid="current-location">
      {pathname}
      {search}
    </output>
  );
};

const ChangeInviteCode = () => {
  const [, setSearchParams] = useSearchParams();
  return <button onClick={() => setSearchParams({ inviteCode: "efgh2345" })}>다른 초대 코드</button>;
};

const createWrapper = (
  initialEntry = "/groups/21?inviteCode=abcd2345",
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) => {
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route
            path="/groups/:groupId"
            element={
              <>
                {children}
                <CurrentLocation />
                <ChangeInviteCode />
              </>
            }
          />
          <Route
            path="/groups/invite"
            element={
              <>
                {children}
                <CurrentLocation />
              </>
            }
          />
          <Route path="/performances/:performanceId" element={<CurrentLocation />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
  return { wrapper, queryClient };
};

describe("useGroupInvite", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockGet.mockResolvedValue(success(membership));
    mockPost.mockResolvedValue(success(membership));
  });

  it.each(["/groups/invite", "/groups/21"])("초대 링크 %s에서 코드로 참여하고 공연 회차로 이동한다", async (path) => {
    if (path === "/groups/21") mockGet.mockResolvedValueOnce(failure(403));
    const { wrapper, queryClient } = createWrapper(`${path}?inviteCode=abcd2345`);
    renderHook(() => useGroupInvite(), { wrapper });

    await waitFor(() => expect(screen.getByTestId("current-location")).toHaveTextContent("/performances/5"));

    expect(mockPost).toHaveBeenCalledWith("/api/groups/join", { body: { inviteCode: "abcd2345" } });
    expect(queryClient.getQueryData(["groups", "detail", 21])).toEqual(membership);
    expect(queryClient.getQueryData(["groups", "current", 5])).toEqual(membership);
    expect(mockToastSuccess).toHaveBeenCalledWith("그룹에 참여했습니다.");
  });

  it("기존 링크를 연 그룹원은 재참여 요청 없이 공연 회차로 이동한다", async () => {
    const { wrapper } = createWrapper();
    renderHook(() => useGroupInvite(), { wrapper });

    await waitFor(() => expect(screen.getByTestId("current-location")).toHaveTextContent("/performances/5"));
    expect(mockPost).not.toHaveBeenCalled();
  });

  it("초대 코드가 없는 주소에서는 자동으로 참여하지 않는다", async () => {
    const { wrapper } = createWrapper("/groups/21");
    renderHook(() => useGroupInvite(), { wrapper });

    await waitFor(() => expect(screen.getByTestId("current-location")).toHaveTextContent("/performances/5"));
    expect(mockPost).not.toHaveBeenCalled();
  });

  it("잘못된 그룹 ID이면 그룹 조회와 초대 참여를 건너뛴다", async () => {
    const { wrapper } = createWrapper("/groups/invalid?inviteCode=abcd2345");
    const { result } = renderHook(() => useGroupInvite(), { wrapper });

    await waitFor(() => expect(result.current.isPending).toBe(false));
    expect(mockGet).not.toHaveBeenCalled();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it.each([
    ["일반 조회 오류", () => mockGet.mockRejectedValueOnce(new Error("네트워크 오류"))],
    ["초대 코드가 잘못된 그룹 오류", () => mockGet.mockResolvedValueOnce(failure(404, "그룹을 찾을 수 없습니다."))],
  ])("%s이면 초대 자동 참여를 시도하지 않는다", async (_name, arrange) => {
    arrange();
    const { wrapper } = createWrapper();
    const { result } = renderHook(() => useGroupInvite(), { wrapper });

    await waitFor(() => expect(result.current.errorMessage).toBeDefined());
    expect(mockPost).not.toHaveBeenCalled();
  });

  it("참여 요청이 진행 중 링크 코드가 바뀌어도 요청을 중복 전송하지 않는다", async () => {
    mockGet.mockResolvedValueOnce(failure(403)).mockResolvedValueOnce(failure(403));
    let resolveJoin: ((value: unknown) => void) | undefined;
    mockPost.mockImplementation(() => new Promise((resolve) => (resolveJoin = resolve)));
    const { wrapper } = createWrapper();
    renderHook(() => useGroupInvite(), { wrapper });

    await waitFor(() => expect(mockPost).toHaveBeenCalledOnce());
    await act(async () => {
      await userEvent.click(screen.getByRole("button", { name: "다른 초대 코드" }));
    });
    expect(mockPost).toHaveBeenCalledOnce();

    await act(async () => resolveJoin?.(success(membership)));
  });

  it("참여 API 오류와 네트워크 예외를 구분해 안내한다", async () => {
    mockGet.mockResolvedValueOnce(failure(403));
    mockPost.mockResolvedValueOnce(failure(410, "초대 코드가 만료됐습니다."));
    const first = createWrapper();
    const firstHook = renderHook(() => useGroupInvite(), { wrapper: first.wrapper });

    await waitFor(() => expect(firstHook.result.current.errorMessage).toBe("초대 코드가 만료됐습니다."));
    expect(mockToastError).toHaveBeenCalledWith("초대 코드가 만료됐습니다.");
    firstHook.unmount();

    vi.clearAllMocks();
    mockGet.mockResolvedValueOnce(failure(403));
    mockPost.mockRejectedValueOnce("network failure");
    const second = createWrapper();
    renderHook(() => useGroupInvite(), { wrapper: second.wrapper });

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith("그룹에 참여하지 못했습니다."));
  });
});

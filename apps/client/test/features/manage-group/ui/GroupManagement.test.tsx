import { MemoryRouter } from "react-router";

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { GroupManagement } from "@features/manage-group";

const { mockUseManageGroup, mockCopyInviteLink, mockCopyInviteCode, mockKickMember, mockLeaveGroup } = vi.hoisted(() => ({
  mockUseManageGroup: vi.fn(),
  mockCopyInviteLink: vi.fn(),
  mockCopyInviteCode: vi.fn(),
  mockKickMember: vi.fn(),
  mockLeaveGroup: vi.fn(),
}));

vi.mock("@features/manage-group/model/use-manage-group", () => ({ useManageGroup: mockUseManageGroup }));

const pageState = {
  currentUser: { id: 3, nickname: "그룹장", profileImageUrl: null },
  group: {
    groupId: 21,
    performanceId: 5,
    inviteCode: "abcd2345",
    expiresAt: "2026-12-01T19:00:00",
    leaderUserId: 3,
    members: [
      { userId: 3, nickname: "그룹장", profileImageUrl: null, isLeader: true },
      { userId: 8, nickname: "일행", profileImageUrl: null, isLeader: false },
    ],
  },
  performance: { id: 5, name: "Tikkle Live" },
  isParamValid: true,
  isPending: false,
  errorMessage: undefined,
  isLeader: true,
  isKicking: false,
  isLeaving: false,
  handleCopyInviteLink: mockCopyInviteLink,
  handleCopyInviteCode: mockCopyInviteCode,
  handleKickMember: mockKickMember,
  handleLeaveGroup: mockLeaveGroup,
  handleRefresh: vi.fn(),
};

describe("GroupManagement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseManageGroup.mockReturnValue(pageState);
  });

  it("초대 코드와 링크 복사, 그룹원 내보내기, 탈퇴 요청을 연결한다", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <GroupManagement group={pageState.group} />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "코드 복사" }));
    await user.click(screen.getByRole("button", { name: "초대 링크 공유" }));
    await user.click(screen.getByRole("button", { name: "일행 내보내기" }));
    await user.click(screen.getByRole("button", { name: "그룹 나가기" }));

    expect(mockCopyInviteLink).toHaveBeenCalledOnce();
    expect(mockCopyInviteCode).toHaveBeenCalledOnce();
    expect(mockKickMember).toHaveBeenCalledWith(8, "일행");
    expect(mockLeaveGroup).toHaveBeenCalledOnce();
  });
  it("공통 탈퇴 확인창의 취소와 확인 동작을 연결한다", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    mockUseManageGroup.mockReturnValue({
      ...pageState,
      confirmation: { type: "leave" },
      handleConfirmAction: onConfirm,
      handleDismissConfirmation: onCancel,
    });
    render(
      <MemoryRouter>
        <GroupManagement group={pageState.group} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("dialog", { name: "그룹에서 나갈까요?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "취소" }));
    expect(onCancel).toHaveBeenCalledOnce();
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "그룹 나가기" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });
  it("강퇴 확인창은 그룹원 이름과 강퇴 동작을 표시한다", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    mockUseManageGroup.mockReturnValue({
      ...pageState,
      confirmation: { type: "kick", memberUserId: 8, nickname: "일행" },
      handleConfirmAction: onConfirm,
      handleDismissConfirmation: onCancel,
    });
    render(
      <MemoryRouter>
        <GroupManagement group={pageState.group} />
      </MemoryRouter>,
    );

    const dialog = screen.getByRole("dialog", { name: "일행님을 내보낼까요?" });
    expect(dialog).toHaveTextContent("내보낸 그룹원은 초대 코드로 다시 참여할 수 있어요.");
    await user.click(within(dialog).getByRole("button", { name: "취소" }));
    await user.click(within(dialog).getByRole("button", { name: "내보내기" }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});

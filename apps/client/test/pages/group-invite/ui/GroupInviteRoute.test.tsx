import { render, screen } from "@testing-library/react";

import { useGroupInvite } from "@pages/group-invite/model/use-group-invite";
import GroupInviteRoute from "@pages/group-invite/ui/GroupInviteRoute";

vi.mock("@pages/group-invite/model/use-group-invite", () => ({ useGroupInvite: vi.fn() }));

describe("GroupInviteRoute", () => {
  it("초대 참여 처리 중에는 대기 안내를 표시한다", () => {
    vi.mocked(useGroupInvite).mockReturnValue({ isPending: true, errorMessage: undefined });
    render(<GroupInviteRoute />);

    expect(screen.getByRole("status")).toHaveTextContent("초대 정보를 확인하고 있어요");
  });

  it.each([
    [undefined, "올바른 초대 링크인지 확인해 주세요."],
    ["만료된 그룹입니다.", "만료된 그룹입니다."],
  ])("초대에 연결하지 못하면 안내를 표시한다", (errorMessage, description) => {
    vi.mocked(useGroupInvite).mockReturnValue({ isPending: false, errorMessage });
    render(<GroupInviteRoute />);

    expect(screen.getByText("그룹에 연결하지 못했습니다.")).toBeInTheDocument();
    expect(screen.getByText(description)).toBeInTheDocument();
  });
});

import DetailMessage from "@shared/ui/DetailMessage";

import { useGroupInvite } from "../model/use-group-invite";

const GroupInviteRoute = () => {
  const { isPending, errorMessage } = useGroupInvite();

  if (isPending) {
    return (
      <p role="status" className="py-10 text-center text-sm text-gray-500">
        초대 정보를 확인하고 있어요…
      </p>
    );
  }

  return <DetailMessage title="그룹에 연결하지 못했습니다." description={errorMessage ?? "올바른 초대 링크인지 확인해 주세요."} />;
};

export default GroupInviteRoute;

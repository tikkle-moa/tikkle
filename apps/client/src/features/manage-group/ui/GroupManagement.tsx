import { Crown, UserRoundX } from "lucide-react";

import ConfirmationDialog from "@shared/ui/ConfirmationDialog";
import ProfileImage from "@shared/ui/ProfileImage";

import { type GroupMembershipResponse } from "@entities/group";

import { useManageGroup } from "../model/use-manage-group";

interface GroupManagementProps {
  group: GroupMembershipResponse;
  onLeave?: () => void;
}

export const GroupManagement = ({ group, onLeave }: GroupManagementProps) => {
  const {
    confirmation,
    handleConfirmAction,
    handleDismissConfirmation,
    currentUser,
    isLeader,
    isKicking,
    isLeaving,
    handleCopyInviteLink,
    handleCopyInviteCode,
    handleKickMember,
    handleLeaveGroup,
  } = useManageGroup({ group, onLeave });

  return (
    <div className="space-y-4">
      <ul aria-label="그룹원" className="mt-3 divide-y divide-gray-100 rounded-2xl border border-gray-100">
        {group.members.map((member) => (
          <li className="flex items-center gap-3 px-4 py-3" key={member.userId}>
            <ProfileImage alt={`${member.nickname} 프로필 이미지`} className="size-10" src={member.profileImageUrl} />
            <span className="min-w-0 grow truncate text-sm font-semibold text-gray-800">{member.nickname}</span>
            {member.isLeader && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">
                <Crown aria-hidden="true" className="size-3.5" />
                그룹장
              </span>
            )}
            {isLeader && member.userId !== currentUser?.id && (
              <button
                aria-label={`${member.nickname} 내보내기`}
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                disabled={isKicking}
                onClick={() => handleKickMember(member.userId, member.nickname)}
                type="button"
              >
                <UserRoundX aria-hidden="true" className="size-4" />
              </button>
            )}
          </li>
        ))}
      </ul>

      <section aria-label="일행 초대하기" className="rounded-2xl border border-violet-100 bg-violet-50/60 p-4 sm:p-5">
        <h2 className="text-sm font-bold text-gray-900">일행 초대하기</h2>
        <p className="mt-1 text-xs leading-5 text-gray-500">코드를 입력하거나 초대 링크를 공유해 일행을 초대할 수 있어요.</p>
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-violet-100 bg-white px-4 py-3">
          <div className="min-w-0">
            <span className="block text-[10px] font-semibold text-gray-400">초대 코드</span>
            <strong className="mt-1 block truncate font-mono text-xl font-bold tracking-[0.2em] text-violet-800">
              {group.inviteCode.toUpperCase()}
            </strong>
          </div>
          <button
            className="shrink-0 rounded-xl border border-violet-200 bg-white px-4 py-3 text-xs font-bold text-violet-700 transition hover:bg-violet-50"
            onClick={() => void handleCopyInviteCode()}
            type="button"
          >
            코드 복사
          </button>
        </div>
        <button
          className="bg-brand-primary mt-2 w-full rounded-xl px-4 py-2.5 text-xs font-bold text-white transition hover:bg-violet-700"
          onClick={() => void handleCopyInviteLink()}
          type="button"
        >
          초대 링크 공유
        </button>
      </section>

      <button
        className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-semibold text-gray-600 transition hover:bg-gray-50 disabled:opacity-50"
        disabled={isLeaving}
        onClick={handleLeaveGroup}
        type="button"
      >
        그룹 나가기
      </button>
      {confirmation && (
        <ConfirmationDialog
          title={confirmation.type === "leave" ? "그룹에서 나갈까요?" : `${confirmation.nickname}님을 내보낼까요?`}
          message={confirmation.type === "leave" ? "다시 참여하려면 초대 코드가 필요해요." : "내보낸 그룹원은 초대 코드로 다시 참여할 수 있어요."}
          cancelLabel="취소"
          confirmLabel={confirmation.type === "leave" ? "그룹 나가기" : "내보내기"}
          onCancel={handleDismissConfirmation}
          onConfirm={handleConfirmAction}
        />
      )}
    </div>
  );
};

import { useState } from "react";
import toast from "react-hot-toast";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@shared/api";
import { ROUTE_PATHS } from "@shared/config/router.config";

import { GROUP_QUERY_KEYS, type GroupMembershipResponse, createGroupRequestError } from "@entities/group";
import { useSessionStore } from "@entities/session";

interface UseManageGroupProps {
  group: GroupMembershipResponse;
  onLeave?: () => void;
}

export const useManageGroup = ({ group, onLeave }: UseManageGroupProps) => {
  const { groupId } = group;
  const queryClient = useQueryClient();
  const currentUser = useSessionStore((state) => state.user);
  const [confirmation, setConfirmation] = useState<{ type: "leave" } | { type: "kick"; memberUserId: number; nickname: string } | null>(null);

  const kickMutation = useMutation({
    mutationFn: async (memberUserId: number) => {
      const { data, error, response } = await apiClient.DELETE("/api/groups/{groupId}/members/{memberUserId}", {
        params: { path: { groupId, memberUserId } },
      });
      if (!response.ok || error || !data) throw createGroupRequestError(error, response.status, "그룹원을 내보내지 못했습니다.");
      return data.data;
    },
    onSuccess: (membership) => {
      queryClient.setQueryData(GROUP_QUERY_KEYS.detail(groupId), membership);
      queryClient.setQueryData(GROUP_QUERY_KEYS.current(membership.performanceId), membership);
      toast.success("그룹원을 내보냈습니다.");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "그룹원을 내보내지 못했습니다.");
    },
  });

  const leaveMutation = useMutation({
    mutationFn: async () => {
      const { data, error, response } = await apiClient.DELETE("/api/groups/{groupId}/leave", { params: { path: { groupId } } });
      if (!response.ok || error || !data) throw createGroupRequestError(error, response.status, "그룹에서 나가지 못했습니다.");
      return data.data;
    },
    onSuccess: (membership) => {
      queryClient.setQueryData(GROUP_QUERY_KEYS.current(membership.performanceId), null);
      queryClient.removeQueries({ queryKey: GROUP_QUERY_KEYS.detail(groupId) });
      toast.success("그룹에서 나왔습니다.");
      onLeave?.();
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "그룹에서 나가지 못했습니다.");
    },
  });

  const handleKickMember = (memberUserId: number, nickname: string) => {
    if (!currentUser || group.leaderUserId !== currentUser.id || memberUserId === currentUser.id) return;
    setConfirmation({ type: "kick", memberUserId, nickname });
  };

  const handleLeaveGroup = () => setConfirmation({ type: "leave" });

  const handleConfirmAction = () => {
    if (!confirmation) return;
    if (confirmation.type === "leave") leaveMutation.mutate();
    else kickMutation.mutate(confirmation.memberUserId);
    setConfirmation(null);
  };

  const inviteLink = new URL(`${ROUTE_PATHS.GROUP_INVITE}?inviteCode=${encodeURIComponent(group.inviteCode)}`, window.location.origin).toString();

  const handleCopyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink);
      toast.success("초대 링크를 복사했습니다.");
    } catch {
      toast.error("링크를 복사하지 못했습니다. 초대 코드를 공유해 주세요.");
    }
  };

  const handleCopyInviteCode = async () => {
    try {
      await navigator.clipboard.writeText(group.inviteCode.toUpperCase());
      toast.success("초대 코드를 복사했습니다.");
    } catch {
      toast.error("초대 코드를 복사하지 못했습니다.");
    }
  };

  return {
    confirmation,
    handleConfirmAction,
    handleDismissConfirmation: () => setConfirmation(null),
    currentUser,
    isLeader: group.leaderUserId === currentUser?.id,
    isKicking: kickMutation.isPending,
    isLeaving: leaveMutation.isPending,
    handleCopyInviteLink,
    handleCopyInviteCode,
    handleKickMember,
    handleLeaveGroup,
  };
};

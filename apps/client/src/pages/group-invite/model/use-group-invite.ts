import { useEffect, useRef } from "react";
import toast from "react-hot-toast";
import { generatePath, useNavigate, useParams, useSearchParams } from "react-router";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiClient } from "@shared/api";
import { ROUTE_PATHS } from "@shared/config/router.config";

import { GROUP_QUERY_KEYS, GroupApiError, createGroupRequestError, useGroup } from "@entities/group";

export const useGroupInvite = () => {
  const { groupId: groupIdParam } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const groupId = Number(groupIdParam);
  const isParamValid = Number.isInteger(groupId) && groupId > 0;
  const inviteCode = searchParams.get("inviteCode");
  const groupQuery = useGroup(groupId, isParamValid);
  const group = groupQuery.data;
  const attemptedJoinRef = useRef(false);

  const joinMutation = useMutation({
    mutationFn: async (code: string) => {
      const { data, error, response } = await apiClient.POST("/api/groups/join", {
        body: { inviteCode: code },
      });
      if (!response.ok || error || !data) throw createGroupRequestError(error, response.status, "그룹에 참여하지 못했습니다.");
      return data.data;
    },
    onSuccess: (membership) => {
      queryClient.setQueryData(GROUP_QUERY_KEYS.detail(membership.groupId), membership);
      queryClient.setQueryData(GROUP_QUERY_KEYS.current(membership.performanceId), membership);
      void queryClient.invalidateQueries({ queryKey: GROUP_QUERY_KEYS.current(membership.performanceId) });
      navigate(generatePath(ROUTE_PATHS.PERFORMANCE_DETAIL, { performanceId: String(membership.performanceId) }), { replace: true });
      toast.success("그룹에 참여했습니다.");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "그룹에 참여하지 못했습니다.");
    },
  });
  const { mutate: requestJoin } = joinMutation;

  useEffect(() => {
    if (!inviteCode || attemptedJoinRef.current) return;
    const canJoin = !groupIdParam || (isParamValid && groupQuery.error instanceof GroupApiError && groupQuery.error.status === 403);
    if (!canJoin) return;

    attemptedJoinRef.current = true;
    requestJoin(inviteCode);
  }, [groupIdParam, groupQuery.error, inviteCode, isParamValid, requestJoin]);

  useEffect(() => {
    if (!group) return;
    navigate(generatePath(ROUTE_PATHS.PERFORMANCE_DETAIL, { performanceId: String(group.performanceId) }), { replace: true });
  }, [group, navigate]);

  return {
    isPending:
      Boolean(group) ||
      (isParamValid && groupQuery.isPending) ||
      joinMutation.isPending ||
      Boolean(inviteCode && !groupIdParam && joinMutation.isIdle),
    errorMessage: joinMutation.error?.message ?? groupQuery.error?.message,
  };
};

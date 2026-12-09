import { GroupApiError, createGroupRequestError } from "@entities/group";

describe("createGroupRequestError", () => {
  it("서버가 보낸 오류 메시지와 HTTP 상태를 보존한다", () => {
    const error = createGroupRequestError({ error: { message: "이미 참여한 그룹입니다." } }, 409, "요청에 실패했습니다.");

    expect(error).toBeInstanceOf(GroupApiError);
    expect(error).toMatchObject({ name: "GroupApiError", message: "이미 참여한 그룹입니다.", status: 409 });
  });

  it.each([undefined, null, "잘못된 응답", {}, { error: "잘못된 오류" }, { error: null }, { error: {} }, { error: { message: 123 } }])(
    "사용할 수 있는 서버 메시지가 없으면 기본 문구를 사용한다 %#",
    (response) => {
      expect(createGroupRequestError(response, 500, "요청에 실패했습니다.")).toMatchObject({
        message: "요청에 실패했습니다.",
        status: 500,
      });
    },
  );
});

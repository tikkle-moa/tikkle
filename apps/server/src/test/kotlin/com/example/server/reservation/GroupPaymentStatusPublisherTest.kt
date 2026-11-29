package com.example.server.reservation

import com.example.server.group.repository.GroupMemberRepository
import com.example.server.reservation.types.ReservationStatus
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertDoesNotThrow
import org.mockito.BDDMockito.given
import org.mockito.BDDMockito.willThrow
import org.mockito.Mockito.mock
import org.mockito.Mockito.verify
import org.mockito.Mockito.verifyNoInteractions
import org.mockito.Mockito.verifyNoMoreInteractions
import org.springframework.messaging.simp.SimpMessagingTemplate

class GroupPaymentStatusPublisherTest {
  @Test
  fun `결제 상태는 결제자를 제외한 활성 그룹원에게만 전달한다`() {
    val members = mock(GroupMemberRepository::class.java)
    val messaging = mock(SimpMessagingTemplate::class.java)
    val event = GroupPaymentStatusEvent(GroupPaymentStatusEventData(7L, 1L, ReservationStatus.SUCCEEDED))
    given(members.findActiveMemberIds(7L)).willReturn(listOf(1L, 2L, 3L))

    GroupPaymentStatusPublisher(members, messaging).publish(event)

    verify(messaging).convertAndSendToUser("2", "/queue/groups/7/payment-status", event)
    verify(messaging).convertAndSendToUser("3", "/queue/groups/7/payment-status", event)
    verifyNoMoreInteractions(messaging)
  }

  @Test
  fun `다른 활성 그룹원이 없으면 결제 상태를 전송하지 않는다`() {
    val members = mock(GroupMemberRepository::class.java)
    val messaging = mock(SimpMessagingTemplate::class.java)
    val event = GroupPaymentStatusEvent(GroupPaymentStatusEventData(7L, 1L, ReservationStatus.FAILED))
    given(members.findActiveMemberIds(7L)).willReturn(listOf(1L))

    GroupPaymentStatusPublisher(members, messaging).publish(event)

    verifyNoInteractions(messaging)
  }

  @Test
  fun `개인 큐 전송에 실패해도 결제 처리로 예외를 전파하지 않는다`() {
    val members = mock(GroupMemberRepository::class.java)
    val messaging = mock(SimpMessagingTemplate::class.java)
    val event = GroupPaymentStatusEvent(GroupPaymentStatusEventData(7L, 1L, ReservationStatus.FAILED))
    given(members.findActiveMemberIds(7L)).willReturn(listOf(2L))
    willThrow(IllegalStateException("브로커 연결 오류"))
      .given(messaging).convertAndSendToUser("2", "/queue/groups/7/payment-status", event)

    assertDoesNotThrow { GroupPaymentStatusPublisher(members, messaging).publish(event) }

    verify(messaging).convertAndSendToUser("2", "/queue/groups/7/payment-status", event)
  }
}

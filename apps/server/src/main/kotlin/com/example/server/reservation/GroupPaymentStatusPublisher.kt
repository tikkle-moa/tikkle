package com.example.server.reservation

import com.example.server.group.repository.GroupMemberRepository
import com.example.server.reservation.entity.Reservation
import com.example.server.reservation.types.ReservationStatus
import io.github.springwolf.bindings.stomp.annotations.StompAsyncOperationBinding
import io.github.springwolf.core.asyncapi.annotations.AsyncOperation
import io.github.springwolf.core.asyncapi.annotations.AsyncPublisher
import org.slf4j.LoggerFactory
import org.springframework.context.ApplicationEventPublisher
import org.springframework.messaging.simp.SimpMessagingTemplate
import org.springframework.stereotype.Component
import org.springframework.transaction.event.TransactionalEventListener

data class GroupPaymentStatusEvent(val data: GroupPaymentStatusEventData)

data class GroupPaymentStatusEventData(val groupId: Long, val bookerId: Long, val status: ReservationStatus)

fun ApplicationEventPublisher.recordGroupPaymentStatus(reservation: Reservation) {
  val groupId = reservation.groupId ?: return
  publishEvent(GroupPaymentStatusEvent(GroupPaymentStatusEventData(groupId, reservation.booker.id, reservation.status)))
}

@Component
class GroupPaymentStatusPublisher(private val groupMemberRepository: GroupMemberRepository, private val messagingTemplate: SimpMessagingTemplate) {
  private val log = LoggerFactory.getLogger(GroupPaymentStatusPublisher::class.java)

  @TransactionalEventListener
  fun publish(event: GroupPaymentStatusEvent) {
    val (groupId, bookerId) = event.data
    runCatching {
      groupMemberRepository.findActiveMemberIds(groupId).filter { it != bookerId }.forEach { userId ->
        send(userId, event)
      }
    }.onFailure { log.warn("그룹 결제 상태 알림 전송에 실패했습니다. groupId={}", groupId, it) }
  }

  @AsyncPublisher(
    operation = AsyncOperation(
      channelName = "/user/queue/groups/{groupId}/payment-status",
      payloadType = GroupPaymentStatusEvent::class,
    ),
  )
  @StompAsyncOperationBinding
  private fun send(userId: Long, event: GroupPaymentStatusEvent) {
    messagingTemplate.convertAndSendToUser(
      userId.toString(),
      "/queue/groups/${event.data.groupId}/payment-status",
      event,
    )
  }
}

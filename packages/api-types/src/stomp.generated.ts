/**
 * This file was generated from the Springwolf AsyncAPI document.
 * Source: http://localhost:8080/api/springwolf/docs
 * Do not make direct changes to this file.
 */

export type PerformanceIdGetMinusSeatMinusStatus = PerformanceSeatStatusMessage | StompFailureMessage;

export type PerformanceIdHoldMinusSeats = HoldVenueSeatsMessage | StompFailureMessage;

export type PerformanceIdReleaseMinusSeats = ReleaseVenueSeatsMessage | StompFailureMessage;

export type ReservationBeginMinusCheckoutMinusReview = BeginCheckoutReviewMessage | StompFailureMessage;

export type ReservationCancelMinusPayment = CancelCheckoutMessage | StompFailureMessage;

export type ReservationConfirmMinusPayment = ConfirmPaymentMessage | StompFailureMessage;

export type ReservationEndMinusCheckoutMinusReview = EndCheckoutReviewMessage | StompFailureMessage;

export type ReservationGetMinusPaymentMinusOrder = PaymentOrderMessage | StompFailureMessage;

export type ReservationStartMinusCheckout = StartCheckoutMessage | StompFailureMessage;

export type PerformanceSeatEvent = PerformanceHeldSeatsEvent | PerformanceVenueSeatIdsEvent;

export interface PerformanceSeatStatusMessage {
  data: PerformanceSeatStatusMessageData;
  requestId: string;
  success: boolean;
}

export interface PerformanceSeatStatusMessageData {
  bookedSeatIds: number[];
  groupId: number | null;
  groupPaymentInProgress: boolean;
  myHolds: VenueSeatHoldSummary[];
  otherHoldSeats: HeldSeat[];
  serverTime: string;
  version: number;
}

export interface VenueSeatHoldSummary {
  expiresAt: string;
  holdId: string;
  venueSeatIds: number[];
}

export interface HeldSeat {
  expiresAt: string;
  id: number;
}

export interface StompFailureMessage {
  error: StompError;
  requestId: string;
  success: boolean;
}

export interface StompError {
  code: string;
  message: string;
}

export interface PerformanceSeatStatusCommand {
  requestId: string;
}

export interface HoldVenueSeatsMessage {
  data: VenueSeatHoldSummary;
  requestId: string;
  success: boolean;
}

export interface HoldVenueSeatsCommand {
  data: number[];
  requestId: string;
}

export interface ReleaseVenueSeatsMessage {
  data: number[];
  requestId: string;
  success: boolean;
}

export interface ReleaseVenueSeatsCommand {
  data: number[];
  requestId: string;
}

export interface GroupChatEventData {
  content: string;
  groupId: number;
  senderId: number;
  senderNickname: string;
  senderProfileImageUrl: string | null;
  sentAt: string;
}

export interface GroupChatCommand {
  data: GroupChatData;
  requestId: string;
}

export interface GroupChatData {
  content: string;
  performanceId: number;
}

export interface BeginCheckoutReviewMessage {
  data: BeginCheckoutReviewMessageData;
  requestId: string;
  success: boolean;
}

export interface BeginCheckoutReviewMessageData {
  expiresAt: string;
  performanceId: number;
  reviewToken: string;
  scopeId: string;
  venueSeatIds: number[];
}

export interface BeginCheckoutReviewCommand {
  data: BeginCheckoutReviewData;
  requestId: string;
}

export interface BeginCheckoutReviewData {
  performanceId: number;
  reviewToken: string;
}

export interface CancelCheckoutMessage {
  data: CancelCheckoutMessageData;
  requestId: string;
  success: boolean;
}

export interface CancelCheckoutMessageData {
  reservationId: number;
  status: ReservationStatus;
}

export type ReservationStatus =
  | "PAYMENT_PENDING"
  | "PAYMENT_CONFIRMING"
  | "CANCELLATION_PENDING"
  | "REFUND_ACCOUNT_REQUIRED"
  | "SUCCEEDED"
  | "FAILED"
  | "CANCELLED"
  | "EXPIRED"
  | "REFUND_REQUIRED"
  | "REFUNDED";

export interface CancelPaymentCommand {
  data: CancelPaymentData;
  requestId: string;
}

export interface CancelPaymentData {
  reservationId: number;
}

export interface ConfirmPaymentMessage {
  data: ConfirmPaymentMessageData;
  requestId: string;
  success: boolean;
}

export interface ConfirmPaymentMessageData {
  reservationId: number;
  status: ReservationStatus;
}

export interface ConfirmPaymentCommand {
  data: ConfirmPaymentData;
  requestId: string;
}

export interface ConfirmPaymentData {
  amount: number;
  orderId: string;
  paymentKey: string;
}

export interface EndCheckoutReviewMessage {
  data: EndCheckoutReviewMessageData;
  requestId: string;
  success: boolean;
}

export interface EndCheckoutReviewMessageData {
  performanceId: number;
}

export interface EndCheckoutReviewCommand {
  data: EndCheckoutReviewData;
  requestId: string;
}

export interface EndCheckoutReviewData {
  performanceId: number;
  reviewToken: string;
}

export interface PaymentOrderMessage {
  data: PaymentOrderMessageData;
  requestId: string;
  success: boolean;
}

export interface PaymentOrderMessageData {
  amount: number;
  concertTitle: string;
  orderId: string;
  orderName: string;
  paymentExpiresAt: string;
  performanceName: string;
  performanceStartsAt: string;
  posterUrl: string | null;
  reservationId: number;
  seats: PaymentOrderSeatData[];
  venueName: string;
}

export interface PaymentOrderSeatData {
  price: number;
  seatLabel: string;
  sectionName: string;
  venueSeatId: number;
}

export interface GetPaymentOrderCommand {
  data: GetPaymentOrderData;
  requestId: string;
}

export interface GetPaymentOrderData {
  reservationId: number;
}

export interface StartCheckoutMessage {
  data: StartCheckoutMessageData;
  requestId: string;
  success: boolean;
}

export interface StartCheckoutMessageData {
  amount: number;
  orderId: string;
  orderName: string;
  paymentExpiresAt: string;
  reservationId: number;
}

export interface StartCheckoutCommand {
  data: StartCheckoutData;
  requestId: string;
}

export interface StartCheckoutData {
  performanceId: number;
  reviewToken: string;
}

export interface GroupChatEvent {
  data: GroupChatEventData;
  eventId: string;
  occurredAt: string;
  type: GroupChatEventType;
  version: number;
}

export type GroupChatEventType = "GROUP_CHAT";

export interface PerformanceHeldSeatsEvent {
  data: HeldSeat[];
  eventId: string;
  occurredAt: string;
  type: PerformanceHeldSeatsEventType;
  version: number;
}

export type PerformanceHeldSeatsEventType = "HELD_SEATS";

export interface PerformanceVenueSeatIdsEvent {
  data: number[];
  eventId: string;
  occurredAt: string;
  type: PerformanceVenueSeatIdsEventType;
  version: number;
}

export type PerformanceVenueSeatIdsEventType = "RELEASED_SEATS" | "RESERVATION_CONFIRMED";

export interface ReservationStatusChangedEvent {
  data: ReservationStatusChangedEventData;
  eventId: string;
  occurredAt: string;
  type: ReservationStatusChangedEventType;
  version: number;
}

export interface ReservationStatusChangedEventData {
  reservationId: number;
  status: ReservationStatus;
}

export type ReservationStatusChangedEventType = "STATUS_CHANGED";

export type PerformanceSeatEventType = PerformanceSeatEvent["type"];

export interface GroupPaymentStatusEvent {
  data: GroupPaymentStatusEventData;
}

export interface GroupPaymentStatusEventData {
  bookerId: number;
  groupId: number;
  status: ReservationStatus;
}

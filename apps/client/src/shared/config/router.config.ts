export const ROUTE_PATHS = {
  HOME: "/",
  LOGIN: "/login",
  VENUE_LIST: "/venues",
  VENUE_DETAIL: "/venues/:venueId",
  VENUE_NEW: "/venues/new",
  VENUE_EDIT: "/venues/:venueId/edit",
  CONCERT_LIST: "/concerts",
  CONCERT_DETAIL: "/concerts/:concertId",
  CONCERT_NEW: "/concerts/new",
  CONCERT_EDIT: "/concerts/:concertId/edit",
  PERFORMANCE_DETAIL: "/performances/:performanceId",
  PERFORMANCE_CHECKOUT: "/performances/:performanceId/checkout",
  GROUP_INVITE: "/groups/invite",
  LEGACY_GROUP_INVITE: "/groups/:groupId",
  PERFORMANCE_NEW: "/concerts/:concertId/performances/new",
  SEARCH: "/search",
  MY: "/my",
  MY_FAVORITES: "/my/favorites",
  MY_RESERVATIONS: "/my/reservations",
  MY_RESERVATION_DETAIL: "/my/reservations/:reservationId",
  PAYMENT: "/payments/:reservationId",
  PAYMENT_CHECKOUT: "/payments/:reservationId/checkout",
  PAYMENT_SUCCESS: "/payments/success",
  PAYMENT_FAIL: "/payments/fail",
} as const;

export type RoutePaths = (typeof ROUTE_PATHS)[keyof typeof ROUTE_PATHS];

export const AUTH_GUARD_PATHS: RoutePaths[] = [
  ROUTE_PATHS.MY_FAVORITES,
  ROUTE_PATHS.MY_RESERVATIONS,
  ROUTE_PATHS.MY_RESERVATION_DETAIL,
  ROUTE_PATHS.LEGACY_GROUP_INVITE,
  ROUTE_PATHS.GROUP_INVITE,
  ROUTE_PATHS.VENUE_LIST,
  ROUTE_PATHS.PERFORMANCE_CHECKOUT,
  ROUTE_PATHS.PAYMENT,
  ROUTE_PATHS.PAYMENT_CHECKOUT,
  ROUTE_PATHS.PAYMENT_SUCCESS,
  ROUTE_PATHS.PAYMENT_FAIL,
];
export const ADMIN_GUARD_PATHS: RoutePaths[] = [
  ROUTE_PATHS.CONCERT_NEW,
  ROUTE_PATHS.CONCERT_EDIT,
  ROUTE_PATHS.PERFORMANCE_NEW,
  ROUTE_PATHS.VENUE_NEW,
];
export const GUARDED_PATHS = [...AUTH_GUARD_PATHS, ...ADMIN_GUARD_PATHS];

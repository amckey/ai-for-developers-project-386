import "@typespec/http";

using TypeSpec.Http;

@service(#{ title: "Cal Clone API" })
@server("http://localhost:3000", "Local Rails server")
@route("/api/v1")
namespace CalClone;

@doc("A client-defined, URL-safe event type identifier.")
@pattern("^[a-z0-9]+(?:-[a-z0-9]+)*$")
scalar EventTypeId extends string;

@doc("A server-generated booking identifier.")
@format("uuid")
scalar BookingId extends string;

model EventType {
  id: EventTypeId;

  @minLength(1)
  @maxLength(120)
  name: string;

  @maxLength(2000)
  description: string;

  @minValue(1)
  @maxValue(480)
  durationMinutes: int32;
}

model CreateEventTypeRequest {
  id: EventTypeId;

  @minLength(1)
  @maxLength(120)
  name: string;

  @maxLength(2000)
  description: string;

  @minValue(1)
  @maxValue(480)
  durationMinutes: int32;
}

@doc("A bookable start on the 30-minute grid. The end includes the selected event type duration.")
model Slot {
  startsAt: utcDateTime;
  endsAt: utcDateTime;
}

model Availability {
  generatedAt: utcDateTime;
  timeZone: string;
  windowStartsAt: utcDateTime;
  windowEndsAt: utcDateTime;
  slotIntervalMinutes: 30;
  slots: Slot[];
}

model Booking {
  id: BookingId;
  eventType: EventType;
  startsAt: utcDateTime;
  endsAt: utcDateTime;

  @minLength(1)
  @maxLength(120)
  guestName: string;

  @format("email")
  guestEmail: string;
}

model CreateBookingRequest {
  eventTypeId: EventTypeId;
  startsAt: utcDateTime;

  @minLength(1)
  @maxLength(120)
  guestName: string;

  @format("email")
  guestEmail: string;
}

enum ErrorCode {
  InvalidInput: "invalid_input",
  EventTypeNotFound: "event_type_not_found",
  DuplicateEventType: "duplicate_event_type",
  SlotUnavailable: "slot_unavailable",
  BookingConflict: "booking_conflict",
}

model ErrorBody {
  code: ErrorCode;
  message: string;
}

@error
model BadRequestResponse {
  @statusCode statusCode: 400;
  @body error: ErrorBody;
}

@error
model NotFoundResponse {
  @statusCode statusCode: 404;
  @body error: ErrorBody;
}

@error
model ConflictResponse {
  @statusCode statusCode: 409;
  @body error: ErrorBody;
}

@error
model UnprocessableEntityResponse {
  @statusCode statusCode: 422;
  @body error: ErrorBody;
}

model CreatedEventTypeResponse {
  @statusCode statusCode: 201;
  @header("Location") location: string;
  @body eventType: EventType;
}

model CreatedBookingResponse {
  @statusCode statusCode: 201;
  @header("Location") location: string;
  @body booking: Booking;
}

@tag("Guest")
interface PublicEventTypes {
  @get
  @route("/event-types")
  @summary("List public event types")
  @opExample(#{
    returnType: #[
      #{
        id: "quick-question",
        name: "Быстрый вопрос",
        description: "Короткий созвон по одному конкретному вопросу.",
        durationMinutes: 15,
      },
      #{
        id: "intro-call",
        name: "Знакомство",
        description: "Короткая встреча, чтобы познакомиться и обсудить задачу.",
        durationMinutes: 30,
      },
      #{
        id: "resume-review",
        name: "Разбор резюме",
        description: "Практические рекомендации по структуре и содержанию резюме.",
        durationMinutes: 45,
      },
      #{
        id: "consultation",
        name: "Консультация",
        description: "Подробный разбор вопроса и следующие шаги.",
        durationMinutes: 60,
      },
      #{
        id: "project-review",
        name: "Разбор проекта",
        description: "Обсуждение архитектуры, рисков и плана развития проекта.",
        durationMinutes: 90,
      },
    ],
  })
  list(): EventType[];

  @get
  @route("/event-types/{eventTypeId}")
  @summary("Get a public event type")
  @opExample(#{
    parameters: #{eventTypeId: "quick-question"},
    returnType: #{
      id: "quick-question",
      name: "Быстрый вопрос",
      description: "Короткий созвон по одному конкретному вопросу.",
      durationMinutes: 15,
    },
  })
  get(@path eventTypeId: EventTypeId): EventType | NotFoundResponse;

  @get
  @route("/event-types/{eventTypeId}/slots")
  @summary("List available starts in the rolling 14-day window")
  @opExample(#{
    parameters: #{eventTypeId: "quick-question"},
    returnType: #{
      generatedAt: utcDateTime.fromISO("2030-07-28T08:00:00Z"),
      timeZone: "Europe/Riga",
      windowStartsAt: utcDateTime.fromISO("2030-07-27T21:00:00Z"),
      windowEndsAt: utcDateTime.fromISO("2030-08-10T21:00:00Z"),
      slotIntervalMinutes: 30,
      slots: #[
        #{
          startsAt: utcDateTime.fromISO("2030-07-29T06:00:00Z"),
          endsAt: utcDateTime.fromISO("2030-07-29T06:15:00Z"),
        },
        #{
          startsAt: utcDateTime.fromISO("2030-07-29T06:30:00Z"),
          endsAt: utcDateTime.fromISO("2030-07-29T06:45:00Z"),
        },
        #{
          startsAt: utcDateTime.fromISO("2030-07-30T09:00:00Z"),
          endsAt: utcDateTime.fromISO("2030-07-30T09:15:00Z"),
        },
        #{
          startsAt: utcDateTime.fromISO("2030-08-01T12:30:00Z"),
          endsAt: utcDateTime.fromISO("2030-08-01T12:45:00Z"),
        },
        #{
          startsAt: utcDateTime.fromISO("2030-08-05T07:00:00Z"),
          endsAt: utcDateTime.fromISO("2030-08-05T07:15:00Z"),
        },
      ],
    },
  })
  listSlots(@path eventTypeId: EventTypeId): Availability | NotFoundResponse;
}

@tag("Guest")
interface PublicBookings {
  @post
  @route("/bookings")
  @summary("Book one of the currently available starts")
  @opExample(#{
    parameters: #{
      request: #{
        eventTypeId: "quick-question",
        startsAt: utcDateTime.fromISO("2030-07-29T06:00:00Z"),
        guestName: "Анна Смирнова",
        guestEmail: "anna@example.com",
      },
    },
    returnType: #{
      statusCode: 201,
      location: "/api/v1/bookings/5d59d260-37a5-4c4d-9571-74a4a56051ee",
      booking: #{
        id: "5d59d260-37a5-4c4d-9571-74a4a56051ee",
        eventType: #{
          id: "quick-question",
          name: "Быстрый вопрос",
          description: "Короткий созвон по одному конкретному вопросу.",
          durationMinutes: 15,
        },
        startsAt: utcDateTime.fromISO("2030-07-29T06:00:00Z"),
        endsAt: utcDateTime.fromISO("2030-07-29T06:15:00Z"),
        guestName: "Анна Смирнова",
        guestEmail: "anna@example.com",
      },
    },
  })
  create(
    @body request: CreateBookingRequest,
  ):
    | CreatedBookingResponse
    | BadRequestResponse
    | NotFoundResponse
    | ConflictResponse
    | UnprocessableEntityResponse;
}

@tag("Owner")
@route("/admin")
interface OwnerOperations {
  @post
  @route("/event-types")
  @summary("Create an event type for the fixed owner")
  @opExample(#{
    parameters: #{
      request: #{
        id: "architecture-review",
        name: "Архитектурная консультация",
        description: "Разбор архитектуры приложения и технических рисков.",
        durationMinutes: 60,
      },
    },
    returnType: #{
      statusCode: 201,
      location: "/api/v1/event-types/architecture-review",
      eventType: #{
        id: "architecture-review",
        name: "Архитектурная консультация",
        description: "Разбор архитектуры приложения и технических рисков.",
        durationMinutes: 60,
      },
    },
  })
  createEventType(
    @body request: CreateEventTypeRequest,
  ): CreatedEventTypeResponse | BadRequestResponse | ConflictResponse;

  @get
  @route("/bookings")
  @summary("List all upcoming bookings across event types")
  @opExample(#{
    returnType: #[
      #{
        id: "5d59d260-37a5-4c4d-9571-74a4a56051ee",
        eventType: #{
          id: "intro-call",
          name: "Знакомство",
          description: "Короткая встреча, чтобы познакомиться и обсудить задачу.",
          durationMinutes: 30,
        },
        startsAt: utcDateTime.fromISO("2030-07-29T06:00:00Z"),
        endsAt: utcDateTime.fromISO("2030-07-29T06:30:00Z"),
        guestName: "Анна Смирнова",
        guestEmail: "anna@example.com",
      },
      #{
        id: "75f408de-bb6c-49fc-89cd-eeca7107cdce",
        eventType: #{
          id: "consultation",
          name: "Консультация",
          description: "Подробный разбор вопроса и следующие шаги.",
          durationMinutes: 60,
        },
        startsAt: utcDateTime.fromISO("2030-07-30T09:00:00Z"),
        endsAt: utcDateTime.fromISO("2030-07-30T10:00:00Z"),
        guestName: "Михаил Орлов",
        guestEmail: "mikhail@example.com",
      },
    ],
  })
  listUpcomingBookings(): Booking[];
}

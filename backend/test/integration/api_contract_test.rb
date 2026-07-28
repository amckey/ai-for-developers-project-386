require "test_helper"

class ApiContractTest < ActionDispatch::IntegrationTest
  NOW = Time.iso8601("2030-07-29T05:00:00Z")

  setup { travel_to NOW }

  test "lists seeded event types and gets one event type" do
    get "/api/v1/event-types"

    assert_response :ok
    assert_equal 5, response_json.length
    assert_equal "quick-question", response_json.first["id"]

    get "/api/v1/event-types/intro-call"

    assert_response :ok
    assert_equal 30, response_json["durationMinutes"]
  end

  test "returns event_type_not_found for public event type routes" do
    get "/api/v1/event-types/missing"
    assert_error :not_found, "event_type_not_found"

    get "/api/v1/event-types/missing/slots"
    assert_error :not_found, "event_type_not_found"
  end

  test "returns computed availability" do
    get "/api/v1/event-types/quick-question/slots"

    assert_response :ok
    assert_equal "Europe/Riga", response_json["timeZone"]
    assert_equal 30, response_json["slotIntervalMinutes"]
    assert_equal "2030-07-29T06:00:00Z", response_json["slots"].first["startsAt"]
  end

  test "creates an event type with a public location" do
    post "/api/v1/admin/event-types", params: event_type_params, as: :json

    assert_response :created
    assert_equal "/api/v1/event-types/architecture-review", response.headers["Location"]
    assert_equal event_type_params.stringify_keys, response_json

    get "/api/v1/event-types/architecture-review"
    assert_response :ok
  end

  test "rejects duplicate and invalid event types" do
    post "/api/v1/admin/event-types", params: event_type_params.merge(id: "quick-question"), as: :json
    assert_error :conflict, "duplicate_event_type"

    [
      event_type_params.merge(id: "Not URL safe"),
      event_type_params.merge(name: ""),
      event_type_params.merge(description: "x" * 2001),
      event_type_params.merge(durationMinutes: 0),
      event_type_params.merge(durationMinutes: "60")
    ].each do |body|
      post "/api/v1/admin/event-types", params: body, as: :json
      assert_error :bad_request, "invalid_input"
    end
  end

  test "creates a booking and then reports the occupied slot unavailable" do
    starts_at = first_available_start
    body = booking_params(starts_at)

    post "/api/v1/bookings", params: body, as: :json

    assert_response :created
    booking = response_json
    assert_match %r{\A/api/v1/bookings/[0-9a-f-]{36}\z}, response.headers["Location"]
    assert_equal starts_at, booking["startsAt"]
    assert_equal "quick-question", booking.dig("eventType", "id")

    post "/api/v1/bookings", params: body, as: :json
    assert_error :unprocessable_entity, "slot_unavailable"
  end

  test "validates booking input before domain processing" do
    post "/api/v1/bookings", params: booking_params("2030-07-29T06:00:00+03:00"), as: :json
    assert_error :bad_request, "invalid_input"

    post "/api/v1/bookings", params: booking_params("2030-07-29T06:00:00Z").merge(guestEmail: "invalid"), as: :json
    assert_error :bad_request, "invalid_input"

    post "/api/v1/bookings", params: booking_params("2030-07-29T06:00:00Z").merge(eventTypeId: "missing"), as: :json
    assert_error :not_found, "event_type_not_found"
  end

  test "returns invalid_input for malformed JSON" do
    post "/api/v1/bookings", params: "{", headers: { "CONTENT_TYPE" => "application/json" }

    assert_error :bad_request, "invalid_input"
  end

  test "maps an optimistic race to booking_conflict" do
    creator = Object.new
    creator.define_singleton_method(:call) { |**| raise BookingCreator::BookingConflict }
    original_new = BookingCreator.method(:new)
    BookingCreator.define_singleton_method(:new) { |**| creator }

    post "/api/v1/bookings", params: booking_params("2030-07-29T06:00:00Z"), as: :json

    assert_error :conflict, "booking_conflict"
  ensure
    BookingCreator.define_singleton_method(:new, original_new) if original_new
  end

  test "lists only upcoming bookings sorted by start" do
    snapshot = MemoryStore.instance.booking_snapshot
    MemoryStore.instance.commit_booking(stored_booking("2030-07-29T08:00:00Z"), expected_revision: snapshot.revision)
    MemoryStore.instance.commit_booking(stored_booking("2030-07-29T06:00:00Z"), expected_revision: snapshot.revision + 1)
    MemoryStore.instance.commit_booking(stored_booking("2030-07-28T06:00:00Z"), expected_revision: snapshot.revision + 2)

    get "/api/v1/admin/bookings"

    assert_response :ok
    assert_equal ["2030-07-29T06:00:00Z", "2030-07-29T08:00:00Z"], response_json.map { it["startsAt"] }
  end

  private

  def event_type_params
    {
      id: "architecture-review",
      name: "Architecture review",
      description: "Review the application architecture.",
      durationMinutes: 60
    }
  end

  def booking_params(starts_at)
    {
      eventTypeId: "quick-question",
      startsAt: starts_at,
      guestName: "Anna",
      guestEmail: "anna@example.com"
    }
  end

  def first_available_start
    get "/api/v1/event-types/quick-question/slots"
    response_json["slots"].first["startsAt"]
  end

  def stored_booking(starts_at)
    starts_at = Time.iso8601(starts_at)
    {
      id: SecureRandom.uuid,
      event_type: MemoryStore.instance.event_type("intro-call"),
      starts_at: starts_at,
      ends_at: starts_at + 30.minutes,
      guest_name: "Guest",
      guest_email: "guest@example.com"
    }.freeze
  end

  def response_json
    JSON.parse(response.body)
  end

  def assert_error(status, code)
    assert_response status
    assert_equal code, response_json["code"]
    assert response_json["message"].present?
  end
end

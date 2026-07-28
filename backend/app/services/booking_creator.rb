require "securerandom"

class BookingCreator
  class EventTypeNotFound < StandardError; end
  class SlotUnavailable < StandardError; end
  class BookingConflict < StandardError; end

  def initialize(store: MemoryStore.instance, now: Time.current)
    @store = store
    @now = now.utc
  end

  def call(event_type_id:, starts_at:, guest_name:, guest_email:)
    event_type = @store.event_type(event_type_id)
    raise EventTypeNotFound unless event_type

    snapshot = @store.booking_snapshot
    availability = AvailabilityService.new(
      event_type: event_type,
      bookings: snapshot.bookings,
      now: @now
    ).call
    raise SlotUnavailable unless availability[:slots].any? { it[:starts_at] == starts_at }

    booking = {
      id: SecureRandom.uuid,
      event_type: event_type,
      starts_at: starts_at,
      ends_at: starts_at + event_type[:duration_minutes].minutes,
      guest_name: guest_name.dup.freeze,
      guest_email: guest_email.dup.freeze
    }.freeze

    @store.commit_booking(booking, expected_revision: snapshot.revision)
  rescue MemoryStore::BookingConflict
    raise BookingConflict
  end
end

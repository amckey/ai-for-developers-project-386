require "test_helper"

class MemoryStoreTest < ActiveSupport::TestCase
  test "event type ids are unique" do
    assert_raises(MemoryStore::DuplicateEventType) do
      store.create_event_type(
        id: "quick-question",
        name: "Duplicate",
        description: "",
        duration_minutes: 30
      )
    end
  end

  test "a stale snapshot rejects an overlapping concurrent booking" do
    snapshot = store.booking_snapshot
    first = booking("2030-07-29T06:00:00Z", "2030-07-29T06:30:00Z")
    second = booking("2030-07-29T06:15:00Z", "2030-07-29T06:45:00Z")

    store.commit_booking(first, expected_revision: snapshot.revision)

    assert_raises(MemoryStore::BookingConflict) do
      store.commit_booking(second, expected_revision: snapshot.revision)
    end
  end

  test "a stale snapshot accepts a non-overlapping concurrent booking" do
    snapshot = store.booking_snapshot
    store.commit_booking(
      booking("2030-07-29T06:00:00Z", "2030-07-29T06:30:00Z"),
      expected_revision: snapshot.revision
    )

    second = booking("2030-07-29T06:30:00Z", "2030-07-29T07:00:00Z")
    assert_equal second, store.commit_booking(second, expected_revision: snapshot.revision)
  end

  private

  def store
    MemoryStore.instance
  end

  def booking(starts_at, ends_at)
    {
      id: SecureRandom.uuid,
      event_type: store.event_type("intro-call"),
      starts_at: Time.iso8601(starts_at),
      ends_at: Time.iso8601(ends_at),
      guest_name: "Guest",
      guest_email: "guest@example.com"
    }.freeze
  end
end

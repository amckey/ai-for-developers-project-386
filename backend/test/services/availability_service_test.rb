require "test_helper"

class AvailabilityServiceTest < ActiveSupport::TestCase
  NOW = Time.iso8601("2030-07-29T05:00:00Z")

  test "builds the rolling window and 30-minute local grid" do
    availability = availability_for("quick-question")
    zone = Rails.application.config.x.owner.zone

    assert_equal NOW, availability[:generated_at]
    assert_equal zone.local(2030, 7, 29).utc, availability[:window_starts_at].utc
    assert_equal zone.local(2030, 8, 12).utc, availability[:window_ends_at].utc
    assert_equal 30, availability[:slot_interval_minutes]
    assert_equal Time.iso8601("2030-07-29T06:00:00Z"), availability[:slots].first[:starts_at]
    assert_equal Time.iso8601("2030-07-29T06:15:00Z"), availability[:slots].first[:ends_at]

    assert availability[:slots].all? do |slot|
      local = slot[:starts_at].in_time_zone(zone)
      [0, 30].include?(local.min) && (1..5).cover?(local.to_date.cwday)
    end
  end

  test "keeps the full duration inside work hours" do
    slots = availability_for("project-review")[:slots]
    last_first_day = slots.take_while { it[:starts_at].to_date == slots.first[:starts_at].to_date }.last

    assert_equal Time.iso8601("2030-07-29T12:30:00Z"), last_first_day[:starts_at]
    assert_equal Time.iso8601("2030-07-29T14:00:00Z"), last_first_day[:ends_at]
  end

  test "excludes past starts and overlaps across event types" do
    snapshot = MemoryStore.instance.booking_snapshot
    MemoryStore.instance.commit_booking(
      booking("2030-07-29T06:30:00Z", "2030-07-29T07:00:00Z"),
      expected_revision: snapshot.revision
    )

    availability = availability_for("quick-question", now: Time.iso8601("2030-07-29T06:01:00Z"))
    starts = availability[:slots].map { it[:starts_at] }

    refute_includes starts, Time.iso8601("2030-07-29T06:00:00Z")
    refute_includes starts, Time.iso8601("2030-07-29T06:30:00Z")
    assert_includes starts, Time.iso8601("2030-07-29T07:00:00Z")
  end

  test "uses wall-clock work hours when the window crosses DST" do
    now = Time.iso8601("2030-03-29T08:00:00Z")
    availability = availability_for("intro-call", now: now)
    zone = Rails.application.config.x.owner.zone
    monday_after_transition = Date.new(2030, 4, 1)
    first_monday_slot = availability[:slots].find do |slot|
      slot[:starts_at].in_time_zone(zone).to_date == monday_after_transition
    end

    assert_equal 9, first_monday_slot[:starts_at].in_time_zone(zone).hour
    assert_equal zone.local(2030, 3, 29).utc, availability[:window_starts_at].utc
    assert_equal zone.local(2030, 4, 12).utc, availability[:window_ends_at].utc
  end

  private

  def availability_for(event_type_id, now: NOW)
    snapshot = MemoryStore.instance.booking_snapshot
    AvailabilityService.new(
      event_type: MemoryStore.instance.event_type(event_type_id),
      bookings: snapshot.bookings,
      now: now
    ).call
  end

  def booking(starts_at, ends_at)
    {
      id: SecureRandom.uuid,
      event_type: MemoryStore.instance.event_type("consultation"),
      starts_at: Time.iso8601(starts_at),
      ends_at: Time.iso8601(ends_at),
      guest_name: "Guest",
      guest_email: "guest@example.com"
    }.freeze
  end
end

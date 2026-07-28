class AvailabilityService
  SLOT_INTERVAL_MINUTES = 30
  WINDOW_DAYS = 14

  def initialize(event_type:, bookings:, now: Time.current)
    @event_type = event_type
    @bookings = bookings
    @now = now.utc
    @owner = Rails.application.config.x.owner
  end

  def call
    today = @now.in_time_zone(@owner.zone).to_date
    window_starts_at = local_midnight(today)
    window_ends_at = local_midnight(today + WINDOW_DAYS)

    {
      generated_at: @now,
      time_zone: @owner.time_zone,
      window_starts_at: window_starts_at,
      window_ends_at: window_ends_at,
      slot_interval_minutes: SLOT_INTERVAL_MINUTES,
      slots: slots_for(today)
    }
  end

  private

  def slots_for(today)
    duration = @event_type[:duration_minutes].minutes

    WINDOW_DAYS.times.flat_map do |offset|
      date = today + offset
      next [] unless @owner.work_days.include?(date.cwday)

      work_ends_at = local_time(date, @owner.work_end_minutes)
      start_minutes = @owner.work_start_minutes
      slots = []

      while start_minutes < @owner.work_end_minutes
        starts_at = local_time(date, start_minutes)
        ends_at = starts_at + duration
        break if ends_at > work_ends_at

        if starts_at >= @now && available?(starts_at, ends_at)
          slots << { starts_at: starts_at.utc, ends_at: ends_at.utc }.freeze
        end
        start_minutes += SLOT_INTERVAL_MINUTES
      end

      slots
    end.freeze
  end

  def available?(starts_at, ends_at)
    @bookings.none? do |booking|
      starts_at < booking[:ends_at] && booking[:starts_at] < ends_at
    end
  end

  def local_midnight(date)
    @owner.zone.local(date.year, date.month, date.day)
  end

  def local_time(date, minutes)
    hour, minute = minutes.divmod(60)
    @owner.zone.local(date.year, date.month, date.day, hour, minute)
  end
end

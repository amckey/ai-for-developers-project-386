time_zone = ENV.fetch("OWNER_TIME_ZONE", "Europe/Riga")
zone = ActiveSupport::TimeZone[time_zone]
raise "OWNER_TIME_ZONE must be a valid IANA time zone" unless zone

work_days = ENV.fetch("OWNER_WORK_DAYS", "1,2,3,4,5").split(",").map { Integer(it, 10) }
raise "OWNER_WORK_DAYS must contain ISO weekdays 1 through 7" unless work_days.any? && work_days.all? { (1..7).cover?(it) }

parse_clock = lambda do |name, default|
  value = ENV.fetch(name, default)
  match = /\A([01]\d|2[0-3]):([0-5]\d)\z/.match(value)
  raise "#{name} must use HH:MM" unless match

  (match[1].to_i * 60) + match[2].to_i
end

work_start = parse_clock.call("OWNER_WORK_START", "09:00")
work_end = parse_clock.call("OWNER_WORK_END", "17:00")
raise "OWNER_WORK_START must be aligned to the 30-minute grid" unless (work_start % 30).zero?
raise "OWNER_WORK_END must be after OWNER_WORK_START" unless work_end > work_start

Rails.application.config.x.owner.time_zone = time_zone
Rails.application.config.x.owner.zone = zone
Rails.application.config.x.owner.work_days = work_days.uniq.freeze
Rails.application.config.x.owner.work_start_minutes = work_start
Rails.application.config.x.owner.work_end_minutes = work_end

class ApplicationController < ActionController::API
	EVENT_TYPE_ID_PATTERN = /\A[a-z0-9]+(?:-[a-z0-9]+)*\z/
	UTC_DATE_TIME_PATTERN = /\A\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]00:00)\z/

	def frontend
		render body: Rails.public_path.join("index.html").binread, content_type: "text/html"
	end

	rescue_from ActionDispatch::Http::Parameters::ParseError do
		render_api_error(400, "invalid_input", "Request body must be valid JSON")
	end
	rescue_from ApiError do |error|
		render_api_error(error.status, error.code, error.message)
	end
	rescue_from BookingCreator::EventTypeNotFound do
		render_api_error(404, "event_type_not_found", "Event type not found")
	end
	rescue_from BookingCreator::SlotUnavailable do
		render_api_error(422, "slot_unavailable", "The selected slot is unavailable")
	end
	rescue_from BookingCreator::BookingConflict do
		render_api_error(409, "booking_conflict", "The selected slot was booked concurrently")
	end

	private

	def json_body
		body = request.request_parameters
		invalid_input!("Request body must be a JSON object") unless body.is_a?(Hash)
		body.stringify_keys
	end

	def required_string(body, key, min: 1, max: nil, pattern: nil)
		value = body[key]
		valid = value.is_a?(String) && value.length >= min
		valid &&= value.length <= max if max
		valid &&= pattern.match?(value) if pattern
		invalid_input!("#{key} is invalid") unless valid
		value
	end

	def required_integer(body, key, min:, max:)
		value = body[key]
		invalid_input!("#{key} is invalid") unless value.is_a?(Integer) && value.between?(min, max)
		value
	end

	def required_email(body, key)
		value = required_string(body, key)
		invalid_input!("#{key} is invalid") unless URI::MailTo::EMAIL_REGEXP.match?(value)
		value
	end

	def required_utc_time(body, key)
		value = body[key]
		invalid_input!("#{key} must be a UTC RFC 3339 timestamp") unless value.is_a?(String) && UTC_DATE_TIME_PATTERN.match?(value)
		Time.iso8601(value).utc
	rescue ArgumentError
		invalid_input!("#{key} must be a UTC RFC 3339 timestamp")
	end

	def invalid_input!(message)
		raise ApiError.new(status: 400, code: "invalid_input", message: message)
	end

	def event_type_json(event_type)
		{
			id: event_type[:id],
			name: event_type[:name],
			description: event_type[:description],
			durationMinutes: event_type[:duration_minutes]
		}
	end

	def booking_json(booking)
		{
			id: booking[:id],
			eventType: event_type_json(booking[:event_type]),
			startsAt: booking[:starts_at].utc.iso8601,
			endsAt: booking[:ends_at].utc.iso8601,
			guestName: booking[:guest_name],
			guestEmail: booking[:guest_email]
		}
	end

	def availability_json(availability)
		{
			generatedAt: availability[:generated_at].utc.iso8601,
			timeZone: availability[:time_zone],
			windowStartsAt: availability[:window_starts_at].utc.iso8601,
			windowEndsAt: availability[:window_ends_at].utc.iso8601,
			slotIntervalMinutes: availability[:slot_interval_minutes],
			slots: availability[:slots].map do |slot|
				{ startsAt: slot[:starts_at].utc.iso8601, endsAt: slot[:ends_at].utc.iso8601 }
			end
		}
	end

	def render_api_error(status, code, message)
		render json: { code: code, message: message }, status: status
	end
end

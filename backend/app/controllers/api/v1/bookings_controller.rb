module Api
  module V1
    class BookingsController < ApplicationController
      def create
        body = json_body
        booking = BookingCreator.new.call(
          event_type_id: required_string(body, "eventTypeId", pattern: EVENT_TYPE_ID_PATTERN),
          starts_at: required_utc_time(body, "startsAt"),
          guest_name: required_string(body, "guestName", max: 120),
          guest_email: required_email(body, "guestEmail")
        )

        response.set_header("Location", "/api/v1/bookings/#{booking[:id]}")
        render json: booking_json(booking), status: :created
      end
    end
  end
end

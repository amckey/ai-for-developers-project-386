module Api
  module V1
    module Admin
      class BookingsController < ApplicationController
        def index
          now = Time.current.utc
          bookings = MemoryStore.instance.booking_snapshot.bookings
            .select { it[:starts_at] >= now }
            .sort_by { it[:starts_at] }

          render json: bookings.map { booking_json(it) }
        end
      end
    end
  end
end

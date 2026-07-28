module Api
  module V1
    class EventTypesController < ApplicationController
      def index
        render json: MemoryStore.instance.event_types.map { event_type_json(it) }
      end

      def show
        event_type = find_event_type
        return unless event_type

        render json: event_type_json(event_type)
      end

      def slots
        event_type = find_event_type
        return unless event_type

        snapshot = MemoryStore.instance.booking_snapshot
        availability = AvailabilityService.new(
          event_type: event_type,
          bookings: snapshot.bookings
        ).call
        render json: availability_json(availability)
      end

      private

      def find_event_type
        MemoryStore.instance.event_type(params[:event_type_id]) || begin
          render_api_error(404, "event_type_not_found", "Event type not found")
          nil
        end
      end
    end
  end
end

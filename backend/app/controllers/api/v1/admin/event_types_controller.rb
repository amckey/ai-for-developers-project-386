module Api
  module V1
    module Admin
      class EventTypesController < ApplicationController
        def create
          body = json_body
          event_type = MemoryStore.instance.create_event_type(
            id: required_string(body, "id", pattern: EVENT_TYPE_ID_PATTERN),
            name: required_string(body, "name", max: 120),
            description: required_string(body, "description", min: 0, max: 2000),
            duration_minutes: required_integer(body, "durationMinutes", min: 1, max: 480)
          )

          response.set_header("Location", "/api/v1/event-types/#{event_type[:id]}")
          render json: event_type_json(event_type), status: :created
        rescue MemoryStore::DuplicateEventType
          render_api_error(409, "duplicate_event_type", "Event type id is already in use")
        end
      end
    end
  end
end

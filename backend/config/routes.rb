Rails.application.routes.draw do
  get "up" => "rails/health#show", as: :rails_health_check

  namespace :api do
    namespace :v1 do
      resources :event_types, path: "event-types", param: :event_type_id, only: %i[index show] do
        get :slots, on: :member
      end
      resources :bookings, only: :create

      namespace :admin do
        resources :event_types, path: "event-types", only: :create
        resources :bookings, only: :index
      end
    end
  end

  get "/", to: "application#frontend"
  get "*path", to: "application#frontend", constraints: lambda { |request|
    !request.path.match?(%r{\A/api(?:/|\z)}) && !request.path.match?(%r{/[^/]+\.[^/]+\z})
  }
end

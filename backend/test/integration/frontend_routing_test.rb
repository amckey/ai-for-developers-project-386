require "test_helper"

class FrontendRoutingTest < ActionDispatch::IntegrationTest
  setup do
    @frontend_entry = Rails.public_path.join("index.html")
    @original_frontend_entry = @frontend_entry.binread if @frontend_entry.exist?
    @frontend_entry.write("<!doctype html><title>Cal Clone</title>")
  end

  teardown do
    if @original_frontend_entry
      @frontend_entry.binwrite(@original_frontend_entry)
    else
      @frontend_entry.delete if @frontend_entry.exist?
    end
  end

  test "serves health check and frontend routes without masking missing API routes" do
    get "/up"
    assert_response :ok

    get "/admin/bookings"
    assert_response :ok
    assert_includes response.media_type, "text/html"
    assert_includes response.body, "Cal Clone"

    get "/api/v1/missing"
    assert_response :not_found
    assert_not_includes response.body, "Cal Clone"
  end
end
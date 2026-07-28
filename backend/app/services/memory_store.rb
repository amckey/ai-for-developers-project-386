require "singleton"

class MemoryStore
  include Singleton

  class DuplicateEventType < StandardError; end
  class BookingConflict < StandardError; end

  Snapshot = Data.define(:bookings, :revision)

  SEED_EVENT_TYPES = [
    {
      id: "quick-question",
      name: "Быстрый вопрос",
      description: "Короткий созвон по одному конкретному вопросу.",
      duration_minutes: 15
    },
    {
      id: "intro-call",
      name: "Знакомство",
      description: "Короткая встреча, чтобы познакомиться и обсудить задачу.",
      duration_minutes: 30
    },
    {
      id: "resume-review",
      name: "Разбор резюме",
      description: "Практические рекомендации по структуре и содержанию резюме.",
      duration_minutes: 45
    },
    {
      id: "consultation",
      name: "Консультация",
      description: "Подробный разбор вопроса и следующие шаги.",
      duration_minutes: 60
    },
    {
      id: "project-review",
      name: "Разбор проекта",
      description: "Обсуждение архитектуры, рисков и плана развития проекта.",
      duration_minutes: 90
    }
  ].map do |event_type|
    event_type.transform_values { it.is_a?(String) ? it.freeze : it }.freeze
  end.freeze

  def initialize
    @mutex = Mutex.new
    reset!
  end

  def reset!
    @mutex.synchronize do
      @event_types = SEED_EVENT_TYPES.to_h { [it[:id], it] }
      @bookings = []
      @booking_revision = 0
    end
  end

  def event_types
    @mutex.synchronize { @event_types.values.dup }
  end

  def event_type(id)
    @mutex.synchronize { @event_types[id] }
  end

  def create_event_type(attributes)
    @mutex.synchronize do
      raise DuplicateEventType if @event_types.key?(attributes[:id])

      event_type = attributes.transform_values { it.is_a?(String) ? it.dup.freeze : it }.freeze
      @event_types[event_type[:id]] = event_type
      event_type
    end
  end

  def booking_snapshot
    @mutex.synchronize { Snapshot.new(@bookings.dup.freeze, @booking_revision) }
  end

  def commit_booking(booking, expected_revision:)
    @mutex.synchronize do
      conflict = @bookings.any? { overlap?(it, booking) }
      raise BookingConflict if conflict && @booking_revision != expected_revision
      raise "booking snapshot invariant violated" if conflict

      # A stale snapshot is safe when concurrent bookings do not overlap.
      @bookings << booking.freeze
      @booking_revision += 1
      booking
    end
  end

  private

  def overlap?(left, right)
    left[:starts_at] < right[:ends_at] && right[:starts_at] < left[:ends_at]
  end
end

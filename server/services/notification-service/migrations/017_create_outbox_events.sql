-- Up Migration
-- Migration: 017_create_outbox_events.sql (notification-service)
-- Transactional outbox in front of Kafka.
--
-- Every service records its events here (optionally inside its own business
-- transaction). Each service's outbox relay (@ugs/shared/events/outboxRelay.js)
-- publishes its own rows, in order, to the Kafka topic ugs.<service>.events and
-- marks them published only after Kafka acknowledges them. If Kafka is down,
-- events wait here and are sent when it is back, so none are lost.

CREATE TABLE IF NOT EXISTS outbox_events (
    id BIGSERIAL PRIMARY KEY,
    event_type VARCHAR(80) NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    source_service VARCHAR(40),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    published_at TIMESTAMPTZ,
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT
);

-- Each service's relay scans only its own unpublished rows
CREATE INDEX IF NOT EXISTS idx_outbox_events_unpublished
    ON outbox_events (source_service, id) WHERE published_at IS NULL;
-- Clean-up of old published rows
CREATE INDEX IF NOT EXISTS idx_outbox_events_published_at
    ON outbox_events (published_at) WHERE published_at IS NOT NULL;

-- Wake the owning service's relay immediately (payload = source_service). NOTIFY is
-- delivered on COMMIT, so an event written in a transaction that rolls back is never announced.
CREATE OR REPLACE FUNCTION notify_outbox_event() RETURNS trigger AS $$
BEGIN
    PERFORM pg_notify('outbox_events', COALESCE(NEW.source_service, ''));
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_outbox_events_notify ON outbox_events;
CREATE TRIGGER trg_outbox_events_notify
    AFTER INSERT ON outbox_events
    FOR EACH ROW EXECUTE FUNCTION notify_outbox_event();

-- Down Migration
DROP TRIGGER IF EXISTS trg_outbox_events_notify ON outbox_events;
DROP FUNCTION IF EXISTS notify_outbox_event();
DROP TABLE IF EXISTS outbox_events;

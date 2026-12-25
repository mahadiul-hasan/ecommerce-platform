-- =============================================================================
-- Local development only.
-- One PostgreSQL instance, one database per service. Services must never
-- access another service's database; in production each service also gets
-- its own credentials restricted to its own database.
--
-- This file runs automatically on first container start (empty data volume).
-- To re-run it: docker compose down -v   (deletes local data)
-- =============================================================================

-- Phase 1 services
CREATE DATABASE auth_db;
CREATE DATABASE user_db;
CREATE DATABASE store_db;
CREATE DATABASE product_db;
CREATE DATABASE notification_db;

-- Phase 2 services
CREATE DATABASE cart_db;
CREATE DATABASE inventory_db;
CREATE DATABASE order_db;
CREATE DATABASE payment_db;
CREATE DATABASE shipping_db;

-- Later phases (created now so local setup does not change shape later)
CREATE DATABASE promotion_db;
CREATE DATABASE ai_agent_db;
CREATE DATABASE analytics_db;

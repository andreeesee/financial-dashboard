-- Financial Dashboard Database Schema
-- Initializes the database with required tables and indexes

-- Enable extensions if needed
-- CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create tables
CREATE TABLE IF NOT EXISTS cc_paid_status (
    id BIGSERIAL PRIMARY KEY,
    card_key VARCHAR(255) NOT NULL,
    billing_year INT NOT NULL,
    billing_month INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- Unique constraint to prevent duplicates
    CONSTRAINT unique_card_billing UNIQUE(card_key, billing_year, billing_month)
);

-- Create indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_cc_paid_status_card_key ON cc_paid_status(card_key);
CREATE INDEX IF NOT EXISTS idx_cc_paid_status_billing ON cc_paid_status(billing_year, billing_month);
CREATE INDEX IF NOT EXISTS idx_cc_paid_status_created ON cc_paid_status(created_at);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
CREATE TRIGGER update_cc_paid_status_updated_at
BEFORE UPDATE ON cc_paid_status
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- Insert sample data (optional - remove in production)
-- INSERT INTO cc_paid_status (card_key, billing_year, billing_month)
-- VALUES 
--     ('CARD_001', 2024, 1),
--     ('CARD_002', 2024, 1);

-- Grant permissions to app user (if using separate app user)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON cc_paid_status TO app_user;
-- GRANT USAGE, SELECT ON SEQUENCE cc_paid_status_id_seq TO app_user;

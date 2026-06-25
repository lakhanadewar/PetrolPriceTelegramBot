-- Initialize Database Schema for Oil Price Telegram Bot

-- 1. Create Users Table
CREATE TABLE IF NOT EXISTS users (
  id BIGSERIAL PRIMARY KEY,
  telegram_id BIGINT UNIQUE NOT NULL,
  city VARCHAR(255),
  language VARCHAR(10) DEFAULT 'en',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Create Fuel Prices Table
CREATE TABLE IF NOT EXISTS fuel_prices (
  id BIGSERIAL PRIMARY KEY,
  city VARCHAR(255) NOT NULL,
  price_date DATE NOT NULL,
  petrol_price NUMERIC(10,2),
  diesel_price NUMERIC(10,2),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(city, price_date)
);

-- 3. Create High-Performance Indexes
CREATE INDEX IF NOT EXISTS idx_fuel_city_date
ON fuel_prices(city, price_date);

CREATE INDEX IF NOT EXISTS idx_fuel_city
ON fuel_prices(city);

-- 4. Create Trigger to Automatically Update updated_at on users
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_users_updated_at ON users;
CREATE TRIGGER update_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

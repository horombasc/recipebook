-- db/seed.sql

INSERT INTO categories (name) VALUES ('Breakfast') ON CONFLICT DO NOTHING;
INSERT INTO categories (name) VALUES ('Lunch') ON CONFLICT DO NOTHING;
INSERT INTO categories (name) VALUES ('Dinner') ON CONFLICT DO NOTHING;

INSERT INTO users (username, email, password_hash)
VALUES ('demo', 'demo@example.com', '$2b$10$abcdefghijklmnopqrstuv'); -- placeholder, not valid

-- You can create real users via API register endpoint instead of seeding passwords.

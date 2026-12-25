-- The size a customer picked, for products that come in several. Empty for the others.
-- Never edit this file once it has been applied; add a new numbered file instead.
ALTER TABLE order_lines ADD COLUMN size TEXT NOT NULL DEFAULT '';

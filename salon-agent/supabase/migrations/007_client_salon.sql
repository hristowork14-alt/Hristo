-- The salon a client last chatted with (from a salon's chat link). Their „Запази час“
-- button goes back there. Empty = the default client salon (CLIENT_SALON_SLUG).
alter table clients add column if not exists salon_id uuid references salons(id) on delete set null;

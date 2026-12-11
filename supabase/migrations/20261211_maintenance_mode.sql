-- Global maintenance-mode switch, toggled from the admin dashboard.
-- site_settings already has public read and no client write policy.

insert into public.site_settings (id, value)
values ('maintenance_mode', 'false'::jsonb)
on conflict (id) do nothing;

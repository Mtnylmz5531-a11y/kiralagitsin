-- Yeni üyeliği yeniden açar. config.js içinde KAYIT_ACIK: true yapmayı unutma.
drop trigger if exists kayit_kapali on auth.users;
drop function if exists public.kayit_kapali();

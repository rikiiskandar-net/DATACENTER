create table if not exists public.password_vaults (
  user_id uuid primary key references auth.users(id) on delete cascade,
  salt text not null check (length(salt) between 20 and 32),
  wrapped_key text not null check (length(wrapped_key) between 40 and 128),
  wrap_iv text not null check (length(wrap_iv) between 16 and 24),
  kdf_iterations integer not null default 600000 check (kdf_iterations = 600000),
  crypto_version smallint not null default 1 check (crypto_version = 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.password_vaults is
  'Zero-knowledge password vault envelope. Contains only salt, wrapped random vault key, and cryptographic metadata; never plaintext credentials or master passwords.';

create table if not exists public.password_vault_items (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  ciphertext text not null check (length(ciphertext) between 24 and 64000),
  iv text not null check (length(iv) between 16 and 24),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint password_vault_items_owner_id_unique unique (user_id, id)
);

create index if not exists password_vault_items_owner_updated_idx
  on public.password_vault_items (user_id, updated_at desc);

comment on table public.password_vault_items is
  'Encrypted Password Vault records. All user-supplied fields are encrypted client-side with AES-256-GCM before reaching this table.';

alter table public.password_vaults enable row level security;
alter table public.password_vault_items enable row level security;

revoke all on table public.password_vaults from anon, authenticated;
revoke all on table public.password_vault_items from anon, authenticated;
grant select, insert, update, delete on table public.password_vaults to service_role;
grant select, insert, update, delete on table public.password_vault_items to service_role;
revoke truncate, references, trigger on table public.password_vaults from service_role;
revoke truncate, references, trigger on table public.password_vault_items from service_role;


insert into public.permissions (code, name, description, module, action)
values
  ('password_vault.read', 'Read Password Vault', 'Unlock and view the current user''s encrypted credential vault.', 'password_vault', 'read'),
  ('password_vault.manage', 'Manage Password Vault', 'Create, update, and delete the current user''s encrypted credential records.', 'password_vault', 'manage')
on conflict (code) do update
set name = excluded.name,
    description = excluded.description,
    module = excluded.module,
    action = excluded.action;

insert into public.role_permissions (role_id, permission_id)
select roles.id, permissions.id
from public.roles
cross join public.permissions
where roles.code in ('admin', 'super_admin')
  and permissions.code in ('password_vault.read', 'password_vault.manage')
on conflict do nothing;

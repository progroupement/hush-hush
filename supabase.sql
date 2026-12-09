-- Hush-Hush : base de données du mur de post-it
-- À coller dans Supabase > SQL Editor > New query, puis cliquer sur Run (une seule fois).

create table if not exists public.confessions (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  metier      text not null check (char_length(metier) between 1 and 40),
  txt         text not null check (char_length(txt) between 1 and 280),
  pseudo      text not null default '' check (char_length(pseudo) <= 24),
  ton         text not null default 'fun' check (ton in ('fun','grave')),
  lang        text not null default 'fr' check (lang in ('fr','en')),
  metier_en   text,
  txt_en      text,
  is_example  boolean not null default false,
  wow         integer not null default 0,
  reports     integer not null default 0,
  hidden      boolean not null default false
);

alter table public.confessions enable row level security;

-- Tout le monde peut lire les post-it non masqués
drop policy if exists "lecture publique" on public.confessions;
create policy "lecture publique" on public.confessions
  for select to anon, authenticated using (hidden = false);

-- Tout le monde peut publier un post-it, mais sans tricher sur les compteurs
drop policy if exists "publication anonyme" on public.confessions;
create policy "publication anonyme" on public.confessions
  for insert to anon, authenticated
  with check (is_example = false and wow = 0 and reports = 0 and hidden = false
              and metier_en is null and txt_en is null);

-- Bouton « Je ne savais pas ! » : +1 ou -1
create or replace function public.react(cid uuid, delta int)
returns integer language sql security definer set search_path = public as $$
  update confessions
     set wow = greatest(0, wow + case when delta > 0 then 1 else -1 end)
   where id = cid and hidden = false
  returning wow;
$$;

-- Bouton « Signaler » : masqué automatiquement après 3 signalements
create or replace function public.report(cid uuid)
returns void language sql security definer set search_path = public as $$
  update confessions
     set reports = reports + 1, hidden = (reports + 1 >= 3)
   where id = cid and is_example = false;
$$;

revoke all on function public.react(uuid,int) from public;
revoke all on function public.report(uuid) from public;
grant execute on function public.react(uuid,int) to anon, authenticated;
grant execute on function public.report(uuid) to anon, authenticated;

-- Les trois post-it d'exemple (bilingues)
insert into public.confessions (metier, metier_en, txt, txt_en, ton, lang, is_example, created_at) values
('Barman','Bartender',
 'Ne mangez jamais les cacahuètes posées à l''entrée du bar : tout le monde y plonge la main, et pas toujours en sortant des toilettes.',
 'Never eat the peanuts at the bar entrance: everyone sticks their hand in, and not always after washing up in the restroom.',
 'fun','fr',true, now()),
('Serveur','Waiter',
 'Quand on dit « la cuisine est fermée », c''est parfois juste que le cuisinier a déjà tout nettoyé.',
 'When we say “the kitchen is closed”, sometimes it just means the cook has already cleaned everything.',
 'fun','fr',true, now() - interval '1 minute'),
('Aide-soignante','Care assistant',
 'On a parfois moins de dix minutes par patient pour la toilette du matin. Ce n''est pas qu''on s''en fiche, c''est qu''on court.',
 'Sometimes we have less than ten minutes per patient for the morning wash. It''s not that we don''t care, it''s that we''re running.',
 'grave','fr',true, now() - interval '2 minutes');

-- « Qui y va ? » : participants d'une activité. Vide = tout le groupe (comme pour les trajets et documents).
-- Chaque voyageur peut ainsi suivre son propre parcours, ou rejoindre celui d'un autre, dans un planning commun.
alter table public.activities add column traveler_ids uuid[] not null default '{}';

create trigger activities_validate_travelers before insert or update of traveler_ids on public.activities
  for each row execute function public.tg_validate_travelers();

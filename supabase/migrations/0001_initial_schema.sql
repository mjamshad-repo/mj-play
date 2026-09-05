-- CR-04 — initial schema.
--
-- Every table has row level security enabled. The rule throughout is that a
-- player may read what is public (leaderboards, other profiles' display names)
-- and write only their own rows. Score inserts are additionally gated by the
-- edge function in CR-06, which is the only path allowed to write `scores`.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- profiles --

create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text not null check (char_length(display_name) between 1 and 24),
  avatar_seed   text not null default '',
  -- Anonymous players get a profile too; this flips when they attach an
  -- email or Google identity, and their scores carry over untouched.
  is_anonymous  boolean not null default true,
  friend_code   text not null unique default upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8)),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles are readable by everyone"
  on public.profiles for select using (true);

create policy "players update only their own profile"
  on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "players insert only their own profile"
  on public.profiles for insert with check (auth.uid() = id);

-- ------------------------------------------------------------------- games --

create table public.games (
  id              text primary key,
  title           text not null,
  category        text not null check (category in ('puzzle', 'arcade', 'board')),
  score_kind      text not null check (score_kind in ('high', 'low', 'none')),
  -- Plausibility bounds used by the CR-06 validator.
  max_score       integer,
  min_duration_ms integer not null default 1000,
  is_live         boolean not null default true
);

alter table public.games enable row level security;

create policy "games are readable by everyone"
  on public.games for select using (true);

-- ------------------------------------------------------------------ scores --

create table public.scores (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references public.profiles(id) on delete cascade,
  game_id      text not null references public.games(id) on delete cascade,
  score        integer not null,
  duration_ms  integer not null,
  -- Seed and inputs, so a round can be re-simulated rather than trusted.
  replay       jsonb,
  created_at   timestamptz not null default now()
);

create index scores_leaderboard_idx on public.scores (game_id, score desc, created_at);
create index scores_by_profile_idx on public.scores (profile_id, game_id);

alter table public.scores enable row level security;

create policy "scores are readable by everyone"
  on public.scores for select using (true);

-- Deliberately no insert policy for players. Writes arrive through the
-- validating edge function using the service role, so a client cannot post a
-- score straight to the table.

-- ----------------------------------------------------------- daily puzzles --

create table public.daily_puzzles (
  -- One row per UTC day. The date is the key, so a player cannot request
  -- tomorrow's puzzle early.
  puzzle_date  date primary key,
  answer       text not null,
  created_at   timestamptz not null default now()
);

alter table public.daily_puzzles enable row level security;

-- No select policy at all: the answer is served only by the edge function,
-- and only for days that have already started.

create table public.daily_results (
  profile_id   uuid not null references public.profiles(id) on delete cascade,
  puzzle_date  date not null references public.daily_puzzles(puzzle_date) on delete cascade,
  guesses      integer not null check (guesses between 1 and 6),
  solved       boolean not null,
  pattern      text not null,
  created_at   timestamptz not null default now(),
  primary key (profile_id, puzzle_date)
);

alter table public.daily_results enable row level security;

create policy "daily results are readable by everyone"
  on public.daily_results for select using (true);

create policy "players write only their own daily result"
  on public.daily_results for insert with check (auth.uid() = profile_id);

-- ----------------------------------------------------------------- streaks --

create table public.streaks (
  profile_id      uuid primary key references public.profiles(id) on delete cascade,
  current_streak  integer not null default 0,
  longest_streak  integer not null default 0,
  last_played_on  date,
  updated_at      timestamptz not null default now()
);

alter table public.streaks enable row level security;

create policy "streaks are readable by everyone"
  on public.streaks for select using (true);

create policy "players write only their own streak"
  on public.streaks for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);

-- ------------------------------------------------------------- friendships --

create table public.friendships (
  profile_id  uuid not null references public.profiles(id) on delete cascade,
  friend_id   uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (profile_id, friend_id),
  constraint no_self_friendship check (profile_id <> friend_id)
);

alter table public.friendships enable row level security;

create policy "players read their own friend list"
  on public.friendships for select using (auth.uid() = profile_id);

create policy "players manage their own friend list"
  on public.friendships for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);

-- -------------------------------------------------------------- ludo rooms --

create table public.ludo_rooms (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  host_id     uuid not null references public.profiles(id) on delete cascade,
  status      text not null default 'waiting' check (status in ('waiting', 'playing', 'finished', 'abandoned')),
  seats       jsonb not null default '[]'::jsonb,
  state       jsonb,
  turn_deadline timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index ludo_rooms_open_idx on public.ludo_rooms (status, created_at);

alter table public.ludo_rooms enable row level security;

create policy "rooms are readable by everyone"
  on public.ludo_rooms for select using (true);

create policy "any signed-in player may open a room"
  on public.ludo_rooms for insert with check (auth.uid() = host_id);

create table public.ludo_moves (
  id         bigint generated always as identity primary key,
  room_id    uuid not null references public.ludo_rooms(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  ply        integer not null,
  payload    jsonb not null,
  created_at timestamptz not null default now(),
  unique (room_id, ply)
);

alter table public.ludo_moves enable row level security;

create policy "room moves are readable by everyone"
  on public.ludo_moves for select using (true);

-- Moves are written by the turn-validating edge function only, for the same
-- reason as scores: the client is not trusted to declare its own outcome.

-- ------------------------------------------------------------------ upkeep --

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

create trigger ludo_rooms_touch before update on public.ludo_rooms
  for each row execute function public.touch_updated_at();

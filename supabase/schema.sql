begin;
create table public.profiles (
 user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 display_name text not null default '', avatar_path text,
 created_at timestamptz not null default now()
);
create table public.trips (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null check(length(trim(title))>0), trip_year int not null check(trip_year between 1800 and 2200),
 trip_month int check(trip_month between 1 and 12), start_date date, end_date date,
 memories text not null default '', tags text[] not null default '{}', solo boolean not null default false,
 created_at timestamptz not null default now(), unique(user_id,id),
 check(end_date is null or start_date is null or end_date>=start_date)
);
create table public.places (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 trip_id uuid not null, name text not null check(length(trim(name))>0), country text, region text,
 latitude double precision check(latitude between -90 and 90), longitude double precision check(longitude between -180 and 180),
 position int not null default 0, check((latitude is null)=(longitude is null)),
 foreign key(user_id,trip_id) references public.trips(user_id,id) on delete cascade
);
create table public.companions (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 name text not null check(length(trim(name))>0), avatar_path text, unique(user_id,id)
);
create table public.trip_companions (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 trip_id uuid not null, companion_id uuid not null, primary key(user_id,trip_id,companion_id),
 foreign key(user_id,trip_id) references public.trips(user_id,id) on delete cascade,
 foreign key(user_id,companion_id) references public.companions(user_id,id) on delete cascade
);
create table public.photos (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 trip_id uuid not null, object_path text not null unique, caption text not null default '', position int not null default 0, is_cover boolean not null default false,
 foreign key(user_id,trip_id) references public.trips(user_id,id) on delete cascade,
 check(split_part(object_path,'/',1)=user_id::text)
);
create unique index photos_one_cover on public.photos(trip_id) where is_cover;
create index trips_user_year on public.trips(user_id,trip_year);
create index places_user_trip on public.places(user_id,trip_id);
create index photos_user_trip on public.photos(user_id,trip_id);
create index trip_companions_user_companion on public.trip_companions(user_id,companion_id);
do $$
declare t text;
begin
 foreach t in array array['profiles','trips','places','companions','trip_companions','photos'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon, authenticated',t);
 execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 execute format('create policy own_rows on public.%I for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id)',t);
 end loop;
end $$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('travel-media','travel-media',false,15728640,array['image/jpeg','image/png','image/webp','image/heic','image/heif']);
create policy own_travel_media on storage.objects for all to authenticated
using(bucket_id='travel-media' and (storage.foldername(name))[1]=(select auth.uid())::text)
with check(bucket_id='travel-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
commit;
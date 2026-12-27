-- Live board data reaches Realtime only while the profile is in a live class (review of the login-minors branch).
-- The phone already sends only then, but its idea of "in a class" can be a minute old (the coach removed the student,
-- or archived the class): the server now refuses the message itself.
drop policy "live: owner sends" on realtime.messages;
create policy "live: owner sends" on realtime.messages for insert to authenticated with check (
  realtime.messages.extension in ('presence', 'broadcast')
  and split_part((select realtime.topic()), ':', 1) = 'live'
  and private.owns_profile(split_part((select realtime.topic()), ':', 2))
  and private.coach_of(split_part((select realtime.topic()), ':', 2)) is not null);

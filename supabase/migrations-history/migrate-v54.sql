-- v54: a ride request lives half an hour, then it is gone for everybody.
-- One constant decides the window: mawzafin.ride_window(). Change it here and nowhere else.

create or replace function mawzafin.ride_window()
returns interval language sql immutable as $$ select interval '30 minutes' $$;

create or replace function mawzafin.rides_expire()
returns integer language plpgsql security definer set search_path = mawzafin as $$
declare v_open int; v_taken int;
begin
  update mawzafin.rides set status = 'expired', ended_at = now()
    where status = 'open' and created_at < now() - mawzafin.ride_window();
  get diagnostics v_open = row_count;

  update mawzafin.rides set status = 'expired', ended_at = now()
    where status = 'taken' and taken_at < now() - interval '6 hours';
  get diagnostics v_taken = row_count;

  return v_open + v_taken;
end $$;

select mawzafin.rides_expire() as expired_now;

select status, count(*) as n, max(created_at) as newest
from mawzafin.rides group by status order by status;

-- v73: photo for neighbor services (already applied to the live DB)
alter table mawzafin.nb_alerts add column if not exists photo text;
alter table mawzafin.nb_groups add column if not exists photo text;
alter table mawzafin.nb_trips add column if not exists photo text;
alter table mawzafin.nb_offers add column if not exists photo text;
alter table mawzafin.nb_queue add column if not exists photo text;
alter table mawzafin.nb_jobs add column if not exists photo text;
alter table mawzafin.nb_lost add column if not exists photo text;
alter table mawzafin.nb_events add column if not exists photo text;
alter table mawzafin.nb_care add column if not exists photo text;
-- nb_post accepts p_data->>'photo' (max 200 chars) and stores it, nb_list returns 'photo'.

-- v63: خانة «مكتبات» في شريط التصنيفات (قرطاسية، مكتبات، طباعة).

insert into mawzafin.categories (id, label, color, icon, sort)
values ('stationery', 'مكتبات', '#c98a1b', 'book', 14)
on conflict (id) do update set label = excluded.label, color = excluded.color, icon = excluded.icon, sort = excluded.sort;

notify pgrst, 'reload schema';

select jsonb_agg(jsonb_build_object('id', id, 'label', label, 'icon', icon, 'sort', sort) order by sort) as categories
from mawzafin.categories;

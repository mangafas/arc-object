select event_type as kind, count(*) as count
from events
group by 1
order by 1

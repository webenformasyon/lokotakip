begin;

alter table public.locomotives
  alter column train drop default,
  alter column train type varchar(250)
    using (
      case train::text
        when 'true' then 'Tren gider'
        when 'false' then 'Depoda'
        else train::text
      end
    );

alter table public.locomotives
  alter column train set default 'Depoda';

commit;

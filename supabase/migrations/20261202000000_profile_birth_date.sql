-- Movi · data de nascimento no perfil
-- Rodar no Supabase (SQL Editor) depois das migrações anteriores.
--
-- O app passa a guardar a data de nascimento e calcula a idade a partir dela
-- (a idade sobe sozinha no aniversário). A coluna "age" continua, como cópia da
-- idade no dia do cadastro/edição, para os perfis antigos que não têm a data.

alter table public.profiles
  add column if not exists birth_date date
    check (birth_date is null or birth_date >= date '1900-01-01');

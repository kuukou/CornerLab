-- Testes de acesso não autorizado. Rodam no CI contra um PostgreSQL efêmero.
-- Qualquer falha aborta com erro (ON_ERROR_STOP).
\set ON_ERROR_STOP on

-- Papéis que o Supabase cria; no CI são criados aqui antes da migração.
-- (ver .github/workflows/ci.yml)

begin;
set local role anon;

do $$
declare ok boolean;
begin
  -- 1. Leitura pública só pelas visões api.*
  perform 1 from api.fighters limit 1;
  perform 1 from api.events limit 1;

  -- 2. Tabelas internas são inacessíveis
  begin
    perform 1 from core.fighters limit 1;
    raise exception 'FALHA: anon leu core.fighters';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from ingest.raw_pages limit 1;
    raise exception 'FALHA: anon leu ingest.raw_pages';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from audit.changes limit 1;
    raise exception 'FALHA: anon leu audit.changes';
  exception when insufficient_privilege then null;
  end;

  -- 3. Escrita pública bloqueada em todas as camadas
  begin
    insert into core.events (id, name, status, collected_at) values ('aaaaaaaaaaaaaaaa', 'x', 'upcoming', now());
    raise exception 'FALHA: anon inseriu em core.events';
  exception when insufficient_privilege then null;
  end;
  begin
    execute 'delete from api.fighters';
    raise exception 'FALHA: anon apagou via api.fighters';
  exception when insufficient_privilege or object_not_in_prerequisite_state or feature_not_supported then null;
  end;
  begin
    execute 'update api.events set name = ''x''';
    raise exception 'FALHA: anon alterou via api.events';
  exception when insufficient_privilege or object_not_in_prerequisite_state or feature_not_supported then null;
  end;
  begin
    create table public.invasao (id int);
    raise exception 'FALHA: anon criou tabela em public';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- 4. O pipeline escreve, mas não apaga registros oficiais
set local role cornerlab_pipeline;
insert into core.fighters (id, name, record, career, derived, collected_at)
values ('bbbbbbbbbbbbbbbb', 'Teste', '{}', '{}', '{}', now());
do $$
begin
  begin
    delete from core.fighters where id = 'bbbbbbbbbbbbbbbb';
    raise exception 'FALHA: pipeline apagou registro oficial';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- 5. Toda RLS está habilitada e forçada
do $$
declare n int;
begin
  select count(*) into n from pg_tables t join pg_class c on c.relname = t.tablename
    join pg_namespace ns on ns.oid = c.relnamespace and ns.nspname = t.schemaname
  where (t.schemaname in ('ingest', 'core') and not (c.relrowsecurity and c.relforcerowsecurity))
     or (t.schemaname = 'audit' and not c.relrowsecurity);
  if n > 0 then raise exception 'FALHA: % tabela(s) sem RLS', n; end if;
end $$;

-- 6. Auditoria registrou a inserção
do $$
begin
  if not exists (select 1 from audit.changes where row_id = 'bbbbbbbbbbbbbbbb' and op = 'INSERT') then
    raise exception 'FALHA: alteração sem auditoria';
  end if;
end $$;

rollback;
\echo 'access_control: todos os testes passaram'

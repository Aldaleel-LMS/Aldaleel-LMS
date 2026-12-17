-- The trainee file (Registration & payments > Trainees > one trainee) lists the
-- trainee's certificates beside the enrollments, payments and receipts. The
-- officer could not read certificates before (only certificate managers and the
-- holder could). Read only, and only for the officer's own permission; every
-- write stays with the certificate managers.
create policy "issued_certificates: registrar reads" on public.issued_certificates
  for select to authenticated
  using ((select private.has_permission('registrations.manage')));

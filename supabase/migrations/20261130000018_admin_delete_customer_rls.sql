-- ============================================================================
-- MIGRATION: 20261130000018_admin_delete_customer_rls.sql
-- PURPOSE:
--   Enforce admin-only DELETE on public.customers while preserving branch-scoped
--   SELECT / INSERT / UPDATE access for authorized ERP users.
-- ============================================================================

DROP POLICY IF EXISTS "Role based customers access" ON public.customers;
DROP POLICY IF EXISTS "Customers branch select" ON public.customers;
DROP POLICY IF EXISTS "Customers branch insert" ON public.customers;
DROP POLICY IF EXISTS "Customers branch update" ON public.customers;
DROP POLICY IF EXISTS "Customers admin delete" ON public.customers;

CREATE POLICY "Customers branch select"
    ON public.customers FOR SELECT
    TO authenticated
    USING (
        public.is_admin() OR
        branch_id IS NULL OR
        branch_id = public.current_user_branch_id()
    );

CREATE POLICY "Customers branch insert"
    ON public.customers FOR INSERT
    TO authenticated
    WITH CHECK (
        public.is_admin() OR
        branch_id IS NULL OR
        branch_id = public.current_user_branch_id()
    );

CREATE POLICY "Customers branch update"
    ON public.customers FOR UPDATE
    TO authenticated
    USING (
        public.is_admin() OR
        branch_id IS NULL OR
        branch_id = public.current_user_branch_id()
    )
    WITH CHECK (
        public.is_admin() OR
        branch_id IS NULL OR
        branch_id = public.current_user_branch_id()
    );

CREATE POLICY "Customers admin delete"
    ON public.customers FOR DELETE
    TO authenticated
    USING (public.is_admin());

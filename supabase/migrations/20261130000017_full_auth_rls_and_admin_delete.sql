-- ============================================================================
-- MIGRATION: 20261130000017_full_auth_rls_and_admin_delete.sql
-- PURPOSE:
--   1. Drop overly broad "Allow profile updates" policy on public.profiles.
--   2. Add secure admin_delete_user(UUID) RPC to delete from both profiles & auth.users.
--   3. Clean up orphaned auth.users rows that have no active ERP profile.
--   4. Idempotently replace leftover "Public access to ..." and "Enable all for authenticated"
--      policies with authenticated, branch/role-scoped RLS policies.
-- ============================================================================

-- 1. Remove overly broad update policy on profiles
DROP POLICY IF EXISTS "Allow profile updates" ON public.profiles;

-- 2. Secure Admin User Deletion RPC (Deletes from profiles AND auth.users)
CREATE OR REPLACE FUNCTION public.admin_delete_user(target_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
    v_target_email TEXT;
BEGIN
    IF auth.uid() IS NULL OR NOT public.is_superadmin() THEN
        RAISE EXCEPTION 'Unauthorized: Only Owner / Superadmin can permanently delete users.';
    END IF;

    IF target_user_id = auth.uid() THEN
        RAISE EXCEPTION 'Operation blocked: You cannot delete your own active session account.';
    END IF;

    SELECT LOWER(email) INTO v_target_email
    FROM auth.users
    WHERE id = target_user_id;

    IF v_target_email IS NULL THEN
        SELECT LOWER(email) INTO v_target_email
        FROM public.profiles
        WHERE id = target_user_id OR user_id = target_user_id
        LIMIT 1;
    END IF;

    IF v_target_email = 'admin@billing.com' THEN
        RAISE EXCEPTION 'Operation blocked: Cannot delete the primary Root Superadmin account.';
    END IF;

    -- Delete profile first
    DELETE FROM public.profiles
    WHERE user_id = target_user_id OR id = target_user_id;

    -- Delete auth user if present
    DELETE FROM auth.users
    WHERE id = target_user_id;

    RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_user(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(UUID) TO authenticated;

-- 3. Remove orphaned auth.users created before trigger/autoconfirm fix with no profile
DELETE FROM auth.users u
WHERE LOWER(u.email) <> 'admin@billing.com'
  AND NOT EXISTS (
      SELECT 1 FROM public.profiles p WHERE p.user_id = u.id
  );

-- 4. Clean up duplicate audit_logs policy
DROP POLICY IF EXISTS "Allow system and users to insert audit_logs" ON public.audit_logs;

-- 5. Idempotently harden operational, inventory, billing & finance tables

-- Customer Payments
DROP POLICY IF EXISTS "Public access to customer_payments" ON public.customer_payments;
DROP POLICY IF EXISTS "Branch & finance access to customer_payments" ON public.customer_payments;
CREATE POLICY "Branch & finance access to customer_payments"
    ON public.customer_payments FOR ALL TO authenticated
    USING (public.is_admin() OR public.can_manage_finance() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR public.can_manage_finance() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

-- GL Entries
DROP POLICY IF EXISTS "Public access to gl_entries" ON public.gl_entries;
DROP POLICY IF EXISTS "Finance access to gl_entries" ON public.gl_entries;
CREATE POLICY "Finance access to gl_entries"
    ON public.gl_entries FOR ALL TO authenticated
    USING (public.is_admin() OR public.can_manage_finance())
    WITH CHECK (public.is_admin() OR public.can_manage_finance());

-- Imprest Floats & Transactions
DROP POLICY IF EXISTS "Public access to imprest_floats" ON public.imprest_floats;
DROP POLICY IF EXISTS "Branch access to imprest_floats" ON public.imprest_floats;
CREATE POLICY "Branch access to imprest_floats"
    ON public.imprest_floats FOR ALL TO authenticated
    USING (public.is_admin() OR public.can_manage_finance() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR public.can_manage_finance() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Public access to imprest_transactions" ON public.imprest_transactions;
DROP POLICY IF EXISTS "Authenticated access to imprest_transactions" ON public.imprest_transactions;
CREATE POLICY "Authenticated access to imprest_transactions"
    ON public.imprest_transactions FOR ALL TO authenticated
    USING (public.is_admin() OR public.can_manage_finance() OR EXISTS (
        SELECT 1 FROM public.imprest_floats f WHERE f.id = imprest_transactions.float_id
        AND (f.branch_id IS NULL OR f.branch_id = public.current_user_branch_id())
    ))
    WITH CHECK (public.is_admin() OR public.can_manage_finance() OR EXISTS (
        SELECT 1 FROM public.imprest_floats f WHERE f.id = imprest_transactions.float_id
        AND (f.branch_id IS NULL OR f.branch_id = public.current_user_branch_id())
    ));

-- Vendors & Subcontracting
DROP POLICY IF EXISTS "Public access to vendors" ON public.vendors;
DROP POLICY IF EXISTS "Branch access to vendors" ON public.vendors;
CREATE POLICY "Branch access to vendors"
    ON public.vendors FOR ALL TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Public access to vendor_rate_cards" ON public.vendor_rate_cards;
DROP POLICY IF EXISTS "Authenticated access to vendor_rate_cards" ON public.vendor_rate_cards;
CREATE POLICY "Authenticated access to vendor_rate_cards"
    ON public.vendor_rate_cards FOR ALL TO authenticated
    USING (true) WITH CHECK (public.is_admin() OR public.can_manage_finance());

DROP POLICY IF EXISTS "Public access to subcontract_orders" ON public.subcontract_orders;
DROP POLICY IF EXISTS "Branch access to subcontract_orders" ON public.subcontract_orders;
CREATE POLICY "Branch access to subcontract_orders"
    ON public.subcontract_orders FOR ALL TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Public access to subcontract_bills" ON public.subcontract_bills;
DROP POLICY IF EXISTS "Branch access to subcontract_bills" ON public.subcontract_bills;
CREATE POLICY "Branch access to subcontract_bills"
    ON public.subcontract_bills FOR ALL TO authenticated
    USING (public.is_admin() OR public.can_manage_finance() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR public.can_manage_finance() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Public access to vendor_payments" ON public.vendor_payments;
DROP POLICY IF EXISTS "Finance access to vendor_payments" ON public.vendor_payments;
CREATE POLICY "Finance access to vendor_payments"
    ON public.vendor_payments FOR ALL TO authenticated
    USING (public.is_admin() OR public.can_manage_finance() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR public.can_manage_finance());

-- Workforce Allotments & Advances
DROP POLICY IF EXISTS "Public access to workforce_allotments" ON public.workforce_allotments;
DROP POLICY IF EXISTS "Branch access to workforce_allotments" ON public.workforce_allotments;
CREATE POLICY "Branch access to workforce_allotments"
    ON public.workforce_allotments FOR ALL TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Public access to worker_advances" ON public.worker_advances;
DROP POLICY IF EXISTS "Branch access to worker_advances" ON public.worker_advances;
CREATE POLICY "Branch access to worker_advances"
    ON public.worker_advances FOR ALL TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR public.can_manage_payroll() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Public access to worker_wage_rates" ON public.worker_wage_rates;
DROP POLICY IF EXISTS "Authenticated access to worker_wage_rates" ON public.worker_wage_rates;
CREATE POLICY "Authenticated access to worker_wage_rates"
    ON public.worker_wage_rates FOR ALL TO authenticated
    USING (true) WITH CHECK (public.is_admin() OR public.can_manage_payroll());

-- Works Stages, Variations, Handovers
DROP POLICY IF EXISTS "Public access to work_stages" ON public.work_stages;
DROP POLICY IF EXISTS "Authenticated access to work_stages" ON public.work_stages;
CREATE POLICY "Authenticated access to work_stages"
    ON public.work_stages FOR ALL TO authenticated
    USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to work_variations" ON public.work_variations;
DROP POLICY IF EXISTS "Branch access to work_variations" ON public.work_variations;
CREATE POLICY "Branch access to work_variations"
    ON public.work_variations FOR ALL TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Public access to handover_certificates" ON public.handover_certificates;
DROP POLICY IF EXISTS "Branch access to handover_certificates" ON public.handover_certificates;
CREATE POLICY "Branch access to handover_certificates"
    ON public.handover_certificates FOR ALL TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

-- System Notifications
DROP POLICY IF EXISTS "Enable all for authenticated users on system_notifications" ON public.system_notifications;
DROP POLICY IF EXISTS "Branch read system_notifications" ON public.system_notifications;
DROP POLICY IF EXISTS "Authenticated insert/update system_notifications" ON public.system_notifications;
DROP POLICY IF EXISTS "Authenticated mark-read system_notifications" ON public.system_notifications;
DROP POLICY IF EXISTS "Admin delete system_notifications" ON public.system_notifications;
CREATE POLICY "Branch read system_notifications"
    ON public.system_notifications FOR SELECT TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());
CREATE POLICY "Authenticated insert/update system_notifications"
    ON public.system_notifications FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated mark-read system_notifications"
    ON public.system_notifications FOR UPDATE TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());
CREATE POLICY "Admin delete system_notifications"
    ON public.system_notifications FOR DELETE TO authenticated
    USING (public.is_admin());

-- Services & AMC
DROP POLICY IF EXISTS "Enable all for authenticated users on service_tickets" ON public.service_tickets;
DROP POLICY IF EXISTS "Branch access to service_tickets" ON public.service_tickets;
CREATE POLICY "Branch access to service_tickets"
    ON public.service_tickets FOR ALL TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Enable all for authenticated users on amc_contracts" ON public.amc_contracts;
DROP POLICY IF EXISTS "Branch access to amc_contracts" ON public.amc_contracts;
CREATE POLICY "Branch access to amc_contracts"
    ON public.amc_contracts FOR ALL TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Enable all for authenticated users on amc_visits" ON public.amc_visits;
DROP POLICY IF EXISTS "Authenticated access to amc_visits" ON public.amc_visits;
CREATE POLICY "Authenticated access to amc_visits"
    ON public.amc_visits FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Enable all for authenticated users on warranty_claims" ON public.warranty_claims;
DROP POLICY IF EXISTS "Branch access to warranty_claims" ON public.warranty_claims;
CREATE POLICY "Branch access to warranty_claims"
    ON public.warranty_claims FOR ALL TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

-- Customer Sites, Snags, GL Accounts
DROP POLICY IF EXISTS "Public access to customer_sites" ON public.customer_sites;
DROP POLICY IF EXISTS "Authenticated access to customer_sites" ON public.customer_sites;
CREATE POLICY "Authenticated access to customer_sites"
    ON public.customer_sites FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to snag_items" ON public.snag_items;
DROP POLICY IF EXISTS "Authenticated access to snag_items" ON public.snag_items;
CREATE POLICY "Authenticated access to snag_items"
    ON public.snag_items FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to gl_accounts" ON public.gl_accounts;
DROP POLICY IF EXISTS "Authenticated read gl_accounts" ON public.gl_accounts;
DROP POLICY IF EXISTS "Finance manage gl_accounts" ON public.gl_accounts;
CREATE POLICY "Authenticated read gl_accounts"
    ON public.gl_accounts FOR SELECT TO authenticated USING (true);
CREATE POLICY "Finance manage gl_accounts"
    ON public.gl_accounts FOR ALL TO authenticated
    USING (public.is_admin() OR public.can_manage_finance())
    WITH CHECK (public.is_admin() OR public.can_manage_finance());

-- Billing & Quotations Child Tables
DROP POLICY IF EXISTS "Public access to quotation_items" ON public.quotation_items;
DROP POLICY IF EXISTS "Authenticated access to quotation_items" ON public.quotation_items;
CREATE POLICY "Authenticated access to quotation_items"
    ON public.quotation_items FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to contract_payment_schedules" ON public.contract_payment_schedules;
DROP POLICY IF EXISTS "Authenticated access to contract_payment_schedules" ON public.contract_payment_schedules;
CREATE POLICY "Authenticated access to contract_payment_schedules"
    ON public.contract_payment_schedules FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to invoice_items" ON public.invoice_items;
DROP POLICY IF EXISTS "Authenticated access to invoice_items" ON public.invoice_items;
CREATE POLICY "Authenticated access to invoice_items"
    ON public.invoice_items FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to retention_records" ON public.retention_records;
DROP POLICY IF EXISTS "Branch access to retention_records" ON public.retention_records;
CREATE POLICY "Branch access to retention_records"
    ON public.retention_records FOR ALL TO authenticated
    USING (public.is_admin() OR public.can_manage_finance() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR public.can_manage_finance() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

-- Inventory & Tools Tables
DROP POLICY IF EXISTS "Public access to stock_locations" ON public.stock_locations;
DROP POLICY IF EXISTS "Branch access to stock_locations" ON public.stock_locations;
CREATE POLICY "Branch access to stock_locations"
    ON public.stock_locations FOR ALL TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Public access to inventory_items" ON public.inventory_items;
DROP POLICY IF EXISTS "Branch access to inventory_items" ON public.inventory_items;
CREATE POLICY "Branch access to inventory_items"
    ON public.inventory_items FOR ALL TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Public access to material_requisitions" ON public.material_requisitions;
DROP POLICY IF EXISTS "Branch access to material_requisitions" ON public.material_requisitions;
CREATE POLICY "Branch access to material_requisitions"
    ON public.material_requisitions FOR ALL TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Public access to requisition_items" ON public.requisition_items;
DROP POLICY IF EXISTS "Authenticated access to requisition_items" ON public.requisition_items;
CREATE POLICY "Authenticated access to requisition_items"
    ON public.requisition_items FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to stock_transfers" ON public.stock_transfers;
DROP POLICY IF EXISTS "Branch access to stock_transfers" ON public.stock_transfers;
CREATE POLICY "Branch access to stock_transfers"
    ON public.stock_transfers FOR ALL TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Public access to transfer_items" ON public.transfer_items;
DROP POLICY IF EXISTS "Authenticated access to transfer_items" ON public.transfer_items;
CREATE POLICY "Authenticated access to transfer_items"
    ON public.transfer_items FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to site_material_reconciliations" ON public.site_material_reconciliations;
DROP POLICY IF EXISTS "Authenticated access to site_material_reconciliations" ON public.site_material_reconciliations;
CREATE POLICY "Authenticated access to site_material_reconciliations"
    ON public.site_material_reconciliations FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access to tools" ON public.tools;
DROP POLICY IF EXISTS "Branch access to tools" ON public.tools;
CREATE POLICY "Branch access to tools"
    ON public.tools FOR ALL TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Public access to tool_assignments" ON public.tool_assignments;
DROP POLICY IF EXISTS "Authenticated access to tool_assignments" ON public.tool_assignments;
CREATE POLICY "Authenticated access to tool_assignments"
    ON public.tool_assignments FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Measurement Sheets & Lines
DROP POLICY IF EXISTS "Public access to measurement_sheets" ON public.measurement_sheets;
DROP POLICY IF EXISTS "Branch access to measurement_sheets" ON public.measurement_sheets;
CREATE POLICY "Branch access to measurement_sheets"
    ON public.measurement_sheets FOR ALL TO authenticated
    USING (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id())
    WITH CHECK (public.is_admin() OR branch_id IS NULL OR branch_id = public.current_user_branch_id());

DROP POLICY IF EXISTS "Public access to measurement_lines" ON public.measurement_lines;
DROP POLICY IF EXISTS "Authenticated access to measurement_lines" ON public.measurement_lines;
CREATE POLICY "Authenticated access to measurement_lines"
    ON public.measurement_lines FOR ALL TO authenticated USING (true) WITH CHECK (true);

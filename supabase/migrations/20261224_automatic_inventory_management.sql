-- ==========================================================================
-- GYARA GYARA — Automatic Inventory & Stock Management Migration
-- Run manually in Supabase SQL Editor.
-- Non-destructive: preserves all existing tables, data, and RLS policies.
-- Does NOT deduct stock retroactively for previously completed orders.
-- ==========================================================================

BEGIN;

-- 1. Prevent negative product stock at the database level (scoped to public.products)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'products_stock_non_negative_chk'
      AND conrelid = 'public.products'::regclass
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT products_stock_non_negative_chk
      CHECK (stock >= 0);
  END IF;
END $$;

-- Ensure ordinary users cannot directly modify products.stock
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.products FROM PUBLIC, anon, authenticated;

-- 2. Audit log table for stock movements (service_role only)
CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id TEXT NOT NULL REFERENCES public.products(id),
  order_id UUID REFERENCES public.orders(id),
  movement_type TEXT NOT NULL CHECK (movement_type IN ('sale', 'restock', 'adjustment')),
  quantity_change INTEGER NOT NULL,
  stock_before INTEGER NOT NULL,
  stock_after INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS inventory_movements_order_product_key
  ON public.inventory_movements (order_id, product_id)
  WHERE order_id IS NOT NULL AND movement_type = 'sale';

ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.inventory_movements FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.inventory_movements TO service_role;

-- 3. Update complete_mock_payment to deduct stock atomically on success ONLY
CREATE OR REPLACE FUNCTION public.complete_mock_payment(
  p_user_id UUID,
  p_order_id UUID,
  p_request_id TEXT,
  p_transaction_id TEXT,
  p_payment_method TEXT,
  p_outcome TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_existing public.mock_payments%ROWTYPE;
  v_paid_at TIMESTAMPTZ := NOW();
  v_stock_item RECORD;
  v_product public.products%ROWTYPE;
  v_stock_after INTEGER;
  v_item RECORD;
  v_cart public.cart_items%ROWTYPE;
  v_cart_item_id UUID;
  v_ordered_qty INTEGER;
BEGIN
  IF p_request_id IS NULL OR btrim(p_request_id) = '' THEN
    RAISE EXCEPTION 'request_id is required';
  END IF;

  IF p_payment_method IS NULL OR p_payment_method NOT IN ('upi', 'card', 'netbanking') THEN
    RAISE EXCEPTION 'Invalid payment_method: %. Allowed: upi, card, netbanking', COALESCE(p_payment_method, 'NULL');
  END IF;

  IF p_outcome IS NULL OR p_outcome NOT IN ('success', 'failed', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid outcome: %. Allowed: success, failed, cancelled', COALESCE(p_outcome, 'NULL');
  END IF;

  -- Lock order row and verify ownership + is_test = TRUE
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
    AND user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found or inaccessible';
  END IF;

  IF v_order.is_test IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'Mock payments are only allowed for test orders';
  END IF;

  -- Idempotency check scoped to (order_id, request_id)
  SELECT * INTO v_existing
  FROM public.mock_payments
  WHERE order_id = v_order.id
    AND request_id = btrim(p_request_id)
  LIMIT 1;

  IF FOUND THEN
    IF v_existing.payment_method IS DISTINCT FROM p_payment_method
       OR v_existing.status IS DISTINCT FROM p_outcome THEN
      RAISE EXCEPTION 'Conflicting payment request: request_id already used with different payment_method or outcome';
    END IF;

    RETURN jsonb_build_object(
      'order_id', v_existing.order_id,
      'transaction_id', v_existing.transaction_id,
      'payment_method', v_existing.payment_method,
      'amount_paise', v_existing.amount_paise,
      'currency', COALESCE(v_order.currency, 'INR'),
      'status', v_existing.status,
      'idempotent_replay', TRUE
    );
  END IF;

  IF v_order.payment_status <> 'pending' OR v_order.order_status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending test orders can be processed';
  END IF;

  -- For successful payments: verify order has items, lock & validate stock, deduct atomically, log movement
  IF p_outcome = 'success' THEN
    IF NOT EXISTS (SELECT 1 FROM public.order_items WHERE order_id = v_order.id) THEN
      RAISE EXCEPTION 'Cannot complete payment for an order with no items';
    END IF;

    FOR v_stock_item IN
      SELECT product_id, SUM(quantity)::INTEGER AS total_qty
      FROM public.order_items
      WHERE order_id = v_order.id
      GROUP BY product_id
      ORDER BY product_id ASC
    LOOP
      IF v_stock_item.total_qty IS NULL OR v_stock_item.total_qty <= 0 THEN
        RAISE EXCEPTION 'Invalid order item quantity for product %', v_stock_item.product_id;
      END IF;

      SELECT * INTO v_product
      FROM public.products
      WHERE id = v_stock_item.product_id
      FOR UPDATE;

      IF NOT FOUND OR v_product.is_active IS DISTINCT FROM TRUE THEN
        RAISE EXCEPTION 'Unfortunately, some items in your cart are no longer available in the requested quantity. Please update your cart and try again.';
      END IF;

      IF v_product.stock IS NULL OR v_product.stock < v_stock_item.total_qty THEN
        RAISE EXCEPTION 'Unfortunately, some items in your cart are no longer available in the requested quantity. Please update your cart and try again.';
      END IF;

      v_stock_after := v_product.stock - v_stock_item.total_qty;

      UPDATE public.products
      SET stock = v_stock_after
      WHERE id = v_product.id;

      INSERT INTO public.inventory_movements (
        product_id,
        order_id,
        movement_type,
        quantity_change,
        stock_before,
        stock_after
      ) VALUES (
        v_product.id,
        v_order.id,
        'sale',
        -v_stock_item.total_qty,
        v_product.stock,
        v_stock_after
      );
    END LOOP;
  END IF;

  -- Record mock transaction
  INSERT INTO public.mock_payments (
    order_id,
    transaction_id,
    amount_paise,
    payment_method,
    status,
    request_id
  ) VALUES (
    v_order.id,
    p_transaction_id,
    v_order.total_paise,
    p_payment_method,
    p_outcome,
    btrim(p_request_id)
  );

  IF p_outcome = 'success' THEN
    UPDATE public.orders
    SET payment_status = 'paid',
        order_status = 'confirmed',
        paid_at = v_paid_at
    WHERE id = v_order.id
      AND user_id = p_user_id;

    -- Safely delete only unchanged original cart rows
    FOR v_item IN
      SELECT product_id, quantity, COALESCE(customization, '{}'::jsonb) AS customization
      FROM public.order_items
      WHERE order_id = v_order.id
    LOOP
      IF v_item.customization ? '_cart_item_id' THEN
        v_cart_item_id := (v_item.customization->>'_cart_item_id')::UUID;
        v_ordered_qty := COALESCE((v_item.customization->>'_ordered_qty')::INTEGER, v_item.quantity);

        SELECT * INTO v_cart
        FROM public.cart_items
        WHERE id = v_cart_item_id
          AND user_id = p_user_id
          AND product_id = v_item.product_id
          AND quantity = v_ordered_qty
          AND COALESCE(customization, '{}'::jsonb) = (v_item.customization - '_cart_item_id' - '_ordered_qty')
        FOR UPDATE;

        IF FOUND THEN
          DELETE FROM public.cart_items
          WHERE id = v_cart.id
            AND user_id = p_user_id;
        END IF;
      END IF;
    END LOOP;

    RETURN jsonb_build_object(
      'order_id', v_order.id,
      'transaction_id', p_transaction_id,
      'payment_method', p_payment_method,
      'amount_paise', v_order.total_paise,
      'currency', COALESCE(v_order.currency, 'INR'),
      'status', 'success',
      'payment_status', 'paid',
      'order_status', 'confirmed',
      'paid_at', v_paid_at
    );
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'transaction_id', p_transaction_id,
    'payment_method', p_payment_method,
    'amount_paise', v_order.total_paise,
    'currency', COALESCE(v_order.currency, 'INR'),
    'status', p_outcome,
    'payment_status', 'pending',
    'order_status', 'pending'
  );
END;
$$;

-- 4. Keep execution strictly limited to service_role
REVOKE ALL ON FUNCTION public.complete_mock_payment(UUID, UUID, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_mock_payment(UUID, UUID, TEXT, TEXT, TEXT, TEXT) TO service_role;

COMMIT;

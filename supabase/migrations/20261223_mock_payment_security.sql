-- ==========================================================================
-- GYARA GYARA — Final Atomic Mock Payment Migration
-- Run manually in Supabase SQL Editor.
-- Preserves all existing tables, customer data, and RLS policies.
-- ==========================================================================

-- 1. Add idempotency columns (safe if already present)
ALTER TABLE IF EXISTS public.orders
  ADD COLUMN IF NOT EXISTS checkout_request_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS orders_user_checkout_request_id_key
  ON public.orders (user_id, checkout_request_id)
  WHERE checkout_request_id IS NOT NULL;

ALTER TABLE IF EXISTS public.mock_payments
  ADD COLUMN IF NOT EXISTS request_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS mock_payments_order_request_id_key
  ON public.mock_payments (order_id, request_id)
  WHERE request_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS mock_payments_one_success_per_order_key
  ON public.mock_payments (order_id)
  WHERE status = 'success';

-- 2. Atomic service-role-only order creation function
CREATE OR REPLACE FUNCTION public.create_mock_order_atomic(
  p_user_id UUID,
  p_address_id UUID,
  p_checkout_request_id TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing public.orders%ROWTYPE;
  v_address public.addresses%ROWTYPE;
  v_order_id UUID;
  v_subtotal_paise BIGINT := 0;
  v_shipping_paise BIGINT := 0;
  v_total_paise BIGINT := 0;
  v_item_count INTEGER := 0;
  v_items JSONB := '[]'::jsonb;
  v_cart RECORD;
  v_stock_check RECORD;
  v_product public.products%ROWTYPE;
  v_custom JSONB;
  v_size TEXT;
  v_frame TEXT;
  v_size_extra BIGINT;
  v_frame_extra BIGINT;
  v_unit_paise BIGINT;
  v_elem JSONB;
BEGIN
  -- Validate checkout request ID
  IF p_checkout_request_id IS NULL OR btrim(p_checkout_request_id) = '' THEN
    RAISE EXCEPTION 'checkout_request_id is required';
  END IF;

  -- Idempotency: return existing order for same (user_id, checkout_request_id)
  SELECT * INTO v_existing
  FROM public.orders
  WHERE user_id = p_user_id
    AND checkout_request_id = btrim(p_checkout_request_id)
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'order_id', v_existing.id,
      'subtotal_paise', v_existing.subtotal_paise,
      'shipping_paise', v_existing.shipping_paise,
      'total_paise', v_existing.total_paise,
      'currency', COALESCE(v_existing.currency, 'INR'),
      'is_test', v_existing.is_test,
      'payment_status', v_existing.payment_status,
      'order_status', v_existing.order_status,
      'idempotent_replay', TRUE
    );
  END IF;

  -- Verify shipping address belongs to user
  SELECT * INTO v_address
  FROM public.addresses
  WHERE id = p_address_id
    AND user_id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or inaccessible shipping address';
  END IF;

  -- Lock user's cart rows
  PERFORM 1
  FROM public.cart_items
  WHERE user_id = p_user_id
  FOR UPDATE;

  SELECT COUNT(*) INTO v_item_count
  FROM public.cart_items
  WHERE user_id = p_user_id;

  IF v_item_count = 0 THEN
    RAISE EXCEPTION 'Shopping cart is empty';
  END IF;

  -- Validate combined stock per product_id across all customized cart rows
  FOR v_stock_check IN
    SELECT product_id, SUM(quantity)::BIGINT AS total_qty
    FROM public.cart_items
    WHERE user_id = p_user_id
    GROUP BY product_id
  LOOP
    SELECT * INTO v_product
    FROM public.products
    WHERE id = v_stock_check.product_id
      AND is_active = TRUE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product unavailable: %', v_stock_check.product_id;
    END IF;

    IF v_stock_check.total_qty > v_product.stock THEN
      RAISE EXCEPTION 'Insufficient stock for product % (requested %, available %)',
        v_product.name, v_stock_check.total_qty, v_product.stock;
    END IF;
  END LOOP;

  -- Pre-calculate all line items and totals using BIGINT before inserting order
  FOR v_cart IN
    SELECT id, product_id, quantity, COALESCE(customization, '{}'::jsonb) AS customization
    FROM public.cart_items
    WHERE user_id = p_user_id
    ORDER BY created_at ASC
  LOOP
    IF v_cart.quantity < 1 OR v_cart.quantity > 99 THEN
      RAISE EXCEPTION 'Invalid quantity for product %', v_cart.product_id;
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = v_cart.product_id
      AND is_active = TRUE;

    v_custom := v_cart.customization;
    v_unit_paise := v_product.price_paise::BIGINT;

    IF (v_product.customizable = TRUE OR v_product.category = 'Canvas') AND v_custom <> '{}'::jsonb THEN
      v_size := COALESCE(v_custom->>'size', '22');
      v_frame := COALESCE(v_custom->>'frame', 'Natural Oak');

      v_size_extra := CASE v_size
        WHEN '12' THEN -50000
        WHEN '18' THEN -20000
        WHEN '22' THEN 0
        WHEN '24' THEN 60000
        WHEN '30' THEN 140000
        ELSE NULL
      END;

      IF v_size_extra IS NULL THEN
        RAISE EXCEPTION 'Invalid canvas size: %', v_size;
      END IF;

      v_frame_extra := CASE v_frame
        WHEN 'Natural Oak' THEN 0
        WHEN 'Black' THEN 20000
        WHEN 'Walnut' THEN 35000
        WHEN 'No Frame' THEN -40000
        ELSE NULL
      END;

      IF v_frame_extra IS NULL THEN
        RAISE EXCEPTION 'Invalid frame option: %', v_frame;
      END IF;

      v_unit_paise := GREATEST(99900::BIGINT, v_product.price_paise::BIGINT + v_size_extra + v_frame_extra);
    END IF;

    v_subtotal_paise := v_subtotal_paise + (v_unit_paise * v_cart.quantity::BIGINT);

    v_items := v_items || jsonb_build_array(
      jsonb_build_object(
        'product_id', v_product.id,
        'product_name', v_product.name,
        'unit_price_paise', v_unit_paise,
        'quantity', v_cart.quantity,
        'customization', v_custom || jsonb_build_object(
          '_cart_item_id', v_cart.id,
          '_ordered_qty', v_cart.quantity
        )
      )
    );
  END LOOP;

  -- Free shipping >= ₹2,500 (250000 paise), else ₹150 (15000 paise)
  v_shipping_paise := CASE WHEN v_subtotal_paise >= 250000 THEN 0::BIGINT ELSE 15000::BIGINT END;
  v_total_paise := v_subtotal_paise + v_shipping_paise;

  IF v_total_paise <= 0 THEN
    RAISE EXCEPTION 'Order total must be greater than zero';
  END IF;

  -- Insert order with final calculated totals (no address_id column, no zero placeholder)
  INSERT INTO public.orders (
    user_id,
    shipping_address,
    subtotal_paise,
    shipping_paise,
    total_paise,
    currency,
    is_test,
    payment_status,
    order_status,
    checkout_request_id
  ) VALUES (
    p_user_id,
    to_jsonb(v_address),
    v_subtotal_paise,
    v_shipping_paise,
    v_total_paise,
    'INR',
    TRUE,
    'pending',
    'pending',
    btrim(p_checkout_request_id)
  )
  RETURNING id INTO v_order_id;

  -- Insert order_items without image_url or line_total_paise (generated total_paise auto-computes)
  FOR v_elem IN SELECT * FROM jsonb_array_elements(v_items)
  LOOP
    INSERT INTO public.order_items (
      order_id,
      product_id,
      product_name,
      unit_price_paise,
      quantity,
      customization
    ) VALUES (
      v_order_id,
      v_elem->>'product_id',
      v_elem->>'product_name',
      (v_elem->>'unit_price_paise')::BIGINT,
      (v_elem->>'quantity')::INTEGER,
      v_elem->'customization'
    );
  END LOOP;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'subtotal_paise', v_subtotal_paise,
    'shipping_paise', v_shipping_paise,
    'total_paise', v_total_paise,
    'currency', 'INR',
    'is_test', TRUE,
    'payment_status', 'pending',
    'order_status', 'pending'
  );
END;
$$;

-- 3. Atomic service-role-only mock payment completion function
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
  v_item RECORD;
  v_cart public.cart_items%ROWTYPE;
  v_cart_item_id UUID;
  v_ordered_qty INTEGER;
BEGIN
  IF p_request_id IS NULL OR btrim(p_request_id) = '' THEN
    RAISE EXCEPTION 'request_id is required';
  END IF;

  IF p_payment_method NOT IN ('upi', 'card', 'netbanking') THEN
    RAISE EXCEPTION 'Invalid payment_method: %. Allowed: upi, card, netbanking', p_payment_method;
  END IF;

  IF p_outcome NOT IN ('success', 'failed', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid outcome: %. Allowed: success, failed, cancelled', p_outcome;
  END IF;

  -- Lock order and verify ownership + is_test = TRUE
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

  -- Insert mock transaction (existing columns + request_id only)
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

    -- Safely delete only unchanged original cart rows (never delete newly added/modified items)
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

-- 4. Restrict execution strictly to service_role
REVOKE ALL ON FUNCTION public.create_mock_order_atomic(UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_mock_order_atomic(UUID, UUID, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.complete_mock_payment(UUID, UUID, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_mock_payment(UUID, UUID, TEXT, TEXT, TEXT, TEXT) TO service_role;

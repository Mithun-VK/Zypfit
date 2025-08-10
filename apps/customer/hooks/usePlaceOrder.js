// apps/customer/src/hooks/usePlaceOrder.js
import { useCallback, useState } from 'react';
import { post } from '../services/api';

/**
 * Hook that places an order via POST /orders
 * Returns: { placeOrder, loading, error }
 */
export function usePlaceOrder() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const placeOrder = useCallback(async ({ productId, quantity = 1, paymentMethod, addressId }) => {
    setLoading(true);
    setError(null);
    try {
      // Adjust payload to match your backend
      const payload = { productId, quantity, paymentMethod, addressId };
      const { data } = await post('/orders', payload);
      // Expecting { order: { _id, status, ... } }
      return data?.order;
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return { placeOrder, loading, error };
}


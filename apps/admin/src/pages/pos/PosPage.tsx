import { useSearchParams } from 'react-router';
import { RequestPos } from './RequestPos';
import { WalkInPos } from './WalkInPos';

/** Kassa: `?order=<id>` — yozma murojaatga tovar qo'shish; aksi — joyida sotuv (mijoz nomidan olib ketish buyurtmasi) */
export function PosPage() {
  const [params] = useSearchParams();
  const order = params.get('order');
  return order ? <RequestPos key={order} orderId={order} /> : <WalkInPos />;
}

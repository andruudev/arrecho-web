import { useEffect, useState } from 'preact/hooks';
import {
  readSavedProducts,
  readSavedDesigns,
  subscribeSaved,
} from '../../lib/saved';
export default function SavedBadge() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const update = () =>
      setCount(readSavedProducts().length + readSavedDesigns().length);
    update();
    return subscribeSaved(update);
  }, []);
  return (
    <a
      href="/favoritas"
      class="saved-link"
      aria-label={`Mis favoritas: ${count} guardadas`}
    >
      <span aria-hidden="true">♡</span>
      <span class="saved-link-label">Favoritas</span>
      {count > 0 && <b>{count}</b>}
    </a>
  );
}

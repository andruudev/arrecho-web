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
      class="saved-pill"
      aria-label={`Favoritas: ${count} guardadas`}
      title="Mis diseños guardados"
    >
      <svg
        width="17"
        height="17"
        viewBox="0 0 24 24"
        fill={count > 0 ? 'currentColor' : 'none'}
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
      </svg>
      <span class="saved-pill-label">Guardados</span>
      {count > 0 && <b class="saved-pill-count">{count}</b>}
    </a>
  );
}

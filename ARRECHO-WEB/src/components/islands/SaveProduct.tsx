import { useEffect, useState } from 'preact/hooks';
import {
  readSavedProducts,
  toggleSavedProduct,
  subscribeSaved,
} from '../../lib/saved';
export default function SaveProduct({
  id,
  name,
}: {
  id: string;
  name: string;
}) {
  const [saved, setSaved] = useState(false),
    [error, setError] = useState(''),
    [ready, setReady] = useState(false);
  useEffect(() => {
    const update = () => setSaved(readSavedProducts().includes(id));
    update();
    setReady(true);
    return subscribeSaved(update);
  }, [id]);
  return (
    <div class="save-product">
      <button
        class={`save-product-button ${saved ? 'is-saved' : ''}`}
        disabled={!ready}
        type="button"
        aria-label={`${saved ? 'Quitar' : 'Guardar'} ${name} ${saved ? 'de' : 'en'} favoritas`}
        aria-pressed={saved}
        onClick={() => {
          setError(
            toggleSavedProduct(id)
              ? ''
              : 'No pudimos guardar. Revisa el almacenamiento del navegador.',
          );
        }}
      >
        <span aria-hidden="true">{saved ? '♥' : '♡'}</span>
        {saved ? 'Guardado' : 'Guardar'}
      </button>
      {error && (
        <p role="alert" class="error">
          {error}
        </p>
      )}
    </div>
  );
}

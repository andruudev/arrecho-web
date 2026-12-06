import { useEffect, useRef, useState } from 'preact/hooks';
import { totes, storeConfig } from '../../data/store';
export default function ARViewer() {
  const [id, setId] = useState(totes[0].id);
  const [active, setActive] = useState(false);
  const [error, setError] = useState('');
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const pending = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    const design = new URLSearchParams(location.search).get('design');
    if (totes.some((t) => t.id === design && !t.customizable)) setId(design!);
    return () => {
      mounted.current = false;
      stream.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(() => {
    if (active && video.current) {
      video.current.srcObject = stream.current;
      video.current
        .play()
        .catch(() => setError('Toca el video para iniciar la cámara.'));
    }
  }, [active]);
  async function start() {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(
        'Este navegador no permite cámara. Usa HTTPS en un navegador compatible o prueba la vista digital.',
      );
      return;
    }
    pending.current = true;
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      if (!mounted.current || !pending.current) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = s;
      setActive(true);
    } catch {
      setError(
        'No se pudo abrir la cámara. Revisa los permisos o continúa con la vista digital.',
      );
    } finally {
      pending.current = false;
    }
  }
  function stop() {
    pending.current = false;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setActive(false);
  }
  const tote = totes.find((t) => t.id === id)!;
  return (
    <div class="ar-module">
      <label class="field">
        Elige el diseño
        <select value={id} onChange={(e) => setId(e.currentTarget.value)}>
          {totes
            .filter((t) => !t.customizable)
            .map((t) => (
              <option value={t.id}>{t.name}</option>
            ))}
        </select>
      </label>
      <div class="ar-stage">
        {active && <video ref={video} playsInline muted autoPlay controls />}
        <div class="digital-design" style={{ background: tote.color }}>
          {tote.phrase}
        </div>
      </div>
      <div class="actions">
        <button class="button" onClick={active ? stop : start}>
          {active ? 'Cerrar cámara' : 'Probar con mi cámara'} ↗
        </button>
        {storeConfig.arUrl && (
          <a
            class="text-link"
            href={`${storeConfig.arUrl}${storeConfig.arUrl.includes('?') ? '&' : '?'}design=${encodeURIComponent(id)}`}
          >
            Abrir escena WebAR ↗
          </a>
        )}
      </div>
      <p role="alert" class="error">
        {error}
      </p>
      <p class="notice">
        Demo de vista digital con superposición en cámara; todavía no reconoce
        ni sigue el diseño físico. El reconocimiento WebAR requiere conectar la
        escena y su marcador final. En escritorio puedes explorar los diseños
        sin cámara. La cámara solo se usa en este dispositivo y se apaga al
        cerrar la vista.
      </p>
    </div>
  );
}

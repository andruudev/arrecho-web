import { useEffect, useRef, useState } from 'preact/hooks';
import { totes, storeConfig } from '../../data/store';
import { personalizationLimits } from '../../data/personalization.mjs';
import {
  arDesign,
  arPlacement,
  externalARLink,
  arLink,
  initialPlacement,
  placement,
  type ARPlacement,
} from '../../lib/ar-state';
import {
  customArtPlacement,
  initialDesign,
  parseDesign,
  designPath,
  type Design,
} from '../../lib/design';
import { useCamera } from '../../lib/use-camera';
import type { CameraFacing } from '../../lib/camera';
import { errorMessage } from '../../lib/errors';
import TotePreview from '../ar/TotePreview';

export default function ARViewer() {
  const [design, setDesign] = useState<Design>(initialDesign),
    [pose, setPose] = useState<ARPlacement>(initialPlacement),
    [facing, setFacing] = useState<CameraFacing>('environment');
  const [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [shared, setShared] = useState(''),
    [capturing, setCapturing] = useState(false),
    [cameraReady, setCameraReady] = useState(false);
  const camera = useCamera(),
    video = useRef<HTMLVideoElement>(null),
    svg = useRef<SVGSVGElement>(null),
    stage = useRef<HTMLDivElement>(null),
    captureLock = useRef(false);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    originX: number;
    originY: number;
  } | null>(null);
  useEffect(() => {
    setDesign(arDesign(location.search));
    setPose(arPlacement(location.search));
    if (
      new URLSearchParams(location.search).has('mix') &&
      !parseDesign(new URLSearchParams(location.search).get('mix'))
    )
      setNotice(
        'Ese enlace no está completo. Puedes elegir un diseño nuevo aquí.',
      );
  }, []);
  useEffect(() => {
    setCameraReady(false);
    const el = video.current;
    if (!el) return;
    let cancelled = false;
    el.srcObject = camera.stream;
    if (camera.stream)
      void el.play().catch(() => {
        if (!cancelled) setError('Toca el video para iniciar la cámara.');
      });
    return () => {
      cancelled = true;
      el.pause();
      el.srcObject = null;
    };
  }, [camera.stream]);
  const tote = totes.find((t) => t.id === design.tote)!,
    active = camera.status === 'active',
    requesting = camera.status === 'requesting',
    valid = !!parseDesign(JSON.stringify(design));
  const pinCount = Object.values(design.counts).reduce((n, q) => n + q, 0);
  function update(patch: Partial<Design>) {
    setDesign((d) => ({ ...d, ...patch }));
    setError('');
    setNotice('');
    setShared('');
  }
  function adjust(key: keyof ARPlacement, value: number) {
    setPose((p) => placement({ ...p, [key]: value }));
  }
  function adjustCustomArt(
    patch: Partial<ReturnType<typeof customArtPlacement>>,
  ) {
    update({
      customArt: customArtPlacement({ ...design.customArt, ...patch }),
    });
  }
  function start() {
    setError('');
    void camera.start(facing);
  }
  function pointerDown(event: PointerEvent) {
    if (event.button !== 0) return;
    const target = event.currentTarget as SVGGElement;
    event.preventDefault();
    target.setPointerCapture(event.pointerId);
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      originX: pose.x,
      originY: pose.y,
    };
  }
  function pointerMove(event: PointerEvent) {
    const d = drag.current,
      r = stage.current?.getBoundingClientRect();
    if (!d || d.id !== event.pointerId || !r || !r.width || !r.height) return;
    setPose((p) =>
      placement({
        ...p,
        x: d.originX + ((event.clientX - d.x) / r.width) * 100,
        y: d.originY + ((event.clientY - d.y) / r.height) * 100,
      }),
    );
  }
  function pointerUp(event: PointerEvent) {
    const target = event.currentTarget as SVGGElement;
    if (target.hasPointerCapture(event.pointerId))
      target.releasePointerCapture(event.pointerId);
    drag.current = null;
  }
  async function capture() {
    if (captureLock.current || !svg.current) return;
    captureLock.current = true;
    setCapturing(true);
    setError('');
    setNotice('');
    try {
      if (active && !cameraReady)
        throw Error('Espera a que la cámara termine de abrirse.');
      const { capturePreview, downloadCapture } =
        await import('../../lib/ar-capture');
      const blob = await capturePreview(
        svg.current,
        active ? video.current : null,
      );
      downloadCapture(blob, tote.id);
      setNotice(
        'Tu captura está lista. Se guarda en tu dispositivo; no se sube a la tienda.',
      );
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      captureLock.current = false;
      setCapturing(false);
    }
  }
  async function share() {
    if (!valid) return;
    const url = arLink(design, location.origin, pose);
    setShared(url);
    try {
      await navigator.clipboard.writeText(url);
      setNotice('Enlace copiado. Comparte tu mezcla con tu gente.');
    } catch {
      setNotice('Tu enlace está listo. Puedes copiarlo del campo de abajo.');
    }
  }
  const customize = designPath(design);
  const externalScene = externalARLink(storeConfig.arUrl, design.tote);
  return (
    <section class="ar-studio" aria-label="Probador de tote y pines">
      <div class="ar-preview-column">
        <div class="ar-studio-stage" ref={stage}>
          <video
            ref={video}
            hidden={!active}
            playsInline
            muted
            autoPlay
            controls={active && !cameraReady}
            onLoadedData={() => setCameraReady(true)}
            onPlaying={() => {
              setCameraReady(true);
              setError('');
            }}
            aria-label="Cámara de tu dispositivo"
          />
          <div class="ar-stage-grid" hidden={active} aria-hidden="true"></div>
          <span class="ar-mode-label">
            {active ? 'CÁMARA EN TU DISPOSITIVO' : 'VISTA DIGITAL'}
          </span>
          <TotePreview
            design={design}
            position={pose}
            svgRef={svg}
            onPointerDown={pointerDown}
            onPointerMove={pointerMove}
            onPointerUp={pointerUp}
          />
          {requesting && (
            <div class="ar-camera-loading" role="status">
              <span>Abriendo tu cámara…</span>
              <button class="choice" onClick={() => camera.stop()}>
                Cancelar apertura
              </button>
            </div>
          )}
          <span class="ar-stage-caption">
            {active
              ? 'Acomoda la tote sobre la imagen'
              : 'Una tote. Mil formas de llevarla.'}
          </span>
        </div>
        <p class="checkout-hint">
          Arrastra la tote para ubicarla, o usa los controles. La vista es
          ilustrativa y no representa el tamaño real del producto.
        </p>
        <div class="ar-camera-actions">
          {active ? (
            <>
              <button class="choice" onClick={() => camera.stop()}>
                Cerrar cámara
              </button>
              <button
                class="choice"
                onClick={() => {
                  setError('');
                  const next =
                    facing === 'environment' ? 'user' : 'environment';
                  setFacing(next);
                  void camera.start(next);
                }}
              >
                Cambiar cámara ↻
              </button>
            </>
          ) : (
            !requesting && (
              <button
                class="button"
                disabled={!camera.supported}
                onClick={start}
              >
                Probar con mi cámara ↗
              </button>
            )
          )}
          <button
            class="choice"
            disabled={capturing || requesting || (active && !cameraReady)}
            onClick={() => void capture()}
          >
            {capturing ? 'Preparando imagen…' : 'Guardar captura ↓'}
          </button>
        </div>
        <p role="alert" class="error">
          {camera.message || error}
        </p>
        {!camera.supported && (
          <p class="checkout-hint">
            Puedes explorar sin cámara. Para activarla necesitas HTTPS y un
            navegador que permita acceso a ella.
          </p>
        )}
      </div>
      <div class="ar-controls">
        <p class="eyebrow">UN POQUITO DE TI, EN CADA DETALLE</p>
        <h2>
          Prueba la vibra.
          <br />
          <em>Hazla tuya.</em>
        </h2>
        <p>
          Elige tu frase, acomódala en tu espacio y guarda una captura para tu
          próximo plan.
        </p>
        <label class="field">
          Elige el diseño
          <select
            aria-label="Elige el diseño"
            value={design.tote}
            onChange={(e) => {
              const id = e.currentTarget.value;
              update({
                tote: id,
                customText: totes.find((t) => t.id === id)?.customizable
                  ? design.customText || ''
                  : undefined,
              });
            }}
          >
            {totes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        {tote.customizable && (
          <label class="field">
            Tu frase
            <textarea
              rows={2}
              maxLength={personalizationLimits.tote}
              value={design.customText || ''}
              placeholder="Ej.: De aquí, sin apuro"
              onInput={(e) => update({ customText: e.currentTarget.value })}
            />
            <small>Hasta {personalizationLimits.tote} caracteres.</small>
          </label>
        )}
        <div
          class="ar-fabric-choices"
          role="group"
          aria-label="Tela de tu tote"
        >
          <button
            class="choice active"
            aria-pressed={true}
            onClick={() => update({ variant: 'Crudo natural' })}
          >
            <span class="fabric-swatch" aria-hidden="true"></span>
            Beige (crudo natural)
          </button>
        </div>
        {pinCount > 0 && (
          <p class="ar-pin-summary">
            ✳ Tu mezcla conserva sus {pinCount}{' '}
            {pinCount === 1 ? 'pin' : 'pines'}, frases y posiciones. Puedes
            editarlos en el personalizador.
          </p>
        )}
        <div class="ar-position-controls">
          {(
            [
              [
                'scale',
                'Tamaño',
                0.55,
                1.6,
                0.05,
                `${Math.round(pose.scale * 100)}%`,
              ],
              ['rotation', 'Giro', -45, 45, 1, `${pose.rotation}°`],
              ['x', 'Posición horizontal', 12, 88, 1, `${Math.round(pose.x)}%`],
              ['y', 'Posición vertical', 15, 85, 1, `${Math.round(pose.y)}%`],
            ] as const
          ).map(([key, label, min, max, step, value]) => (
            <label class="ar-range" key={key}>
              <span>
                {label}
                <output>{value}</output>
              </span>
              <input
                type="range"
                aria-label={label}
                min={min}
                max={max}
                step={step}
                value={pose[key]}
                onInput={(e) => adjust(key, Number(e.currentTarget.value))}
              />
            </label>
          ))}
          <button
            class="stock-retry"
            onClick={() => setPose(initialPlacement())}
          >
            Volver al encuadre inicial ↻
          </button>
        </div>
        {tote.customizable && (design.customText || design.customImageId) && (
          <div class="ar-art-controls">
            <p class="ar-control-heading">Ajusta tu frase o imagen</p>
            <p class="checkout-hint">
              Estos cambios también se conservan al compartir la vista o seguir
              armando tu tote.
            </p>
            {(
              [
                [
                  'x',
                  'Posición horizontal',
                  60,
                  210,
                  1,
                  `${Math.round(customArtPlacement(design.customArt).x)}`,
                ],
                [
                  'y',
                  'Posición vertical',
                  75,
                  205,
                  1,
                  `${Math.round(customArtPlacement(design.customArt).y)}`,
                ],
                [
                  'scale',
                  'Tamaño',
                  0.55,
                  1.45,
                  0.05,
                  `${Math.round(customArtPlacement(design.customArt).scale * 100)}%`,
                ],
                [
                  'rotation',
                  'Giro',
                  -30,
                  30,
                  1,
                  `${Math.round(customArtPlacement(design.customArt).rotation)}°`,
                ],
              ] as const
            ).map(([key, label, min, max, step, value]) => (
              <label class="ar-range" key={key}>
                <span>
                  {label}
                  <output>{value}</output>
                </span>
                <input
                  type="range"
                  aria-label={label}
                  min={min}
                  max={max}
                  step={step}
                  value={customArtPlacement(design.customArt)[key]}
                  onInput={(e) =>
                    adjustCustomArt({ [key]: Number(e.currentTarget.value) })
                  }
                />
              </label>
            ))}
            <button
              class="stock-retry"
              onClick={() => update({ customArt: undefined })}
            >
              Centrar frase o imagen ↺
            </button>
          </div>
        )}

        <p role="status" class="success">
          {notice}
        </p>
        {valid ? (
          <a class="button full" href={customize}>
            Seguir armando esta mezcla ↗
          </a>
        ) : (
          <p class="notice">
            Escribe tu frase para poder continuar con este diseño.
          </p>
        )}
        <button
          class="choice full"
          disabled={!valid}
          onClick={() => void share()}
        >
          Compartir mi vista digital ↗
        </button>
        {externalScene && (
          <a
            class="text-link product-ar-link"
            href={externalScene}
            target="_blank"
            rel="noopener noreferrer"
          >
            Abrir escena WebAR ↗
          </a>
        )}
        {shared && (
          <label class="field">
            Enlace de tu mezcla
            <input
              readOnly
              value={shared}
              onFocus={(e) => e.currentTarget.select()}
            />
            <small>
              El enlace incluye el diseño; no incluye tu cámara ni la captura.
            </small>
          </label>
        )}
        <p class="ar-privacy-note">
          La cámara y las capturas se procesan en tu dispositivo. Esta
          experiencia superpone la ilustración: todavía no reconoce ni sigue
          superficies o el diseño físico. No se realiza ningún pedido desde esta
          vista.
        </p>
      </div>
    </section>
  );
}

export type CameraFacing = 'environment' | 'user';
export type CameraState = {
  status: 'idle' | 'requesting' | 'active' | 'error';
  stream: MediaStream | null;
  message: string;
};
export function cameraError(error: unknown) {
  const name =
    error && typeof error === 'object' && 'name' in error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'No pudimos acceder a la cámara. Revisa el permiso del sitio o sigue con la vista digital.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError')
    return 'No encontramos una cámara compatible. Puedes seguir con la vista digital.';
  if (name === 'NotReadableError')
    return 'Otra aplicación podría estar usando la cámara. Ciérrala e intenta otra vez.';
  return 'No se pudo abrir la cámara. Puedes intentarlo otra vez o seguir con la vista digital.';
}
export function createCamera(
  request: (constraints: MediaStreamConstraints) => Promise<MediaStream>,
  onChange: (state: CameraState) => void,
) {
  let revision = 0,
    stream: MediaStream | null = null,
    disposed = false,
    opening = false;
  let off: (() => void)[] = [];
  const publish = (state: CameraState) => {
    if (!disposed) onChange(state);
  };
  function release() {
    off.forEach((fn) => fn());
    off = [];
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
  }
  function stop(message = '') {
    revision++;
    opening = false;
    release();
    publish({ status: 'idle', stream: null, message });
  }
  async function start(facing: CameraFacing) {
    if (disposed || opening) return;
    opening = true;
    const current = ++revision;
    release();
    publish({ status: 'requesting', stream: null, message: '' });
    try {
      const next = await request({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      if (disposed || current !== revision) {
        next.getTracks().forEach((track) => track.stop());
        return;
      }
      if (
        !next.getVideoTracks().length ||
        next.getVideoTracks().every((track) => track.readyState === 'ended')
      ) {
        next.getTracks().forEach((track) => track.stop());
        throw Error('Camera ended');
      }
      stream = next;
      for (const track of next.getVideoTracks()) {
        const ended = () =>
          stop('La cámara se desconectó. Puedes abrirla otra vez.');
        track.addEventListener('ended', ended);
        off.push(() => track.removeEventListener('ended', ended));
      }
      publish({ status: 'active', stream: next, message: '' });
    } catch (error) {
      if (!disposed && current === revision)
        publish({ status: 'error', stream: null, message: cameraError(error) });
    } finally {
      if (current === revision) opening = false;
    }
  }
  function dispose() {
    disposed = true;
    opening = false;
    revision++;
    release();
  }
  return { start, stop, dispose };
}

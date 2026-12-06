import { useEffect, useRef, useState } from 'preact/hooks';
import { createCamera, type CameraFacing, type CameraState } from './camera';
export function useCamera() {
  const [state, setState] = useState<CameraState>({
      status: 'idle',
      stream: null,
      message: '',
    }),
    [supported, setSupported] = useState(false);
  const controller = useRef<ReturnType<typeof createCamera> | null>(null);
  useEffect(() => {
    const available =
      window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;
    setSupported(available);
    if (!available) return;
    const camera = createCamera(
      (constraints) => navigator.mediaDevices.getUserMedia(constraints),
      setState,
    );
    controller.current = camera;
    const hide = () => {
      if (document.hidden)
        camera.stop(
          'Pausamos la cámara al salir de la pestaña. Ábrela cuando quieras seguir.',
        );
    };
    const leave = () => camera.stop();
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', leave);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', leave);
      camera.dispose();
      controller.current = null;
    };
  }, []);
  return {
    ...state,
    supported,
    start: (facing: CameraFacing) => controller.current?.start(facing),
    stop: () => controller.current?.stop(),
  };
}

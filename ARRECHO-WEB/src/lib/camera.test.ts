import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCamera, cameraError, type CameraState } from './camera';
function media() {
  const track = Object.assign(new EventTarget(), {
    readyState: 'live',
    stops: 0,
    stop() {
      this.stops++;
      this.readyState = 'ended';
    },
  });
  const stream = {
    getTracks: () => [track],
    getVideoTracks: () => [track],
  } as unknown as MediaStream;
  return { stream, track };
}
test('camera avoids duplicate permission requests and releases late streams after cancellation', async () => {
  let done!: (s: MediaStream) => void,
    requests = 0;
  const states: CameraState[] = [];
  const camera = createCamera(
    async () => {
      requests++;
      return await new Promise<MediaStream>((resolve) => (done = resolve));
    },
    (s) => states.push(s),
  );
  const pending = camera.start('environment');
  await camera.start('environment');
  assert.equal(requests, 1);
  assert.equal(states.at(-1)?.status, 'requesting');
  camera.stop();
  const late = media();
  done(late.stream);
  await pending;
  assert.equal(late.track.stops, 1);
  assert.equal(states.at(-1)?.status, 'idle');
  camera.dispose();
});
test('switching camera releases the previous stream and a disconnected track resets the view', async () => {
  const a = media(),
    b = media(),
    states: CameraState[] = [];
  let requests = 0;
  const camera = createCamera(
    async (constraints) => {
      assert.equal(constraints.audio, false);
      return ++requests === 1 ? a.stream : b.stream;
    },
    (s) => states.push(s),
  );
  await camera.start('environment');
  assert.equal(states.at(-1)?.stream, a.stream);
  await camera.start('user');
  assert.equal(a.track.stops, 1);
  assert.equal(states.at(-1)?.stream, b.stream);
  b.track.dispatchEvent(new Event('ended'));
  assert.equal(b.track.stops, 1);
  assert.equal(states.at(-1)?.status, 'idle');
  camera.dispose();
});
test('permission failures are recoverable and disposal prevents late state updates', async () => {
  const states: CameraState[] = [];
  const camera = createCamera(
    async () => {
      throw { name: 'NotAllowedError' };
    },
    (s) => states.push(s),
  );
  await camera.start('environment');
  assert.equal(states.at(-1)?.status, 'error');
  assert.match(states.at(-1)!.message, /permiso/);
  camera.dispose();
  const n = states.length;
  await camera.start('user');
  assert.equal(states.length, n);
  assert.match(cameraError({ name: 'NotReadableError' }), /Otra aplicación/);
  let resolve!: (s: MediaStream) => void;
  const later = createCamera(
    () => new Promise<MediaStream>((r) => (resolve = r)),
    (s) => states.push(s),
  );
  const request = later.start('user');
  const count = states.length;
  later.dispose();
  const late = media();
  resolve(late.stream);
  await request;
  assert.equal(late.track.stops, 1);
  assert.equal(states.length, count);
});

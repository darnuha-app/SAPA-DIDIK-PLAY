import React, {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import type {CalistungActiveStation} from './calistungBank';
import {buildWonderlandSceneModels, type Wonderland3DHandles} from './wonderlandModels3D';
import {WonderlandBackdrop} from './WonderlandBackdrop';

interface WonderlandScene3DProps {
  selectedStation: CalistungActiveStation | 'campur';
  hoveredStation: CalistungActiveStation | null;
  reducedMotion: boolean;
  onSelectStation: (station: CalistungActiveStation) => void;
  onTapMascot: () => void;
}

const _pointer = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      probeCanvas.getContext('webgl2') ||
      probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const WonderlandScene3D: React.FC<WonderlandScene3DProps> = ({
  selectedStation,
  hoveredStation,
  reducedMotion,
  onSelectStation,
  onTapMascot,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [pointerHoverStation, setPointerHoverStation] =
    useState<CalistungActiveStation | null>(null);

  // Refs synced to animation loop without tearing down WebGL renderer
  const callbacksRef = useRef({onSelectStation, onTapMascot});
  callbacksRef.current = {onSelectStation, onTapMascot};

  const stateRef = useRef({
    selectedStation,
    hoveredStation: hoveredStation ?? pointerHoverStation,
    reducedMotion,
    kokoJumpTimer: 0,
    orbitYawOffset: 0,
  });
  stateRef.current.selectedStation = selectedStation;
  stateRef.current.hoveredStation = hoveredStation ?? pointerHoverStation;
  stateRef.current.reducedMotion = reducedMotion;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: true,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = Math.max(240, container.clientWidth);
    const initH = Math.max(180, container.clientHeight);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'pan-y';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdbeafe);
    scene.fog = new THREE.FogExp2(0xdbeafe, 0.018);

    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 80);
    camera.position.set(0, 6.2, 12.2);
    camera.lookAt(0, 1.35, -0.8);

    // Mandatory studio environment map for crisp PBR highlights
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Balanced warm/cool outdoor studio rig
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x86efac, 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfffbeb, 1.65);
    sunLight.position.set(6, 11, 8);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 1;
      sunLight.shadow.camera.far = 32;
      sunLight.shadow.camera.left = -9;
      sunLight.shadow.camera.right = 9;
      sunLight.shadow.camera.top = 9;
      sunLight.shadow.camera.bottom = -9;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.02;
    }
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.65);
    rimLight.position.set(-7, 5, -6);
    scene.add(rimLight);

    const handles: Wonderland3DHandles = buildWonderlandSceneModels(scene);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ResizeObserver for seamless desktop, tablet & phone-landscape reflow
    const handleResize = () => {
      const w = Math.max(200, container.clientWidth);
      const h = Math.max(140, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // Interactive Pointer Drag Orbit + Raycast Click/Hover
    let dragActive = false;
    let dragStartX = 0;
    let dragMovedPx = 0;
    let lastHoverCheck = 0;

    const updatePointerNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      dragActive = true;
      dragStartX = e.clientX;
      dragMovedPx = 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (dragActive) {
        const dx = e.clientX - dragStartX;
        dragStartX = e.clientX;
        dragMovedPx += Math.abs(dx);
        stateRef.current.orbitYawOffset = THREE.MathUtils.clamp(
          stateRef.current.orbitYawOffset + dx * 0.0045,
          -0.45,
          0.45,
        );
        return;
      }

      const now = performance.now();
      if (now - lastHoverCheck < 55) return;
      lastHoverCheck = now;

      updatePointerNdc(e.clientX, e.clientY);
      _raycaster.setFromCamera(_pointer, camera);
      const hits = _raycaster.intersectObjects(handles.interactiveHitMeshes, false);
      if (hits.length > 0) {
        const ud = hits[0].object.userData as {
          interactType?: string;
          stationId?: CalistungActiveStation;
        };
        renderer.domElement.style.cursor = 'pointer';
        if (ud.interactType === 'station' && ud.stationId) {
          setPointerHoverStation(ud.stationId);
          return;
        }
      } else {
        renderer.domElement.style.cursor = 'grab';
      }
      setPointerHoverStation(null);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragActive) return;
      dragActive = false;
      if (dragMovedPx > 9) return;

      updatePointerNdc(e.clientX, e.clientY);
      _raycaster.setFromCamera(_pointer, camera);
      const hits = _raycaster.intersectObjects(handles.interactiveHitMeshes, false);
      if (hits.length > 0) {
        const ud = hits[0].object.userData as {
          interactType?: string;
          stationId?: CalistungActiveStation;
        };
        if (ud.interactType === 'station' && ud.stationId) {
          callbacksRef.current.onSelectStation(ud.stationId);
        } else if (ud.interactType === 'mascot') {
          stateRef.current.kokoJumpTimer = 0.85;
          callbacksRef.current.onTapMascot();
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // Animation loop with Software WebGL afterDraw pacing
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync =
        typeof gl.fenceSync === 'function'
          ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
          : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;
      const {hoveredStation: hSt, selectedStation: sSt, reducedMotion: rm} =
        stateRef.current;

      if (!rm) {
        handles.windmillBlades.rotation.z -= dt * 1.15;

        // Guide Bee orbiting TULIS pencil with flapping wings
        const beeAngle = t * 1.45;
        handles.beeGroup.position.x = Math.cos(beeAngle) * 1.35;
        handles.beeGroup.position.z = Math.sin(beeAngle) * 1.05;
        handles.beeGroup.position.y = 2.65 + Math.sin(t * 3.5) * 0.2;
        handles.beeGroup.rotation.y = -beeAngle;
        handles.beeWings.forEach((wing, i) => {
          wing.rotation.z = (i === 0 ? -1 : 1) * (0.25 + Math.sin(t * 28) * 0.45);
        });

        // Floating clouds & balloons
        handles.clouds.forEach((c, idx) => {
          c.position.y += Math.sin(t * 0.7 + idx) * dt * 0.08;
        });
        handles.balloons.forEach((b, idx) => {
          b.position.y += Math.sin(t * 1.8 + idx * 1.7) * dt * 0.14;
        });

        // Koko lion mascot idle wave + celebratory jump when tapped
        handles.kokoRightArm.rotation.z = Math.sin(t * 3.2) * 0.28;
        if (stateRef.current.kokoJumpTimer > 0) {
          stateRef.current.kokoJumpTimer = Math.max(
            0,
            stateRef.current.kokoJumpTimer - dt,
          );
          const jp = stateRef.current.kokoJumpTimer / 0.85;
          handles.kokoMascot.position.y = 0.26 + Math.sin(jp * Math.PI) * 0.75;
        } else {
          handles.kokoMascot.position.y = 0.26 + Math.abs(Math.sin(t * 2.1)) * 0.06;
        }
      }

      // Smooth highlight pop on hovered / selected station landmark
      (['baca', 'tulis', 'hitung'] as const).forEach((stId) => {
        const grp = handles.stationGroups[stId];
        const targetScale =
          hSt === stId || sSt === stId ? 1.1 : 1.0;
        const nextScale = THREE.MathUtils.damp(grp.scale.x, targetScale, 8, dt);
        grp.scale.setScalar(nextScale);
      });

      // Gentle damped camera focus + user orbit offset
      const focusTargetX =
        hSt === 'baca' ? -1.4 : hSt === 'hitung' ? 1.4 : 0;
      const targetCamX = focusTargetX + Math.sin(stateRef.current.orbitYawOffset) * 5.2;
      const targetCamZ = 12.2 - Math.abs(stateRef.current.orbitYawOffset) * 1.1;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 4.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 4.5, dt);
      camera.lookAt(focusTargetX * 0.45, 1.45, -0.8);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material?.dispose();
          }
        }
      });
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFailed) {
    return <WonderlandBackdrop reducedMotion={reducedMotion} />;
  }

  return (
    <div
      ref={mountRef}
      data-testid="calistung-3d-viewport"
      className="absolute inset-0 overflow-hidden"
      aria-label="Dunia 3D Taman Pintar Calistung — ketuk wahana Baca, Tulis, Hitung, atau maskot Koko"
    />
  );
};

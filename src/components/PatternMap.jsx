import { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const PALETTE = {
  REVISIT: { main: '#d6ab62', glow: '#f0cf8b', ring: '#c99b4f' },
  CHECK: { main: '#6f9ec2', glow: '#a1c8e6', ring: '#5c8fb6' },
  EXTEND: { main: '#4eb87d', glow: '#89e0af', ring: '#3ea36b' }
};

function Satellite({ pattern, total, orbitRadius, angleOffset, tiltX, tiltZ, speed, isHovered, onHover, reducedMotion }) {
  const orbitRef = useRef(null);
  const sphereRef = useRef(null);
  const colors = PALETTE[pattern.type] || PALETTE.EXTEND;
  const share = Math.max(0.08, Math.min(1, (pattern.count || 0) / Math.max(1, total)));
  const radius = 0.11 + 0.14 * Math.sqrt(share);

  useFrame((state, delta) => {
    if (!reducedMotion && orbitRef.current) {
      orbitRef.current.rotation.y += delta * speed;
    }
    if (sphereRef.current) {
      const targetScale = isHovered ? 1.28 : 1;
      sphereRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.14);
    }
  });

  const x = Math.cos(angleOffset) * orbitRadius;
  const z = Math.sin(angleOffset) * orbitRadius;

  return (
    <group rotation={[tiltX, 0, tiltZ]}>
      {/* Delicate orbital track */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[orbitRadius, 0.0045, 8, 96]} />
        <meshBasicMaterial color={colors.ring} transparent opacity={isHovered ? 0.55 : 0.24} />
      </mesh>

      {/* Moving satellite group */}
      <group ref={orbitRef}>
        {/* Connector beam from core to satellite */}
        <mesh
          position={[x / 2, 0, z / 2]}
          rotation={[0, -Math.atan2(z, x), Math.PI / 2]}
        >
          <cylinderGeometry args={[0.004, 0.004, orbitRadius, 8]} />
          <meshBasicMaterial color={colors.glow} transparent opacity={isHovered ? 0.6 : 0.22} />
        </mesh>

        {/* Satellite node */}
        <group
          ref={sphereRef}
          position={[x, 0, z]}
          onPointerOver={e => {
            e.stopPropagation();
            onHover(pattern.label);
          }}
          onPointerOut={() => onHover(null)}
        >
          <mesh>
            <sphereGeometry args={[radius, 32, 32]} />
            <meshPhysicalMaterial
              color={colors.main}
              emissive={colors.main}
              emissiveIntensity={isHovered ? 0.65 : 0.28}
              roughness={0.22}
              metalness={0.18}
              clearcoat={0.9}
              clearcoatRoughness={0.15}
            />
          </mesh>
          {/* Soft atmospheric halo ring */}
          <mesh rotation={[Math.PI / 3, 0.4, 0]}>
            <torusGeometry args={[radius * 1.48, 0.007, 8, 48]} />
            <meshBasicMaterial color={colors.glow} transparent opacity={isHovered ? 0.85 : 0.4} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function SignalOrbital({ reducedMotion, patterns, total, hovered, setHovered, pointer }) {
  const rootGroup = useRef(null);
  const coreMesh = useRef(null);
  const wireMesh = useRef(null);

  const orbits = useMemo(() => {
    const configs = [
      { orbitRadius: 0.92, angleOffset: 0.4, tiltX: 0.36, tiltZ: 0.22, speed: 0.28 },
      { orbitRadius: 1.18, angleOffset: 2.5, tiltX: -0.44, tiltZ: 0.38, speed: -0.2 },
      { orbitRadius: 1.38, angleOffset: 4.3, tiltX: 0.18, tiltZ: -0.35, speed: 0.15 }
    ];
    return patterns.slice(0, 3).map((pattern, idx) => ({
      pattern,
      ...configs[idx % configs.length]
    }));
  }, [patterns]);

  useFrame((state, delta) => {
    if (rootGroup.current) {
      const targetX = pointer.current.y * 0.26;
      const targetY = pointer.current.x * 0.35;
      rootGroup.current.rotation.x = THREE.MathUtils.lerp(rootGroup.current.rotation.x, targetX, 0.06);
      rootGroup.current.rotation.y = THREE.MathUtils.lerp(rootGroup.current.rotation.y, targetY, 0.06);
    }
    if (!reducedMotion) {
      if (coreMesh.current) {
        const pulse = 1 + Math.sin(state.clock.elapsedTime * 1.8) * 0.045;
        coreMesh.current.scale.set(pulse, pulse, pulse);
        coreMesh.current.rotation.y += delta * 0.22;
      }
      if (wireMesh.current) {
        wireMesh.current.rotation.y -= delta * 0.14;
        wireMesh.current.rotation.x += delta * 0.07;
      }
    }
  });

  return (
    <group ref={rootGroup}>
      {/* Central precision diagnostic core */}
      <mesh ref={coreMesh}>
        <icosahedronGeometry args={[0.31, 1]} />
        <meshPhysicalMaterial
          color="#3b8d63"
          emissive="#2b7550"
          emissiveIntensity={0.45}
          roughness={0.18}
          metalness={0.35}
          clearcoat={1}
          clearcoatRoughness={0.1}
        />
      </mesh>

      {/* Outer geodesic wireframe cage */}
      <mesh ref={wireMesh}>
        <icosahedronGeometry args={[0.47, 1]} />
        <meshBasicMaterial color="#83d6a6" wireframe transparent opacity={0.32} />
      </mesh>

      {/* Subtle equatorial gyro ring */}
      <mesh rotation={[Math.PI / 2, 0.25, 0]}>
        <torusGeometry args={[0.64, 0.008, 10, 96]} />
        <meshBasicMaterial color="#5cbf87" transparent opacity={0.38} />
      </mesh>

      {/* Data-linked orbiting pattern satellites */}
      {orbits.map(({ pattern, ...cfg }) => (
        <Satellite
          key={pattern.label}
          pattern={pattern}
          total={total}
          {...cfg}
          isHovered={hovered === pattern.label}
          onHover={setHovered}
          reducedMotion={reducedMotion}
        />
      ))}
    </group>
  );
}

export default function PatternMap({ reducedMotion, patterns, total }) {
  const items = patterns.slice(0, 3);
  const [hovered, setHovered] = useState(null);
  const pointer = useRef({ x: 0, y: 0 });

  const handleMove = e => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointer.current = {
      x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
      y: ((e.clientY - rect.top) / rect.height) * 2 - 1
    };
  };

  const handleLeave = () => {
    pointer.current = { x: 0, y: 0 };
    setHovered(null);
  };

  const activePattern = items.find(p => p.label === hovered);

  return (
    <div
      className="map-visual"
      role="img"
      aria-label={`Interactive 3D orbital map of ${items.length} answer patterns.`}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
    >
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0.45, 3.65], fov: 36 }}
        gl={{ alpha: true, antialias: true }}
        frameloop={reducedMotion ? 'demand' : 'always'}
      >
        <ambientLight intensity={0.85} />
        <directionalLight position={[4, 5, 5]} intensity={1.8} color="#f5faf6" />
        <pointLight position={[-3, -2, 3]} intensity={1.2} color="#5cbf87" />
        <pointLight position={[3, 2, -2]} intensity={0.8} color="#d6ab62" />
        <SignalOrbital
          reducedMotion={reducedMotion}
          patterns={items}
          total={total}
          hovered={hovered}
          setHovered={setHovered}
          pointer={pointer}
        />
      </Canvas>

      {/* Clean non-overlapping status chips */}
      <div className="map-chips">
        {items.map(pattern => (
          <span
            key={pattern.label}
            className={`map-chip map-chip--${pattern.type.toLowerCase()} ${hovered === pattern.label ? 'active' : ''}`}
          >
            <span className="map-chip-dot" />
            {pattern.count}
          </span>
        ))}
      </div>

      {activePattern && (
        <div className="map-hover-tip">
          <strong>{activePattern.count} students</strong> · {activePattern.label}
        </div>
      )}
    </div>
  );
}

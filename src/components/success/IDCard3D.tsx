'use client';

import { useRef, Suspense, useState } from 'react';
import { Canvas, useFrame, ThreeEvent } from '@react-three/fiber';
import { Text, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

interface IDCard3DProps {
  userName: string;
  memberId: string;
  registrationType: 'normal' | 'faithbox' | 'kids';
  churchName?: string;
  phoneNumber?: string;
}

// Get colors based on registration type
function getTypeColors(registrationType: string) {
  switch (registrationType) {
    case 'faithbox':
      return { primary: '#10B981', secondary: '#059669' };
    case 'kids':
      return { primary: '#8B5CF6', secondary: '#7C3AED' };
    default:
      return { primary: '#B71C1C', secondary: '#e64a19' };
  }
}

function IDCard({ userName, memberId, registrationType, churchName }: IDCard3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const colors = getTypeColors(registrationType);
  const [isDragging, setIsDragging] = useState(false);
  const [rotationVelocity, setRotationVelocity] = useState({ x: 0, y: 0 });
  const lastPointer = useRef({ x: 0, y: 0 });
  
  // Animation with drag interaction
  useFrame((state) => {
    if (groupRef.current) {
      if (!isDragging) {
        // Gentle idle swing when not dragging
        const idleY = Math.sin(state.clock.elapsedTime * 0.5) * 0.08;
        const idleZ = Math.sin(state.clock.elapsedTime * 0.3) * 0.03;
        
        // Apply velocity decay and add idle motion
        groupRef.current.rotation.y += rotationVelocity.y;
        groupRef.current.rotation.x += rotationVelocity.x;
        
        // Decay velocity
        setRotationVelocity(prev => ({
          x: prev.x * 0.95,
          y: prev.y * 0.95
        }));
        
        // Blend back to idle position
        groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, idleY, 0.02);
        groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, 0, 0.02);
        groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, idleZ, 0.02);
      }
      
      // Gentle floating
      groupRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.8) * 0.05;
    }
  });

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setIsDragging(true);
    lastPointer.current = { x: e.clientX, y: e.clientY };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (isDragging && groupRef.current) {
      const deltaX = (e.clientX - lastPointer.current.x) * 0.01;
      const deltaY = (e.clientY - lastPointer.current.y) * 0.01;
      
      groupRef.current.rotation.y += deltaX;
      groupRef.current.rotation.x += deltaY;
      
      // Clamp rotation
      groupRef.current.rotation.x = THREE.MathUtils.clamp(groupRef.current.rotation.x, -0.5, 0.5);
      
      setRotationVelocity({ x: deltaY * 0.5, y: deltaX * 0.5 });
      lastPointer.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handlePointerUp = (e: ThreeEvent<PointerEvent>) => {
    setIsDragging(false);
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
  };

  return (
    <group 
      ref={groupRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => setIsDragging(false)}
    >
      {/* Lanyard string */}
      <mesh position={[0, 3.2, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 2.2, 8]} />
        <meshStandardMaterial color={colors.primary} />
      </mesh>
      
      {/* Lanyard clip */}
      <mesh position={[0, 2.15, 0]}>
        <boxGeometry args={[0.25, 0.12, 0.06]} />
        <meshStandardMaterial color="#888888" metalness={0.9} roughness={0.1} />
      </mesh>
      
      {/* Card body - outer border */}
      <RoundedBox args={[3, 4.2, 0.1]} radius={0.15} position={[0, 0, 0]} smoothness={4}>
        <meshPhysicalMaterial 
          color={colors.primary}
          clearcoat={1}
          clearcoatRoughness={0.1}
          roughness={0.2}
          metalness={0.1}
        />
      </RoundedBox>
      
      {/* Card front face (white area) */}
      <RoundedBox args={[2.7, 3.9, 0.02]} radius={0.1} position={[0, 0, 0.06]} smoothness={4}>
        <meshStandardMaterial color="#fafafa" />
      </RoundedBox>
      
      {/* YESCA Header */}
      <Text
        position={[0, 1.4, 0.1]}
        fontSize={0.4}
        color={colors.primary}
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.1}
      >
        YESCA
      </Text>
      
      {/* Youth Camp 2026 */}
      <Text
        position={[0, 1.0, 0.1]}
        fontSize={0.14}
        color="#888888"
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.05}
      >
        YOUTH CAMP 2026
      </Text>
      
      {/* Registration Type Badge Background */}
      <RoundedBox args={[1.4, 0.38, 0.02]} radius={0.08} position={[0, 0.5, 0.08]} smoothness={4}>
        <meshStandardMaterial color={colors.primary} />
      </RoundedBox>
      
      {/* Registration Type Badge Text */}
      <Text
        position={[0, 0.5, 0.12]}
        fontSize={0.16}
        color="#ffffff"
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.08}
      >
        {registrationType.toUpperCase()}
      </Text>
      
      {/* User Name */}
      <Text
        position={[0, -0.1, 0.1]}
        fontSize={0.26}
        color="#222222"
        anchorX="center"
        anchorY="middle"
        maxWidth={2.5}
      >
        {userName}
      </Text>
      
      {/* Church Name */}
      {churchName && (
        <Text
          position={[0, -0.5, 0.1]}
          fontSize={0.13}
          color="#666666"
          anchorX="center"
          anchorY="middle"
          maxWidth={2.5}
        >
          {churchName}
        </Text>
      )}
      
      {/* Member ID */}
      <Text
        position={[0, -1.0, 0.1]}
        fontSize={0.24}
        color={colors.primary}
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.02}
      >
        {memberId}
      </Text>
      
      {/* Decorative Line */}
      <mesh position={[0, -1.4, 0.08]}>
        <boxGeometry args={[2.2, 0.015, 0.01]} />
        <meshStandardMaterial color={colors.primary} opacity={0.5} transparent />
      </mesh>
      
      {/* Bottom Text */}
      <Text
        position={[0, -1.65, 0.1]}
        fontSize={0.1}
        color="#aaaaaa"
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.02}
      >
        Empowering Youth in Christ
      </Text>
    </group>
  );
}

function Scene(props: IDCard3DProps) {
  return (
    <>
      <ambientLight intensity={2} />
      <directionalLight position={[5, 5, 5]} intensity={1.2} />
      <directionalLight position={[-5, 3, 5]} intensity={0.8} />
      <pointLight position={[0, 0, 8]} intensity={0.5} />
      <IDCard {...props} />
    </>
  );
}

export default function IDCard3D(props: IDCard3DProps) {
  return (
    <div className="w-full h-[350px] md:h-[420px] relative cursor-grab active:cursor-grabbing">
      <Canvas 
        camera={{ position: [0, 0, 7], fov: 50 }}
        gl={{ alpha: true, antialias: true }}
        style={{ background: 'transparent' }}
      >
        <Suspense fallback={null}>
          <Scene {...props} />
        </Suspense>
      </Canvas>
    </div>
  );
}

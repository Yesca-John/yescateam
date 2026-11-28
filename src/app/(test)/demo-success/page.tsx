// Demo Success Page - Interactive 3D ID Card
// This page demonstrates the new success page UI with interactive 3D ID card

'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { CheckCircle2, Share2, Instagram, MessageCircle, Copy, Sparkles, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

// Dynamically import the 3D component to avoid SSR issues
const IDCard3D = dynamic(() => import('@/components/success/IDCard3D'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[500px] md:h-[600px] flex items-center justify-center">
      <div className="text-center">
        <div className="w-16 h-16 border-4 border-[#FFD54F] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-white/80">Loading your ID Card...</p>
      </div>
    </div>
  ),
});

// Dummy data for demo
const demoData = {
  userName: 'John David Kumar',
  memberId: 'YESCA0042',
  registrationId: 'REG-YC26-00042',
  registrationType: 'faithbox' as const,
  churchName: 'Grace Assembly Church',
  phoneNumber: '+91 98765 43210',
  transactionId: 'TXN123456789',
  amount: 500,
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rot: number;
  rotSpeed: number;
  drag: number;
  gravity: number;
  life: number;
  decay: number;
}

/**
 * ConfettiCanvas - Enhanced confetti celebration
 */
function ConfettiCanvas({ trigger, durationMs = 5000 }: { trigger: boolean; durationMs?: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const runningRef = useRef(false);
  const startRef = useRef<number | null>(null);

  useEffect(() => {
    if (!trigger) return;
    const canvas = document.createElement('canvas');
    canvasRef.current = canvas;
    canvas.style.position = 'fixed';
    canvas.style.left = '0';
    canvas.style.top = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '9999';
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d')!;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const rand = (min: number, max: number) => Math.random() * (max - min) + min;
    const colors = ['#FFD54F', '#FFB300', '#FFFFFF', '#FF8A00', '#10B981', '#8B5CF6', '#B71C1C'];

    const createBurst = (x: number, y: number, count = 35) => {
      for (let i = 0; i < count; i++) {
        const angle = rand(0, Math.PI * 2);
        const speed = rand(3, 12);
        particlesRef.current.push({
          x,
          y,
          vx: Math.cos(angle) * speed + rand(-2, 2),
          vy: Math.sin(angle) * speed * 0.7 + rand(-3, 3),
          size: rand(6, 14),
          color: colors[Math.floor(rand(0, colors.length))],
          rot: rand(0, Math.PI * 2),
          rotSpeed: rand(-0.25, 0.25),
          drag: rand(0.992, 0.998),
          gravity: 0.15 + Math.random() * 0.1,
          life: 1,
          decay: rand(0.006, 0.012),
        });
      }
    };

    const width = window.innerWidth;
    const height = window.innerHeight;
    
    // Multiple bursts for celebration effect
    createBurst(width * 0.5, height * 0.15, 40);
    setTimeout(() => createBurst(width * 0.3, height * 0.1, 30), 150);
    setTimeout(() => createBurst(width * 0.7, height * 0.12, 30), 300);
    setTimeout(() => createBurst(width * 0.2, height * 0.2, 25), 500);
    setTimeout(() => createBurst(width * 0.8, height * 0.18, 25), 700);
    setTimeout(() => createBurst(width * 0.5, height * 0.05, 35), 900);

    runningRef.current = true;
    startRef.current = performance.now();

    const draw = (now: number) => {
      if (!runningRef.current) return;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      const particles = particlesRef.current;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vx *= p.drag;
        p.vy *= p.drag;
        p.vy += p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.rotSpeed;
        p.life -= p.decay;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        
        if ((i + 3) % 4 === 0) {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.4, 0, Math.PI * 2);
          ctx.fill();
        } else if ((i + 2) % 3 === 0) {
          ctx.fillRect(-p.size * 0.7, -p.size * 0.35, p.size * 1.4, p.size * 0.7);
        } else {
          ctx.fillRect(-p.size * 0.35, -p.size * 0.7, p.size * 0.7, p.size * 1.4);
        }
        ctx.restore();

        if (p.y > window.innerHeight + 50 || p.x < -50 || p.x > window.innerWidth + 50 || p.life <= 0) {
          particles.splice(i, 1);
        }
      }

      if (startRef.current && now - startRef.current > durationMs && particles.length === 0) {
        runningRef.current = false;
        cancelAnimationFrame(rafRef.current ?? 0);
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
        window.removeEventListener('resize', resize);
        return;
      }

      rafRef.current = requestAnimationFrame(draw);
    };

    rafRef.current = requestAnimationFrame(draw);

    return () => {
      runningRef.current = false;
      cancelAnimationFrame(rafRef.current ?? 0);
      window.removeEventListener('resize', resize);
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    };
  }, [trigger, durationMs]);

  return null;
}

// Share functionality
function ShareButtons({ data }: { data: typeof demoData }) {
  const [copied, setCopied] = useState(false);

  const shareText = `🎉 I just registered for YESCA Youth Camp 2026!\n\n✨ Member ID: ${data.memberId}\n⛪ ${data.churchName}\n\nJoin me at the camp! Register now at yescateam.com/register`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleWhatsAppShare = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    window.open(url, '_blank');
  };

  const handleInstagramShare = () => {
    // Instagram doesn't support direct sharing via URL, but we can copy the text
    handleCopyLink();
    alert('Text copied! Open Instagram and paste in your story or post.');
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'YESCA Youth Camp 2026 Registration',
          text: shareText,
          url: window.location.origin + '/register',
        });
      } catch (err) {
        console.error('Share failed:', err);
      }
    } else {
      handleCopyLink();
    }
  };

  return (
    <div className="flex flex-wrap justify-center gap-3">
      <Button
        onClick={handleWhatsAppShare}
        className="bg-[#25D366] hover:bg-[#128C7E] text-white gap-2"
      >
        <MessageCircle className="w-4 h-4" />
        WhatsApp
      </Button>
      
      <Button
        onClick={handleInstagramShare}
        className="bg-gradient-to-r from-[#833AB4] via-[#FD1D1D] to-[#F77737] hover:opacity-90 text-white gap-2"
      >
        <Instagram className="w-4 h-4" />
        Instagram
      </Button>
      
      <Button
        onClick={handleCopyLink}
        variant="outline"
        className="border-white/30 text-white hover:bg-white/10 gap-2"
      >
        {copied ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
        {copied ? 'Copied!' : 'Copy'}
      </Button>
      
      <Button
        onClick={handleNativeShare}
        variant="outline"
        className="border-white/30 text-white hover:bg-white/10 gap-2"
      >
        <Share2 className="w-4 h-4" />
        Share
      </Button>
    </div>
  );
}

export default function DemoSuccessPage() {
  const [showConfetti, setShowConfetti] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Trigger confetti after a short delay
    const timer = setTimeout(() => setShowConfetti(true), 300);
    return () => clearTimeout(timer);
  }, []);

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center" 
           style={{ background: 'linear-gradient(135deg, #0f0f23 0%, #1a1a2e 50%, #16213e 100%)' }}>
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#FFD54F]" />
      </div>
    );
  }

  return (
    <div 
      className="min-h-screen overflow-hidden relative"
      style={{ 
        background: 'linear-gradient(135deg, #0f0f23 0%, #1a1a2e 50%, #16213e 100%)'
      }}
    >
      {showConfetti && <ConfettiCanvas trigger={showConfetti} durationMs={5000} />}
      
      {/* Background Decorations */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-[#B71C1C]/20 rounded-full blur-[100px]" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-[#e64a19]/15 rounded-full blur-[80px]" />
        <div className="absolute top-1/3 right-1/3 w-64 h-64 bg-[#FFD54F]/10 rounded-full blur-[60px]" />
      </div>

      <div className="relative z-10 container mx-auto px-4 py-8">
        {/* Success Header */}
        <div className="text-center mb-4">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#10B981]/20 to-[#059669]/20 rounded-full border border-[#10B981]/30 mb-4">
            <Sparkles className="w-4 h-4 text-[#10B981]" />
            <span className="text-[#10B981] text-sm font-medium">Registration Successful!</span>
          </div>
          
          <h1 className="text-3xl md:text-5xl font-bold text-white mb-2">
            Welcome to <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FFD54F] to-[#FF8A00]">YC2026</span>
          </h1>
          <p className="text-white/70 text-lg">
            స్వాగతం! మీ నమోదు విజయవంతమైంది
          </p>
        </div>

        {/* Interactive 3D ID Card */}
        <div className="relative mb-8">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#B71C1C]/5 to-transparent pointer-events-none" />
          <IDCard3D 
            userName={demoData.userName}
            memberId={demoData.memberId}
            registrationType={demoData.registrationType}
            churchName={demoData.churchName}
          />
          <p className="text-center text-white/50 text-sm mt-2">
            ☝️ Drag your ID card to interact!
          </p>
        </div>

        {/* Registration Details Card */}
        <div className="max-w-lg mx-auto mb-8">
          <div 
            className="rounded-2xl p-6 backdrop-blur-xl"
            style={{ 
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)'
            }}
          >
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div>
                <p className="text-white/50 text-xs uppercase tracking-wider mb-1">Member ID</p>
                <p className="text-[#FFD54F] text-xl font-bold font-mono">{demoData.memberId}</p>
              </div>
              <div>
                <p className="text-white/50 text-xs uppercase tracking-wider mb-1">Registration</p>
                <p className="text-white text-sm font-mono">{demoData.registrationId}</p>
              </div>
              <div>
                <p className="text-white/50 text-xs uppercase tracking-wider mb-1">Type</p>
                <span className="inline-flex px-3 py-1 rounded-full text-xs font-semibold bg-[#10B981]/20 text-[#10B981] capitalize">
                  {demoData.registrationType}
                </span>
              </div>
              <div>
                <p className="text-white/50 text-xs uppercase tracking-wider mb-1">Amount Paid</p>
                <p className="text-white text-lg font-bold">₹{demoData.amount}</p>
              </div>
            </div>

            <div className="border-t border-white/10 pt-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#B71C1C] to-[#e64a19] flex items-center justify-center text-white font-bold">
                  {demoData.userName.charAt(0)}
                </div>
                <div>
                  <p className="text-white font-semibold">{demoData.userName}</p>
                  <p className="text-white/50 text-sm">{demoData.phoneNumber}</p>
                </div>
              </div>
              <p className="text-white/70 text-sm">
                <span className="text-white/40">Church:</span> {demoData.churchName}
              </p>
            </div>
          </div>
        </div>

        {/* Share Section */}
        <div className="max-w-lg mx-auto mb-8">
          <div 
            className="rounded-2xl p-6 backdrop-blur-xl text-center"
            style={{ 
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.08)'
            }}
          >
            <h3 className="text-white font-semibold mb-2">Share Your Registration</h3>
            <p className="text-white/50 text-sm mb-4">
              Let your friends know you&apos;re attending YC2026!
            </p>
            <ShareButtons data={demoData} />
          </div>
        </div>

        {/* Next Steps */}
        <div className="max-w-lg mx-auto mb-8">
          <div 
            className="rounded-2xl p-6 backdrop-blur-xl"
            style={{ 
              background: 'rgba(255, 255, 255, 0.03)',
              border: '1px solid rgba(255, 255, 255, 0.08)'
            }}
          >
            <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
              <ArrowRight className="w-4 h-4 text-[#FFD54F]" />
              Next Steps
            </h3>
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-[#FFD54F]/20 flex items-center justify-center text-[#FFD54F] text-xs font-bold shrink-0 mt-0.5">
                  1
                </div>
                <div>
                  <p className="text-white font-medium">Save Your Details</p>
                  <p className="text-white/50 text-sm">Screenshot or save your Member ID for check-in</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-[#FFD54F]/20 flex items-center justify-center text-[#FFD54F] text-xs font-bold shrink-0 mt-0.5">
                  2
                </div>
                <div>
                  <p className="text-white font-medium">Collect Your ID Card</p>
                  <p className="text-white/50 text-sm">Visit the front desk at the camp venue</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-[#FFD54F]/20 flex items-center justify-center text-[#FFD54F] text-xs font-bold shrink-0 mt-0.5">
                  3
                </div>
                <div>
                  <p className="text-white font-medium">Join the Community</p>
                  <p className="text-white/50 text-sm">Follow @yescateam on Instagram for updates</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="max-w-lg mx-auto flex flex-col sm:flex-row gap-3">
          <Link href="/profile" className="flex-1">
            <Button className="w-full bg-gradient-to-r from-[#B71C1C] to-[#e64a19] hover:opacity-90 text-white h-12">
              Go to Profile
            </Button>
          </Link>
          <Link href="/" className="flex-1">
            <Button 
              variant="outline" 
              className="w-full border-white/20 text-white hover:bg-white/10 h-12"
            >
              Return Home
            </Button>
          </Link>
        </div>

        {/* Footer Note */}
        <p className="text-center text-white/30 text-xs mt-8">
          This is a demo page. Actual registration details will vary.
        </p>
      </div>
    </div>
  );
}

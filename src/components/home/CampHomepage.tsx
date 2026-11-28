import Hero from '@/components/home/Hero';
import { About } from '@/components/ui/skiper30';
import YC26bgu from '@/components/home/unicorn/YC26bgu';
import CampCountdown from '@/components/home/CampCountdown';
import RegistrationSection from '@/components/home/RegistrationSection';
import CampDetails from '@/components/home/CampDetails';
import Footer from '@/components/home/Footer';
import { yc27CheckoutOpen } from '@/lib/registration/yc27-access';

export function CampHomepage() {
  return (
    <>
      <YC26bgu />
      <Hero />
      <About />
      <CampCountdown />
      <RegistrationSection checkoutOpen={yc27CheckoutOpen()} />
      <CampDetails />
      <Footer />
    </>
  );
}

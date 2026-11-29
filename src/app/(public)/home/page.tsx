import { permanentRedirect } from 'next/navigation';

// The camp homepage now lives at the site root.
export default function LegacyHomeRedirect() {
  permanentRedirect('/');
}

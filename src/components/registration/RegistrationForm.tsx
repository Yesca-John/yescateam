'use client';

import { useEffect, useRef, useState } from 'react';
import { auth } from '@/lib/firebase/config';
import { OTPVerificationModal } from '@/components/auth/OTPVerificationModal';
import { YC27RegistrationFlow } from './YC27RegistrationFlow';
import type { YC27RegistrationType } from '@/lib/camps/yc27';
import type {
  YC27Identity,
  YC27MemberProfile,
  YC27Submission,
} from '@/lib/registration/yc27';

interface PendingVerification {
  identity: YC27Identity;
  resolve: (profiles: YC27MemberProfile[]) => void;
  reject: (error: Error) => void;
}

export function RegistrationForm({
  registrationType,
  checkoutOpen = false,
}: {
  registrationType: YC27RegistrationType;
  checkoutOpen?: boolean;
}) {
  const pending = useRef<PendingVerification | null>(null);
  const [phone, setPhone] = useState<string | null>(null);

  useEffect(
    () => () => {
      pending.current?.reject(new Error('Phone verification was cancelled.'));
      pending.current = null;
    },
    [],
  );

  function verifyIdentity(
    identity: YC27Identity,
  ): Promise<YC27MemberProfile[]> {
    return new Promise((resolve, reject) => {
      pending.current?.reject(new Error('Phone verification was restarted.'));
      pending.current = { identity, resolve, reject };
      setPhone(`+91${identity.phone_number}`);
    });
  }

  async function verified() {
    const request = pending.current;
    if (!request) return;
    setPhone(null);
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('Please verify your phone again.');
      const token = await user.getIdToken();
      const response = await fetch('/api/camps/YC27/profiles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ full_name: request.identity.full_name }),
        cache: 'no-store',
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(
          result.error ||
            'Your saved details could not be loaded. Please try again.',
        );
      if (
        result.phone_number !== request.identity.phone_number ||
        !Array.isArray(result.profiles)
      )
        throw new Error('Please verify the entered phone number again.');
      if (pending.current === request) request.resolve(result.profiles);
    } catch (error) {
      if (pending.current === request)
        request.reject(
          error instanceof Error
            ? error
            : new Error(
                'Your saved details could not be loaded. Please try again.',
              ),
        );
    } finally {
      if (pending.current === request) pending.current = null;
    }
  }

  function cancelVerification() {
    setPhone(null);
    pending.current?.reject(
      new Error('Phone verification was cancelled. You can try again.'),
    );
    pending.current = null;
  }

  async function submitRegistration(submission: YC27Submission) {
    const user = auth.currentUser;
    if (!user) throw new Error('Please verify your phone again before paying.');
    const response = await fetch('/api/camps/YC27/registrations', {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${await user.getIdToken()}`,
      },
      body: JSON.stringify(submission),
    });
    const result = await response.json();
    if (!response.ok)
      throw new Error(
        result.error || 'Your details could not be saved. Please try again.',
      );
    // Persist the draft before leaving the form. The payment page can recover
    // from a refresh or a lost response without creating another charge.
    window.location.assign(
      `/register/yc27/payment?draft=${encodeURIComponent(result.draft_id)}&start=1`,
    );
  }

  return (
    <>
      <YC27RegistrationFlow
        registrationType={registrationType}
        verifyIdentity={verifyIdentity}
        checkoutOpen={checkoutOpen}
        onSubmit={submitRegistration}
      />
      {phone && (
        <OTPVerificationModal
          key={phone}
          isOpen
          phoneNumber={phone}
          onClose={cancelVerification}
          onVerificationSuccess={verified}
        />
      )}
    </>
  );
}

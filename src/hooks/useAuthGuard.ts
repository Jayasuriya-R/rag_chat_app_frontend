'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserProfile, getCurrentUser } from '@/lib/api';

/**
 * The session lives in an httpOnly cookie the page cannot read, so "am I logged in?" is answered by the server.
 * Returns the user once confirmed, or null while checking. Redirects to /login when there is no session.
 */
export function useRequireAuth(): UserProfile | null {
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);

  useEffect(() => {
    let cancelled = false;
    getCurrentUser()
      .then((u) => {
        if (cancelled) return;
        if (u) setUser(u);
        else router.replace('/login');
      })
      .catch(() => {
        // Server unreachable: send to login, which shows a proper error on submit.
        if (!cancelled) router.replace('/login');
      });
    return () => {
      cancelled = true;
    };
  }, [router]);

  return user;
}

/** For /login and /signup: send already-signed-in users to the app. */
export function useRedirectIfAuthed(): void {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    getCurrentUser()
      .then((u) => {
        if (!cancelled && u) router.replace('/');
      })
      .catch(() => {
        /* not reachable or not signed in: stay on the form */
      });
    return () => {
      cancelled = true;
    };
  }, [router]);
}

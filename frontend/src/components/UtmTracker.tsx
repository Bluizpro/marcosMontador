'use client';

import { useEffect } from 'react';

const SESSION_KEY = 'mm_utm_tracked';

export default function UtmTracker() {
  useEffect(() => {
    const { pathname, search } = window.location;
    if (pathname.startsWith('/admin')) return;

    const params = new URLSearchParams(search);
    const utm_source = params.get('utm_source') || '';
    const utm_medium = params.get('utm_medium') || '';
    const utm_campaign = params.get('utm_campaign') || '';
    const utm_content = params.get('utm_content') || '';
    const utm_term = params.get('utm_term') || '';

    const hasUtm = Boolean(utm_source || utm_medium || utm_campaign || utm_content || utm_term);
    const signature = hasUtm ? `${utm_source}|${utm_medium}|${utm_campaign}|${utm_content}|${utm_term}` : 'direct';

    try {
      const previous = sessionStorage.getItem(SESSION_KEY);
      if (previous === signature) return;
      if (previous && !hasUtm) return;
      sessionStorage.setItem(SESSION_KEY, signature);
    } catch {
      // sessionStorage pode estar indisponível em navegação privada estrita
    }

    const payload = JSON.stringify({
      utm_source: utm_source || null,
      utm_medium: utm_medium || null,
      utm_campaign: utm_campaign || null,
      utm_content: utm_content || null,
      utm_term: utm_term || null,
      referrer: document.referrer || null,
      path: pathname,
    });

    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: 'application/json' });
      navigator.sendBeacon('/api/utm', blob);
    } else {
      fetch('/api/utm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
  }, []);

  return null;
}
